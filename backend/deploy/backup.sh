#!/usr/bin/env bash
# Gece yedeği: veritabanı (14 gün) ve storage klasörü, videolar hariç (7 gün).
# cron: 40 2 * * * /home/debian/akkas-isg/backend/deploy/backup.sh >> /home/debian/akkas-isg-data/backup.log 2>&1
#
# Geri yükleme (veritabanı):
#   docker exec -i akkas-isg-postgres pg_restore -U akkas_isg -d akkas_isg --clean --if-exists < db-....dump
set -Eeuo pipefail
DATA_DIR=${AKKAS_DATA_DIR:-/home/debian/akkas-isg-data}
BACKUP_DIR="$DATA_DIR/backups"
STAMP=$(date +%F-%H%M)
mkdir -p "$BACKUP_DIR"

docker exec akkas-isg-postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' \
  > "$BACKUP_DIR/db-$STAMP.dump.tmp"
mv "$BACKUP_DIR/db-$STAMP.dump.tmp" "$BACKUP_DIR/db-$STAMP.dump"

# Sertifika PDF'leri ve kapaklar (videolar büyük olduğu için ayrıca yedeklenmez; kaynak dosyaları sizde durur)
tar -czf "$BACKUP_DIR/storage-$STAMP.tar.gz" -C "$DATA_DIR/storage" --exclude=./videos .

find "$BACKUP_DIR" -name 'db-*.dump' -mtime +14 -delete
find "$BACKUP_DIR" -name 'storage-*.tar.gz' -mtime +7 -delete
echo "$(date '+%F %T') yedek alındı: db-$STAMP.dump, storage-$STAMP.tar.gz"
