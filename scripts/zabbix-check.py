#!/usr/bin/env python3
"""Mostra o estado dos hosts, itens e triggers do Caixa Fácil no Zabbix."""
import json
import os
import urllib.request

URL = os.environ.get("ZBX_URL", "http://localhost:8081").rstrip("/")
USER = os.environ.get("ZBX_USER", "Admin")
PASSWORD = os.environ.get("ZBX_PASSWORD", "zabbix")
ITEM_KEY = "web.health.body"
TOKEN = None


def rpc(method, params=None, auth=True):
    headers = {"Content-Type": "application/json-rpc"}
    if auth and TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    request = urllib.request.Request(
        f"{URL}/api_jsonrpc.php",
        data=json.dumps(
            {"jsonrpc": "2.0", "method": method, "params": params or {}, "id": 1}
        ).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=15) as response:
        body = json.loads(response.read().decode("utf-8"))
    if "error" in body:
        raise SystemExit(body["error"])
    return body["result"]


TOKEN = rpc("user.login", {"username": USER, "password": PASSWORD}, auth=False)

hosts = rpc(
    "host.get",
    {
        "output": ["host", "name", "status"],
        "selectInterfaces": ["ip", "dns", "port", "type"],
        "tags": [{"tag": "ambiente"}],
    },
)
host_ids = [host["hostid"] for host in hosts]

items = rpc(
    "item.get",
    {
        "output": ["name", "key_", "lastvalue", "lastclock", "status", "error", "state"],
        "hostids": host_ids,
        "filter": {"key_": [ITEM_KEY]},
        "selectHosts": ["host", "name"],
    },
)
agent_items = rpc(
    "item.get",
    {
        "output": ["name", "key_", "lastvalue", "lastclock", "status", "error", "state"],
        "hostids": host_ids,
        "filter": {"key_": ["agent.ping"]},
        "selectHosts": ["host", "name"],
    },
)
triggers = rpc(
    "trigger.get",
    {
        "output": ["description", "value", "priority", "lastchange"],
        "hostids": host_ids,
        "selectHosts": ["host", "name"],
    },
)

print("\nHOSTS MONITORADOS")
for host in hosts:
    interfaces = ", ".join(
        f"{i.get('dns') or i.get('ip')}:{i.get('port')}"
        for i in host["interfaces"]
        if i.get("port")
    )
    print(
        f"- {host['name']} ({host['host']}) status={host['status']} "
        f"interfaces=[{interfaces}]"
    )

print("\nITENS DE HEALTH CHECK")
for item in items:
    item_host = item["hosts"][0]["host"] if item.get("hosts") else "?"
    print(
        f"- {item_host}: valor={item['lastvalue']!r} estado={item['state']} "
        f"status={item['status']} erro={item['error']!r}"
    )

print("\nAGENTE ZABBIX (agent.ping)")
for item in agent_items:
    item_host = item["hosts"][0]["host"] if item.get("hosts") else "?"
    print(
        f"- {item_host}: valor={item['lastvalue']!r} estado={item['state']} "
        f"status={item['status']} erro={item['error']!r}"
    )

print("\nTRIGGERS DO PROJETO")
for trigger in triggers:
    if "API" not in trigger["description"]:
        continue
    trigger_host = trigger["hosts"][0]["host"] if trigger.get("hosts") else "?"
    state = "PROBLEMA" if trigger["value"] == "1" else "OK"
    print(
        f"- [{state}] {trigger['description']} ({trigger_host}) "
        f"prioridade={trigger['priority']}"
    )

print("\nResumo:")
print(f"  hosts={len(hosts)} itens={len(items)} agentes={len(agent_items)} "
      f"triggers_do_projeto={sum(1 for t in triggers if 'API' in t['description'])}")
