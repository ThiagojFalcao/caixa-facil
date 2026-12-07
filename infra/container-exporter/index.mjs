import http from 'node:http';

const SOCKET = process.env.DOCKER_SOCKET || '/var/run/docker.sock';
const PORT = Number(process.env.EXPORTER_PORT || 9101);
const INTERVAL_MS = Number(process.env.REFRESH_INTERVAL_MS || 10000);

let snapshot = null;
let lastRefresh = 0;
let lastError = '';

function dockerGet(path) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      { socketPath: SOCKET, path, method: 'GET', timeout: 8000 },
      (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
          body += chunk;
        });
        response.on('end', () => {
          if (response.statusCode >= 400) {
            reject(new Error(`Docker API ${response.statusCode}: ${body.slice(0, 200)}`));
            return;
          }
          try {
            resolve(JSON.parse(body));
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    request.on('timeout', () => request.destroy(new Error('timeout na Docker API')));
    request.on('error', reject);
    request.end();
  });
}

function shortId(id) {
  return String(id || '').slice(0, 12);
}

function imageName(container) {
  const image = container.Image || '';
  return image.replace(/^sha256:/, '').slice(0, 80);
}

function escapeLabel(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n');
}

function cpuPercent(stats) {
  const cpu = stats.cpu_stats?.cpu_usage?.total_usage || 0;
  const preCpu = stats.precpu_stats?.cpu_usage?.total_usage || 0;
  const system = stats.cpu_stats?.system_cpu_usage || 0;
  const preSystem = stats.precpu_stats?.system_cpu_usage || 0;
  const deltaCpu = cpu - preCpu;
  const deltaSystem = system - preSystem;
  if (deltaSystem <= 0 || deltaCpu <= 0) return 0;
  const cpus =
    stats.cpu_stats?.online_cpus ||
    stats.cpu_stats?.cpu_usage?.percpu_usage?.length ||
    1;
  return (deltaCpu / deltaSystem) * cpus * 100;
}

function memoryBytes(stats) {
  const usage = stats.memory_stats?.usage || 0;
  const cache =
    stats.memory_stats?.stats?.inactive_file ||
    stats.memory_stats?.stats?.cache ||
    0;
  return Math.max(0, usage - cache);
}

function networkBytes(stats) {
  let receive = 0;
  let transmit = 0;
  for (const network of Object.values(stats.networks || {})) {
    receive += network.rx_bytes || 0;
    transmit += network.tx_bytes || 0;
  }
  return { receive, transmit };
}

function blockBytes(stats) {
  let read = 0;
  let write = 0;
  for (const entry of stats.blkio_stats?.io_service_bytes_recursive || []) {
    const operation = String(entry.op || '').toLowerCase();
    const value = Number(entry.value || 0);
    if (operation === 'read') read += value;
    if (operation === 'write') write += value;
  }
  return { read, write };
}

