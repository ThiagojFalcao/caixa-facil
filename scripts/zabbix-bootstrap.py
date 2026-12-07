#!/usr/bin/env python3
"""Configura hosts, itens e triggers no Zabbix via API.

Uso local:
  python3 scripts/zabbix-bootstrap.py --local

Uso na AWS:
  python3 scripts/zabbix-bootstrap.py \
    --prod-host prod-web --staging-host staging-web --vm-host host.docker.internal

Variáveis: ZBX_URL, ZBX_USER, ZBX_PASSWORD.
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request

URL = os.environ.get("ZBX_URL", "http://localhost:8081").rstrip("/")
API = f"{URL}/api_jsonrpc.php"
USER = os.environ.get("ZBX_USER", "Admin")
PASSWORD = os.environ.get("ZBX_PASSWORD", "zabbix")

TOKEN = None
ITEM_KEY = "web.health.body"


def rpc(method, params=None, auth=True, retries=1):
    payload = {
        "jsonrpc": "2.0",
        "method": method,
        "params": params or {},
        "id": 1,
    }
    headers = {"Content-Type": "application/json-rpc"}
    if auth and TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    request = urllib.request.Request(
        API,
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            body = json.loads(response.read().decode("utf-8"))
    except (urllib.error.URLError, ConnectionError) as error:
        if retries > 0:
            time.sleep(3)
            return rpc(method, params, auth, retries - 1)
        raise SystemExit(f"Falha ao conectar no Zabbix em {API}: {error}")

    if "error" in body:
        message = body["error"].get("data") or body["error"].get("message")
        raise RuntimeError(f"{method}: {message}")
    return body["result"]


def login():
    global TOKEN
    for attempt in range(30):
        try:
            TOKEN = rpc(
                "user.login",
                {"username": USER, "password": PASSWORD},
                auth=False,
            )
            print(f"Autenticado no Zabbix como {USER}.")
            return
        except Exception as error:
            if attempt == 29:
                raise SystemExit(f"Falha no login do Zabbix: {error}")
            time.sleep(2)


def ensure_group(name):
    found = rpc("hostgroup.get", {"filter": {"name": [name]}})
    if found:
        return found[0]["groupid"]
    created = rpc("hostgroup.create", {"name": name})
    print(f"Grupo criado: {name}")
    return created["groupids"][0]


def nome_trigger(ambiente):
    if ambiente == "producao":
        return "API de produção indisponível"
    if ambiente == "staging":
        return "API de staging indisponível"
    return "API local indisponível"


def expression_find(technical, equals_zero=True):
    operador = "=0" if equals_zero else "=1"
    return (
        f'find(/{technical}/{ITEM_KEY},,"like","\\"status\\":\\"ok\\"")'
        f"{operador}"
    )


def ensure_http_host(technical, display, group_id, target_host, ambiente):
    found = rpc("host.get", {"filter": {"host": [technical]}})
    if found:
        host_id = found[0]["hostid"]
        print(f"Host já existe: {display} ({technical})")
    else:
        host_id = rpc(
            "host.create",
            {
                "host": technical,
                "name": display,
                "groups": [{"groupid": group_id}],
                "interfaces": [],
                "tags": [{"tag": "ambiente", "value": ambiente}],
            },
        )["hostids"][0]
        print(f"Host criado: {display} ({technical})")

    items = rpc(
        "item.get",
        {"hostids": [host_id], "filter": {"key_": [ITEM_KEY]}},
    )
    item_config = {
        "hostid": host_id,
        "name": "Corpo do /api/health",
        "key_": ITEM_KEY,
        "type": 19,  # HTTP agent
        "url": f"http://{target_host}/api/health",
        "request_method": 0,  # GET
        "retrieve_mode": 0,  # corpo da resposta
        "status_codes": "200,503",
        "follow_redirects": 1,
        "value_type": 4,  # text
        "delay": "30s",
        "history": "7d",
        "trends": "0",
    }
    if items:
        update_config = {key: value for key, value in item_config.items() if key != "hostid"}
        rpc("item.update", {"itemid": items[0]["itemid"], **update_config})
        print(f"Item HTTP atualizado em {technical}: {ITEM_KEY}")
    else:
        rpc("item.create", item_config)
        print(f"Item HTTP criado em {technical}: {ITEM_KEY}")

    descricao = nome_trigger(ambiente)
    triggers = rpc(
        "trigger.get",
        {
            "hostids": [host_id],
            "filter": {"description": [descricao]},
        },
    )
    trigger_config = {
        "description": descricao,
        "expression": (
            f"({expression_find(technical, True)})"
            f" or (nodata(/{technical}/{ITEM_KEY},3m)=1)"
        ),
        "recovery_mode": 1,
        "recovery_expression": expression_find(technical, False),
        "priority": 4,  # alto
        "tags": [{"tag": "servico", "value": "api"}],
    }
    if triggers:
        rpc(
            "trigger.update",
            {"triggerid": triggers[0]["triggerid"], **trigger_config},
        )
        print(f"Trigger atualizada: {descricao}")
    else:
        rpc("trigger.create", trigger_config)
        print(f"Trigger criada: {descricao}")

    return host_id


def ensure_agent_host(group_id, technical, display, dns, port="10050"):
    found = rpc("host.get", {"filter": {"host": [technical]}})
    if found:
        print(f"Host de agente já existe: {display} ({technical})")
        return found[0]["hostid"]

    templates = rpc(
        "template.get",
        {"filter": {"host": ["Linux by Zabbix agent"]}},
    )
    if not templates:
        templates = rpc(
            "template.get",
            {"filter": {"host": ["Linux by Zabbix agent active"]}},
        )
    template_ids = [{"templateid": item["templateid"]} for item in templates]

    created = rpc(
        "host.create",
        {
            "host": technical,
            "name": display,
            "groups": [{"groupid": group_id}],
            "interfaces": [
                {
                    "type": 1,  # agente Zabbix
                    "main": 1,
                    "useip": 0,
                    "ip": "",
                    "dns": dns,
                    "port": port,
                }
            ],
            "templates": template_ids,
            "tags": [{"tag": "ambiente", "value": "vm"}],
        },
    )
    print(f"Host de agente criado: {display} ({technical} via {dns}:{port})")
    return created["hostids"][0]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--group", default="Caixa Fácil")
    parser.add_argument("--prod-host", default="prod-web")
    parser.add_argument("--staging-host", default="staging-web")
    parser.add_argument("--vm-host", default="host.docker.internal")
    parser.add_argument("--vm-dns", default="host.docker.internal")
    parser.add_argument("--skip-agent", action="store_true")
    parser.add_argument("--local", action="store_true")
    args = parser.parse_args()

    if args.local:
        args.prod_host = "host.docker.internal:8088"
        args.staging_host = None
        args.skip_agent = True

    login()
    group_id = ensure_group(args.group)

    ensure_http_host(
        "caixa-prod",
        "Caixa Fácil — Produção",
        group_id,
        args.prod_host,
        "producao",
    )
    if args.staging_host:
        ensure_http_host(
            "caixa-staging",
            "Caixa Fácil — Staging",
            group_id,
            args.staging_host,
            "staging",
        )
    if not args.skip_agent:
        ensure_agent_host(
            group_id,
            "caixa-vm",
            "Caixa Fácil — VM",
            args.vm_dns,
        )

    print("\nZabbix configurado com sucesso.")
    print(f"Interface: {URL} (usuário {USER})")


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as error:
        print(f"ERRO: {error}", file=sys.stderr)
        sys.exit(1)
