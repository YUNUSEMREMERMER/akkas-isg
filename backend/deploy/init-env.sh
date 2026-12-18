#!/usr/bin/env bash
# Canlı ortam ayar dosyasını güçlü rastgele değerlerle bir kez oluşturur. Var olan dosyanın üzerine yazmaz.
set -euo pipefail
DATA_DIR=${AKKAS_DATA_DIR:-/home/debian/akkas-isg-data}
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
DATABASE_URL=postgresql://akkas_isg:$DB_PASSWORD@akkas-isg-postgres:5432/akkas_isg

JWT_ACCESS_SECRET=$(secret)
MEDIA_SIGNING_SECRET=$(secret)

PUBLIC_BASE_URL=
CORS_ORIGINS=
CONF
echo "Oluşturuldu: $FILE"
