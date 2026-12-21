#!/usr/bin/env bash
# Ortam ayar dosyasını güçlü rastgele değerlerle bir kez oluşturur. Var olan dosyanın üzerine yazmaz.
#   init-env.sh            → canlı ortam  (/home/debian/akkas-isg-data/env.production)
#   init-env.sh staging    → test ortamı  (/home/debian/akkas-isg-staging-data/env.production)
set -euo pipefail

if [ "${1:-production}" = staging ]; then
  DATA_DIR=${AKKAS_DATA_DIR:-/home/debian/akkas-isg-staging-data}
  DB_HOST=akkas-isg-staging-postgres
  EXTRA="MEDIA_READ_ONLY=true"
else
  DATA_DIR=${AKKAS_DATA_DIR:-/home/debian/akkas-isg-data}
  DB_HOST=akkas-isg-postgres
  EXTRA=""
fi
FILE="$DATA_DIR/env.production"

if [ -e "$FILE" ]; then
  echo "Zaten var: $FILE (üzerine yazılmadı)"
  exit 1
fi
mkdir -p "$DATA_DIR/storage" "$DATA_DIR/incoming" "$DATA_DIR/backups"

secret() { openssl rand -hex 32; }
DB_PASSWORD=$(secret)

umask 077
cat > "$FILE" <<CONF
NODE_ENV=production
PORT=3000
LOG_LEVEL=info

POSTGRES_USER=akkas_isg
POSTGRES_DB=akkas_isg
POSTGRES_PASSWORD=$DB_PASSWORD
DATABASE_URL=postgresql://akkas_isg:$DB_PASSWORD@$DB_HOST:5432/akkas_isg

JWT_ACCESS_SECRET=$(secret)
MEDIA_SIGNING_SECRET=$(secret)

PUBLIC_BASE_URL=
CORS_ORIGINS=
$EXTRA
CONF
echo "Oluşturuldu: $FILE"
