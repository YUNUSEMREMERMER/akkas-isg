#!/bin/sh
# certbot sertifikayı yenileyince ortak vekilin klasörüne kopyalar ve vekili yeniden yükler.
# Kurulum: sudo install -m 0755 certbot-deploy-hook.sh /etc/letsencrypt/renewal-hooks/deploy/akkas-isg-nginx.sh
set -eu
case "${RENEWED_LINEAGE:-}" in
  */live/akkas-isg.213-32-21-117.sslip.io) DEST=/home/debian/reverse-proxy/certs/akkas-isg ;;
  */live/akkas-isg-test.213-32-21-117.sslip.io) DEST=/home/debian/reverse-proxy/certs/akkas-isg-staging ;;
  *) exit 0 ;;
esac
mkdir -p "$DEST"
install -m 0644 "$RENEWED_LINEAGE/fullchain.pem" "$DEST/fullchain.pem"
install -m 0600 "$RENEWED_LINEAGE/privkey.pem" "$DEST/privkey.pem"
docker exec shared-reverse-proxy nginx -t
docker exec shared-reverse-proxy nginx -s reload
