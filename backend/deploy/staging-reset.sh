#!/usr/bin/env bash
# Test ortamını sıfırlar: veritabanı ve medya klasörü (videolar, kapaklar, sertifika PDF'leri) silinir,
# boş şema yeniden kurulur. Canlıya dokunmaz.
#   ~/akkas-isg/backend/deploy/staging-reset.sh
# Ardından test admin'i açılır (README → Test ortamı → Test verisi).
set -Eeuo pipefail
STAGING_DB=akkas-isg-staging-postgres
STAGING_API=akkas-isg-staging-api
STAGING_DATA=/home/debian/akkas-isg-staging-data
STAGING_STORAGE="$STAGING_DATA/storage"

docker inspect -f '{{.State.Running}}' "$STAGING_DB" 2> /dev/null | grep -q true || { echo "Çalışmıyor: $STAGING_DB"; exit 1; }

read -rp "TEST ortamındaki tüm veriler ve dosyalar silinecek. Devam için 'sifirla' yazın: " ANSWER
[ "$ANSWER" = sifirla ] || { echo "Vazgeçildi."; exit 1; }

docker stop "$STAGING_API" > /dev/null 2>&1 || true

echo "Veritabanı boşaltılıyor..."
docker exec "$STAGING_DB" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -q -v ON_ERROR_STOP=1 -c "SET client_min_messages TO warning" \
  -c "DROP SCHEMA public CASCADE" -c "CREATE SCHEMA public"'

echo "Medya klasörü boşaltılıyor..."
find "$STAGING_STORAGE" -mindepth 1 -delete

echo "Veritabanı şeması kuruluyor..."
docker run --rm --network akkas-isg-staging-internal --env-file "$STAGING_DATA/env.production" \
  akkas-isg-api-staging:current npx prisma migrate deploy > /dev/null

docker start "$STAGING_API" > /dev/null
echo "$(date '+%F %T') test ortamı sıfırlandı."
