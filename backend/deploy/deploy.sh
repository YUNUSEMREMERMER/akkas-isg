#!/usr/bin/env bash
# AKKAŞ İSG backend'ini GitHub'daki son sürüme günceller.
#
# GitHub Actions testler geçince bunu SSH ile çalıştırır; elle de çalıştırılabilir:
#   ~/akkas-isg/backend/deploy/deploy.sh
#
# Adımlar: kodu çek → imajı derle → veritabanı geçişlerini uygula → yeni sürümü başlat →
# sağlık kontrolü. Yeni sürüm sağlıklı açılmazsa önceki sürüme geri döner.
# Yalnızca akkas-isg-* adlı kapsayıcılara ve akkas-isg-api imajlarına dokunur.
set -Eeuo pipefail

# Betik git reset sırasında kendi dosyası değişebileceği için geçici bir kopyasından çalışır
if [ -z "${AKKAS_DEPLOY_COPY:-}" ]; then
  COPY=$(mktemp /tmp/akkas-isg-deploy.XXXXXX)
  cp "$0" "$COPY"
  AKKAS_DEPLOY_COPY="$COPY" exec bash "$COPY" "$@"
fi
trap 'rm -f "$AKKAS_DEPLOY_COPY"' EXIT

REPO_DIR=${AKKAS_REPO_DIR:-/home/debian/akkas-isg}
DATA_DIR=${AKKAS_DATA_DIR:-/home/debian/akkas-isg-data}
ENV_FILE="$DATA_DIR/env.production"
COMPOSE=(docker compose -f "$REPO_DIR/backend/deploy/docker-compose.yml")
IMAGE=akkas-isg-api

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
git fetch --quiet origin main
git reset --quiet --hard origin/main
SHA=$(git rev-parse --short HEAD)
echo "== $(date '+%F %T') güncelleme başladı: $SHA $(git log -1 --format=%s)"

docker build --quiet -t "$IMAGE:$SHA" backend > /dev/null
echo "İmaj derlendi: $IMAGE:$SHA"

"${COMPOSE[@]}" up -d --wait db
echo "Veritabanı hazır"

# Geçişler yeni imajla, API değişmeden önce uygulanır (geçişler geri alınmaz; yalnızca ekleme yapacak şekilde yazılır)
docker run --rm --network akkas-isg-internal --env-file "$ENV_FILE" "$IMAGE:$SHA" npx prisma migrate deploy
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
  STATUS=$(docker inspect -f '{{.State.Health.Status}}' akkas-isg-api 2> /dev/null || echo missing)
  [ "$STATUS" = healthy ] && break
  sleep 3
done

if [ "$STATUS" != healthy ]; then
  echo "HATA: yeni sürüm sağlıklı açılmadı (durum: $STATUS). Son kayıtlar:"
  docker logs --tail 40 akkas-isg-api || true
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

echo "== $(date '+%F %T') güncelleme tamamlandı: $SHA"
