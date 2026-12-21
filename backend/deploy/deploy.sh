#!/usr/bin/env bash
# AKKAŞ İSG backend'ini GitHub'daki son sürüme günceller.
#
#   deploy.sh               → canlı ortam (main branch)
#   deploy.sh staging       → test ortamı (develop branch)
#
# GitHub Actions testler geçince bunu SSH ile çalıştırır ("deploy production" / "deploy staging");
# elle de çalıştırılabilir: ~/akkas-isg/backend/deploy/deploy.sh [staging]
#
# Adımlar: kodu çek → imajı derle → veritabanı geçişlerini uygula → yeni sürümü başlat →
# sağlık kontrolü. Yeni sürüm sağlıklı açılmazsa önceki sürüme geri döner.
# Yalnızca akkas-isg-* adlı kapsayıcılara ve akkas-isg-api* imajlarına dokunur.
set -Eeuo pipefail

# Betik git reset sırasında kendi dosyası değişebileceği için geçici bir kopyasından çalışır
if [ -z "${AKKAS_DEPLOY_COPY:-}" ]; then
  COPY=$(mktemp /tmp/akkas-isg-deploy.XXXXXX)
  cp "$0" "$COPY"
  AKKAS_DEPLOY_COPY="$COPY" exec bash "$COPY" "$@"
fi
trap 'rm -f "$AKKAS_DEPLOY_COPY"' EXIT

# Hedef ortam: argüman ya da (GitHub'ın kısıtlı SSH anahtarıyla gelince) istenen komut
REQUEST="${1:-${SSH_ORIGINAL_COMMAND:-production}}"
case "$REQUEST" in
  production | "deploy" | "deploy production") TARGET=production ;;
  staging | "deploy staging") TARGET=staging ;;
  *)
    echo "Bilinmeyen hedef: $REQUEST (production veya staging)"
    exit 2
    ;;
esac

if [ "$TARGET" = production ]; then
  REPO_DIR=/home/debian/akkas-isg
  DATA_DIR=/home/debian/akkas-isg-data
  BRANCH=main
  COMPOSE_FILE=docker-compose.yml
  IMAGE=akkas-isg-api
  CONTAINER=akkas-isg-api
  INTERNAL_NETWORK=akkas-isg-internal
  # Videolar ek diskte (/data) tutulur; disk bağlı değilse yayın hiç başlamaz, çalışan sürüm devam eder
  MEDIA_DIR=/data/akkas-isg
  if [ ! -d "$MEDIA_DIR/videos" ] || [ ! -d "$MEDIA_DIR/incoming" ]; then
    echo "Video klasörü bulunamadı: $MEDIA_DIR (ek disk /data bağlı mı? findmnt /data). Güncelleme yapılmadı."
    exit 1
  fi
else
  REPO_DIR=/home/debian/akkas-isg-staging
  DATA_DIR=/home/debian/akkas-isg-staging-data
  BRANCH=develop
  COMPOSE_FILE=docker-compose.staging.yml
  IMAGE=akkas-isg-api-staging
  CONTAINER=akkas-isg-staging-api
  INTERNAL_NETWORK=akkas-isg-staging-internal
  if [ ! -f "$DATA_DIR/env.production" ]; then
    echo "Test ortamı henüz kurulmamış ($DATA_DIR yok); güncelleme atlandı."
    exit 0
  fi
  # Bağlanan klasörler yoksa Docker onları root sahipliğinde açar; önce doğru sahiplikle açılır
  mkdir -p "$DATA_DIR/storage" "$DATA_DIR/incoming"
fi
ENV_FILE="$DATA_DIR/env.production"
COMPOSE=(docker compose -f "$REPO_DIR/backend/deploy/$COMPOSE_FILE")

mkdir -p "$DATA_DIR"
exec > >(tee -a "$DATA_DIR/deploy.log") 2>&1

# Aynı anda iki güncelleme çalışmasın
exec 9>"$DATA_DIR/deploy.lock"
if ! flock -n 9; then
  echo "Başka bir güncelleme sürüyor, çıkılıyor."
  exit 1
fi

[ -f "$ENV_FILE" ] || { echo "Ayar dosyası yok: $ENV_FILE (deploy/init-env.sh ile oluşturun)"; exit 1; }

cd "$REPO_DIR"
# Sunucudaki klon yalnızca yayın içindir: GitHub'daki main ile birebir aynı yapılır
git fetch --quiet origin "$BRANCH"
git reset --quiet --hard "origin/$BRANCH"
SHA=$(git rev-parse --short HEAD)
echo "== $(date '+%F %T') [$TARGET] güncelleme başladı: $SHA $(git log -1 --format=%s)"

docker build --quiet -t "$IMAGE:$SHA" backend > /dev/null
echo "İmaj derlendi: $IMAGE:$SHA"

"${COMPOSE[@]}" up -d --wait db
echo "Veritabanı hazır"

# Geçişler yeni imajla, API değişmeden önce uygulanır (geçişler geri alınmaz; yalnızca ekleme yapacak şekilde yazılır)
docker run --rm --network "$INTERNAL_NETWORK" --env-file "$ENV_FILE" "$IMAGE:$SHA" npx prisma migrate deploy
echo "Veritabanı geçişleri uygulandı"

HAD_PREVIOUS=0
if docker image inspect "$IMAGE:current" > /dev/null 2>&1; then
  docker tag "$IMAGE:current" "$IMAGE:previous"
  HAD_PREVIOUS=1
fi
docker tag "$IMAGE:$SHA" "$IMAGE:current"
"${COMPOSE[@]}" up -d api

# Sağlık kontrolü: en fazla 2 dakika beklenir
STATUS=starting
for _ in $(seq 1 40); do
  STATUS=$(docker inspect -f '{{.State.Health.Status}}' "$CONTAINER" 2> /dev/null || echo missing)
  [ "$STATUS" = healthy ] && break
  sleep 3
done

if [ "$STATUS" != healthy ]; then
  echo "HATA: yeni sürüm sağlıklı açılmadı (durum: $STATUS). Son kayıtlar:"
  docker logs --tail 40 "$CONTAINER" || true
  if [ "$HAD_PREVIOUS" = 1 ]; then
    docker tag "$IMAGE:previous" "$IMAGE:current"
    "${COMPOSE[@]}" up -d api
    echo "Önceki sürüme geri dönüldü."
  fi
  exit 1
fi

# Eski sürüm etiketlerini temizle (current ve previous kalır)
for tag in $(docker images "$IMAGE" --format '{{.Tag}}'); do
  case "$tag" in current | previous) ;; *) docker rmi "$IMAGE:$tag" > /dev/null 2>&1 || true ;; esac
done
docker image prune -f --filter "label=com.akkas-isg.role=api" > /dev/null 2>&1 || true

echo "== $(date '+%F %T') [$TARGET] güncelleme tamamlandı: $SHA"
