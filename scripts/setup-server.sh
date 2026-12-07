#!/usr/bin/env bash
# Provisiona a VM Ubuntu 24.04 da AWS e sobe todo o Caixa Fácil.
# Uso: sudo bash scripts/setup-server.sh [repo-url] [ip-publico]
set -euo pipefail

REPO_URL="${1:-https://github.com/ThiagojFalcao/caixa-facil.git}"
PUBLIC_IP="${2:-}"
BASE_DIR="/opt/caixa"
DEPLOY_USER="${SUDO_USER:-ubuntu}"

if [ "$(id -u)" -ne 0 ]; then
  echo "Execute com sudo: sudo bash scripts/setup-server.sh"
  exit 1
fi

if [ -z "$PUBLIC_IP" ]; then
  PUBLIC_IP="$(curl -fsS https://checkip.amazonaws.com 2>/dev/null | tr -d '\n' || true)"
fi
if [ -z "$PUBLIC_IP" ]; then
  PUBLIC_IP="$(hostname -I | awk '{print $1}')"
fi

echo "=========================================================="
echo " Caixa Fácil — provisionamento da VM"
echo " Repositório: $REPO_URL"
echo " IP público:  $PUBLIC_IP"
echo "=========================================================="

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y ca-certificates curl git jq python3 openssl wget unzip

# Swap para manter a stack confortável em 2 GB de RAM.
if [ ! -f /swapfile ]; then
  echo "Criando swap de 2 GB..."
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

timedatectl set-timezone America/Sao_Paulo || true

# Docker Engine + Compose plugin.
if ! command -v docker >/dev/null 2>&1; then
  echo "Instalando Docker..."
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker
usermod -aG docker "$DEPLOY_USER" || true

# Zabbix Agent 2 nativo (o servidor/web continuam em Docker).
if ! command -v zabbix_agent2 >/dev/null 2>&1; then
  echo "Instalando Zabbix Agent 2..."
  ZBX_DEB="zabbix-release_latest_7.0+ubuntu24.04_all.deb"
  if wget -q "https://repo.zabbix.com/zabbix/7.0/ubuntu/pool/main/z/zabbix-release/${ZBX_DEB}" -O "/tmp/${ZBX_DEB}"; then
    dpkg -i "/tmp/${ZBX_DEB}" || true
    apt-get update -y
    apt-get install -y zabbix-agent2
  else
    apt-get install -y zabbix-agent2 || echo "AVISO: instale o agente Zabbix manualmente."
  fi
fi

mkdir -p /etc/zabbix/zabbix_agent2.conf.d
cat > /etc/zabbix/zabbix_agent2.conf.d/caixa.conf <<'EOF'
Server=127.0.0.1,172.16.0.0/12,10.0.0.0/8
ServerActive=127.0.0.1:10051
Hostname=caixa-vm
EOF
# O pacote do agente nem sempre inclui o diretório de drop-ins; garante os valores no arquivo principal.
AGENT_CONF=/etc/zabbix/zabbix_agent2.conf
sed -i 's/^Server=.*/Server=127.0.0.1,172.16.0.0\/12,10.0.0.0\/8/' "$AGENT_CONF"
sed -i 's/^ServerActive=.*/ServerActive=127.0.0.1:10051/' "$AGENT_CONF"
sed -i 's/^Hostname=.*/Hostname=caixa-vm/' "$AGENT_CONF"
grep -q '^Include=/etc/zabbix/zabbix_agent2.conf.d' "$AGENT_CONF" || echo 'Include=/etc/zabbix/zabbix_agent2.conf.d/*.conf' >> "$AGENT_CONF"
systemctl enable zabbix-agent2 >/dev/null 2>&1 || true
systemctl restart zabbix-agent2 >/dev/null 2>&1 || true

# Clones das três camadas: infraestrutura, produção e homologação.
mkdir -p "$BASE_DIR"
clone_or_update() {
  local dir="$1"
  local branch="$2"
  if [ -d "$dir/.git" ]; then
    echo "Atualizando $dir ($branch)..."
    git -C "$dir" fetch origin "$branch"
    git -C "$dir" reset --hard "origin/$branch"
  else
    echo "Clonando $branch em $dir..."
    git clone --branch "$branch" "$REPO_URL" "$dir"
  fi
}
clone_or_update "$BASE_DIR/infra" master
clone_or_update "$BASE_DIR/prod" master
clone_or_update "$BASE_DIR/staging" staging