async function collect() {
  const containers = await dockerGet('/containers/json?all=0');
  const entries = await Promise.all(
    containers.map(async (container) => {
      try {
        const stats = await dockerGet(`/containers/${container.Id}/stats?stream=false`);
        const network = networkBytes(stats);
        const block = blockBytes(stats);
        return {
          id: shortId(container.Id),
          name: String(container.Names?.[0] || '').replace(/^\//, ''),
          image: imageName(container),
          cpu: cpuPercent(stats),
          memory: memoryBytes(stats),
          memoryLimit: stats.memory_stats?.limit || 0,
          networkReceive: network.receive,
          networkTransmit: network.transmit,
          blockRead: block.read,
          blockWrite: block.write,
        };
      } catch (error) {
        return {
          id: shortId(container.Id),
          name: String(container.Names?.[0] || '').replace(/^\//, ''),
          image: imageName(container),
          error: error.message,
        };
      }
    }),
  );

  const lines = [];
  const push = (name, value, labels = '') => {
    lines.push(`${name}${labels} ${value}`);
  };

  lines.push('# HELP caixa_container_cpu_percent Uso de CPU por container.');
  lines.push('# TYPE caixa_container_cpu_percent gauge');
  lines.push('# HELP caixa_container_memory_bytes Memória usada por container.');
  lines.push('# TYPE caixa_container_memory_bytes gauge');
  lines.push('# HELP caixa_container_memory_limit_bytes Limite de memória do container.');
  lines.push('# TYPE caixa_container_memory_limit_bytes gauge');
  lines.push('# HELP caixa_container_network_receive_bytes_total Bytes recebidos pelo container.');
  lines.push('# TYPE caixa_container_network_receive_bytes_total counter');
  lines.push('# HELP caixa_container_network_transmit_bytes_total Bytes enviados pelo container.');
  lines.push('# TYPE caixa_container_network_transmit_bytes_total counter');
  lines.push('# HELP caixa_container_block_read_bytes_total Bytes lidos do disco pelo container.');
  lines.push('# TYPE caixa_container_block_read_bytes_total counter');
  lines.push('# HELP caixa_container_block_write_bytes_total Bytes escritos no disco pelo container.');
  lines.push('# TYPE caixa_container_block_write_bytes_total counter');
  lines.push('# HELP caixa_container_info Informações do container em execução.');
  lines.push('# TYPE caixa_container_info gauge');
  lines.push('# HELP caixa_containers_total Quantidade de containers em execução.');
  lines.push('# TYPE caixa_containers_total gauge');
  lines.push('# HELP caixa_exporter_up Indica se o exporter conseguiu falar com o Docker.');
  lines.push('# TYPE caixa_exporter_up gauge');
  lines.push('# HELP caixa_exporter_last_refresh_timestamp_seconds Última coleta bem-sucedida.');
  lines.push('# TYPE caixa_exporter_last_refresh_timestamp_seconds gauge');

  let total = 0;
  for (const entry of entries) {
    if (entry.error) {
      lastError = entry.error;
      continue;
    }
    total += 1;
    const labels = `{name="${escapeLabel(entry.name)}",id="${escapeLabel(entry.id)}",image="${escapeLabel(entry.image)}"}`;
    push('caixa_container_cpu_percent', entry.cpu.toFixed(4), labels);
    push('caixa_container_memory_bytes', entry.memory, labels);
    push('caixa_container_memory_limit_bytes', entry.memoryLimit, labels);
    push('caixa_container_network_receive_bytes_total', entry.networkReceive, labels);
    push('caixa_container_network_transmit_bytes_total', entry.networkTransmit, labels);
    push('caixa_container_block_read_bytes_total', entry.blockRead, labels);
    push('caixa_container_block_write_bytes_total', entry.blockWrite, labels);
    push('caixa_container_info', 1, labels);
  }

  push('caixa_containers_total', total);
  push('caixa_exporter_up', 1);
  push('caixa_exporter_last_refresh_timestamp_seconds', Math.floor(Date.now() / 1000));

  snapshot = `${lines.join('\n')}\n`;
  lastRefresh = Date.now();
}

async function loop() {
  try {
    await collect();
    console.log(`Coleta concluída: ${new Date().toISOString()}`);
  } catch (error) {
    lastError = error.message;
    console.error('Falha na coleta:', error.message);
    snapshot =
      '# HELP caixa_exporter_up Indica se o exporter conseguiu falar com o Docker.\n' +
      '# TYPE caixa_exporter_up gauge\n' +
      'caixa_exporter_up 0\n';
  } finally {
    setTimeout(loop, INTERVAL_MS).unref();
  }
}

const server = http.createServer((request, response) => {
  if (request.url === '/health') {
    response.writeHead(lastRefresh ? 200 : 503, { 'Content-Type': 'application/json' });
    response.end(
      JSON.stringify({
        status: lastRefresh ? 'ok' : 'starting',
        last_refresh: lastRefresh ? new Date(lastRefresh).toISOString() : null,
        last_error: lastError || null,
      }),
    );
    return;
  }

  if (request.url === '/metrics') {
    response.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4' });
    response.end(snapshot || '');
    return;
  }

  response.writeHead(404, { 'Content-Type': 'text/plain' });
  response.end('not found');
});

server.listen(PORT, '0.0.0.0', async () => {
  console.log(`Container exporter ouvindo na porta ${PORT}`);
  await loop();
});
