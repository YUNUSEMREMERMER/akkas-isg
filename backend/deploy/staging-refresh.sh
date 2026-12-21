#!/usr/bin/env bash
# Test ortamının veritabanını canlının o anki kopyasıyla değiştirir (canlıya hiçbir şey yazılmaz).
#   ~/akkas-isg/backend/deploy/staging-refresh.sh
#
# Test ortamında yapılan her şey (sertifikalar, onaylar, ilerlemeler) silinir ve canlıdaki hale döner.
# Sertifika PDF'leri de kopyalanır (küçük dosyalar); videolar ve kapaklar zaten canlının klasöründen okunur.
set -Eeuo pipefail
PROD_DB=akkas-isg-postgres
STAGING_DB=akkas-isg-staging-postgres
STAGING_API=akkas-isg-staging-api
PROD_STORAGE=/home/debian/akkas-isg-data/storage
STAGING_STORAGE=/home/debian/akkas-isg-staging-data/storage

for c in "$PROD_DB" "$STAGING_DB"; do
  docker inspect -f '{{.State.Running}}' "$c" 2> /dev/null | grep -q true || { echo "Çalışmıyor: $c"; exit 1; }
done

echo "Test API'si durduruluyor..."
docker stop "$STAGING_API" > /dev/null 2>&1 || true

echo "Canlı veritabanı test ortamına kopyalanıyor..."
docker exec "$PROD_DB" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner --no-privileges' \
  | docker exec -i "$STAGING_DB" sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --no-privileges --single-transaction'

echo "Sertifika PDF'leri kopyalanıyor..."
mkdir -p "$STAGING_STORAGE/certificates"
if [ -d "$PROD_STORAGE/certificates" ]; then
  cp -a "$PROD_STORAGE/certificates/." "$STAGING_STORAGE/certificates/"
fi

# Canlının şeması kopyalandı; develop'ta canlıda henüz olmayan geçişler varsa yeniden uygulanır
echo "Test ortamının veritabanı geçişleri uygulanıyor..."
docker run --rm --network akkas-isg-staging-internal --env-file /home/debian/akkas-isg-staging-data/env.production \
  akkas-isg-api-staging:current npx prisma migrate deploy > /dev/null

docker start "$STAGING_API" > /dev/null
echo "$(date '+%F %T') test ortamı canlının kopyasıyla yenilendi."