# Senhas geradas uma única vez e reutilizadas nas três stacks.
if [ -f "$BASE_DIR/infra/.env" ]; then
  PG_PASS="$(grep '^POSTGRES_PASSWORD=' "$BASE_DIR/infra/.env" | cut -d= -f2-)"
  GRAFANA_PASS="$(grep '^GRAFANA_ADMIN_PASSWORD=' "$BASE_DIR/infra/.env" | cut -d= -f2-)"
else
  PG_PASS="$(openssl rand -hex 24)"
  GRAFANA_PASS="$(openssl rand -hex 16)"
  umask 077
  cat > "$BASE_DIR/infra/.env" <<EOF
POSTGRES_PASSWORD=$PG_PASS
POSTGRES_PORT=5432
ZABBIX_PORT=8081
GRAFANA_PORT=3000
GRAFANA_ADMIN_USER=admin
GRAFANA_ADMIN_PASSWORD=$GRAFANA_PASS
GRAFANA_ROOT_URL=http://$PUBLIC_IP:3000
EOF
fi

if [ ! -f "$BASE_DIR/prod/.env" ]; then
  cat > "$BASE_DIR/prod/.env" <<EOF
APP_NAME=prod
APP_ENV=production
APP_VERSION=local
WEB_PORT=80
DB_NAME=caixa_prod
DB_USER=postgres
DB_PASSWORD=$PG_PASS
EOF
fi

if [ ! -f "$BASE_DIR/staging/.env" ]; then
  cat > "$BASE_DIR/staging/.env" <<EOF
APP_NAME=staging
APP_ENV=staging
APP_VERSION=local
WEB_PORT=8080
DB_NAME=caixa_staging
DB_USER=postgres
DB_PASSWORD=$PG_PASS
EOF
fi

echo "Subindo infraestrutura (Postgres, Zabbix, Grafana, Prometheus)..."
cd "$BASE_DIR/infra"
docker compose -f infra/docker-compose.yml --env-file .env up -d --build

echo "Aguardando o PostgreSQL e o Zabbix..."
for _ in $(seq 1 60); do
  if curl -fsS http://localhost:8081/index.php >/dev/null 2>&1; then
    break
  fi
  sleep 3
done

echo "Subindo produção (porta 80)..."
cd "$BASE_DIR/prod"
APP_VERSION="$(git rev-parse --short HEAD)" \
  docker compose -f deploy/docker-compose.app.yml --env-file .env up -d --build

echo "Subindo staging (porta 8080)..."
cd "$BASE_DIR/staging"
APP_VERSION="$(git rev-parse --short HEAD)" \
  docker compose -f deploy/docker-compose.app.yml --env-file .env up -d --build

echo "Aguardando health checks..."
for _ in $(seq 1 45); do
  if curl -fsS http://localhost/api/health >/dev/null 2>&1 \
    && curl -fsS http://localhost:8080/api/health >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

echo "Configurando hosts e triggers no Zabbix..."
ZBX_URL=http://localhost:8081 python3 "$BASE_DIR/infra/scripts/zabbix-bootstrap.py" \
  --prod-host host.docker.internal:80 \
  --staging-host host.docker.internal:8080 \
  --vm-host host.docker.internal || echo "AVISO: configure o Zabbix manualmente."

# O usuário ubuntu precisa conseguir dar git fetch/docker compose nos deploys.
chown -R "$DEPLOY_USER:$DEPLOY_USER" "$BASE_DIR"

cat > "$BASE_DIR/ACESSOS.txt" <<EOF
Caixa Fácil — acessos
=====================
Produção:  http://$PUBLIC_IP
Staging:   http://$PUBLIC_IP:8080
Zabbix:    http://$PUBLIC_IP:8081  (usuário: Admin / senha padrão: zabbix)
Grafana:   http://$PUBLIC_IP:3000  (usuário: admin / senha: $GRAFANA_PASS)
Postgres:  somente rede interna Docker (porta 5432 não exposta)
Senha do banco: $PG_PASS
EOF
chown "$DEPLOY_USER:$DEPLOY_USER" "$BASE_DIR/ACESSOS.txt"
chmod 600 "$BASE_DIR/ACESSOS.txt"

echo
echo "=========================================================="
echo " Tudo pronto!"
echo " Produção: http://$PUBLIC_IP"
echo " Staging:  http://$PUBLIC_IP:8080"
echo " Zabbix:   http://$PUBLIC_IP:8081  (Admin / zabbix)"
echo " Grafana:  http://$PUBLIC_IP:3000  (admin / $GRAFANA_PASS)"
echo " Acessos salvos em $BASE_DIR/ACESSOS.txt"
echo "=========================================================="
docker compose -f "$BASE_DIR/infra/infra/docker-compose.yml" --env-file "$BASE_DIR/infra/.env" ps
