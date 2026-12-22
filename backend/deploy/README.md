# Sunucuya kurulum (OVH VPS)

AKKAŞ İSG backend'i sunucuda diğer projelerle yan yana, onlara dokunmadan çalışır:

- **Uygulama ve veritabanı** kendi Docker kapsayıcılarında: `akkas-isg-api`, `akkas-isg-postgres`.
  - Veritabanı yalnızca kendi iç ağındadır (`akkas-isg-internal`).
  - API sunucuda port açmaz.
- **Dışarıdan erişim** mevcut ortak vekil (`shared-reverse-proxy`) üzerinden olur.
  - Vekil API'ye `akkas-isg-network` ağı ile ulaşır.
  - Vekile yalnızca kendi dosyamız eklenir: `conf.d/akkas-isg.conf`.
- **Adres:** `https://akkas-isg.213-32-21-117.sslip.io`.
  - sslip.io bu adı sunucunun IP'sine yönlendirir; alan adı gerekmez.
  - Sertifika Let's Encrypt'ten alınır, sunucudaki certbot otomatik yeniler.
- **Kendiliğinden ayağa kalkma:** Kapsayıcılar `restart: unless-stopped` ile çalışır. Uygulama çökerse veya sunucu yeniden başlarsa kendiliğinden açılır.
- **Otomatik güncelleme:** GitHub'a `backend/` altında bir değişiklik gönderildiğinde GitHub Actions önce testleri çalıştırır. Testler geçerse sunucuda `deploy.sh`'ı çalıştırır. Yeni sürüm sağlıklı açılmazsa önceki sürüme geri dönülür.

| Yer | İçerik |
| --- | --- |
| `/home/debian/akkas-isg` | GitHub'daki kodun klonu (yalnızca yayın içindir, elle değiştirilmez) |
| `/home/debian/akkas-isg-data/env.production` | Gizli ayarlar (yalnızca sahibi okuyabilir, git dışında) |
| `/home/debian/akkas-isg-data/storage` | Kapaklar, sertifika PDF'leri |
| `/data/akkas-isg/videos` | Videolar (ek 100 GB disk) |
| `/data/akkas-isg/incoming` | Eklenecek videoların kopyalandığı klasör (ek disk) |

**Ek disk (`/data`):** Diğer projelerle ortaktır (ör. `kokpit-demo`). Bu projeye ait olan yalnızca `/data/akkas-isg` klasörüdür; diğer klasörlere dokunulmaz. Klasör bir kez açılır:

```bash
sudo mkdir -p /data/akkas-isg/videos /data/akkas-isg/incoming
sudo chown -R debian:debian /data/akkas-isg
```

Disk bir gün bağlanmazsa (fstab'da `nofail`), API başlamaz ve yayın "Video klasörü bulunamadı" diyerek durur; videolar ana diske yanlışlıkla yazılmaz.
| `/home/debian/akkas-isg-data/backups` | Gece yedekleri |
| `/home/debian/akkas-isg-data/deploy.log` | Güncelleme kayıtları |

> Kurallar: Diğer projelerin dosyalarına, kapsayıcılarına ve veritabanlarına dokunulmaz. Vekil yeniden başlatılmaz; her değişiklikten sonra önce `nginx -t` ile test edilir, sonra `nginx -s reload` ile yenilenir. `docker system prune` gibi toplu temizlik komutları kullanılmaz.

## 1. Kod ve ayarlar

```bash
cd ~
git clone https://github.com/YUNUSEMREMERMER/akkas-isg.git akkas-isg
bash ~/akkas-isg/backend/deploy/init-env.sh
```

`init-env.sh` iki şey yapar:
- Veri klasörlerini açar.
- `env.production` dosyasını güçlü rastgele şifre ve anahtarlarla oluşturur. Bu dosyanın içeriğini kimseyle paylaşmayın.

## 2. Ağ ve vekil bağlantısı

```bash
docker network create akkas-isg-network
# Vekili ağa canlı bağla (vekil yeniden başlamaz, diğer siteler etkilenmez)
docker network connect akkas-isg-network shared-reverse-proxy
```

Vekil ileride yeniden oluşturulursa bağlantı kaybolmasın diye ağı vekilin compose dosyasına da ekleyin. Önce dosyanın yedeğini alın:

```bash
cd ~/reverse-proxy
cp docker-compose.yml docker-compose.yml.backup-$(date +%Y%m%d)
nano docker-compose.yml
```

İki yere ekleme yapılır; başka hiçbir satır değişmez.
- `services: nginx: networks:` listesinin sonuna: `      - akkas-isg-network`
- En alttaki `networks:` bölümünün sonuna:

```yaml
  akkas-isg-network:
    external: true
    name: akkas-isg-network
```

Ardından yalnızca doğrulama yapın: `docker compose config --quiet && echo OK`. Bu komut **vekili yeniden başlatmaz**. Vekili `docker compose up` ile yeniden oluşturmaya gerek yok; bağlantı bir önceki adımda canlı olarak yapıldı.

## 3. İlk yayın

```bash
~/akkas-isg/backend/deploy/deploy.sh
docker ps --filter name=akkas-isg
```

İlk çalıştırmada imaj derlenir (birkaç dakika sürer), veritabanı açılır ve geçişler uygulanır. Sonunda `güncelleme tamamlandı` yazmalı ve iki kapsayıcı da `healthy` görünmeli.

İlk admin hesabını açın. Şifre ekranda görünmez ve komut geçmişine yazılmaz:

```bash
read -rsp "Admin şifresi: " ADMIN_PASSWORD; echo; export ADMIN_PASSWORD
docker exec -e ADMIN_PASSWORD akkas-isg-api npm run -s create-admin -- admin Sistem Yöneticisi
unset ADMIN_PASSWORD
```

## 4. Vekil ve HTTPS

**a) Sertifika doğrulaması için geçici yapılandırma:**

```bash
cp ~/akkas-isg/backend/deploy/nginx/akkas-isg-bootstrap.conf ~/reverse-proxy/conf.d/akkas-isg.conf
docker exec shared-reverse-proxy nginx -t && docker exec shared-reverse-proxy nginx -s reload
```

`nginx -t` hata verirse yeniden yükleme yapılmaz. Bu durumda dosyayı silip (`rm ~/reverse-proxy/conf.d/akkas-isg.conf`) çıktıyı paylaşın.

**b) Sertifika ve otomatik yenileme kancası:**

```bash
sudo certbot certonly --webroot -w /home/debian/reverse-proxy/conf.d \
  -d akkas-isg.213-32-21-117.sslip.io --key-type ecdsa
sudo install -m 0755 ~/akkas-isg/backend/deploy/certbot-deploy-hook.sh \
  /etc/letsencrypt/renewal-hooks/deploy/akkas-isg-nginx.sh
# Kancayı ilk sertifika için bir kez elle çalıştır (sertifikayı vekilin klasörüne kopyalar)
sudo RENEWED_LINEAGE=/etc/letsencrypt/live/akkas-isg.213-32-21-117.sslip.io \
  /etc/letsencrypt/renewal-hooks/deploy/akkas-isg-nginx.sh
```

**c) Asıl yapılandırma:**

```bash
cp ~/akkas-isg/backend/deploy/nginx/akkas-isg.conf ~/reverse-proxy/conf.d/akkas-isg.conf
docker exec shared-reverse-proxy nginx -t && docker exec shared-reverse-proxy nginx -s reload
curl -s https://akkas-isg.213-32-21-117.sslip.io/health
```

Son komut `{"status":"ok","database":"ok"}` dönmeli.

## 5. Gece yedeği

```bash
crontab -l > ~/crontab-$(date +%F).bak
(crontab -l; echo '40 2 * * * /home/debian/akkas-isg/backend/deploy/backup.sh >> /home/debian/akkas-isg-data/backup.log 2>&1') | crontab -
~/akkas-isg/backend/deploy/backup.sh   # bir kez elle deneyin
```

Yedekleme şunları kapsar:
- **Veritabanı:** her gece, 14 gün saklanır.
- **Kapaklar ve sertifika PDF'leri:** 7 gün saklanır.

Videolar yedeklenmez; kaynak dosyalarını kendinizde saklayın. Yedekler aynı diskte durur; önemli dönemlerde bilgisayarınıza da indirin:

```bash
scp debian@213.32.21.117:akkas-isg-data/backups/db-*.dump .
```

## 6. Otomatik güncelleme (GitHub Actions)

**Sunucuda:** Yalnızca `deploy.sh`'ı çalıştırabilen bir anahtar oluşturun.

```bash
ssh-keygen -t ed25519 -N "" -C "github-actions-akkas-isg" -f ~/.ssh/akkas_isg_deploy
echo "command=\"/home/debian/akkas-isg/backend/deploy/deploy.sh\",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty $(cat ~/.ssh/akkas_isg_deploy.pub)" >> ~/.ssh/authorized_keys
base64 -w0 ~/.ssh/akkas_isg_deploy; echo   # gizli anahtar, tek satır: GitHub'a eklenecek
```

**GitHub'da:** Depo → Settings → Secrets and variables → Actions → New repository secret ile üç değer ekleyin.

| Ad | Değer |
| --- | --- |
| `DEPLOY_SSH_KEY` | `base64 -w0 ~/.ssh/akkas_isg_deploy` çıktısındaki tek satır |
| `DEPLOY_HOST` | `213.32.21.117` |
| `DEPLOY_KNOWN_HOSTS` | Mac'te çalıştırılan `ssh-keyscan -t ed25519 213.32.21.117` çıktısı |

Gizli anahtarı GitHub'a ekledikten sonra sunucudan silin (açık anahtar kalır):

```bash
rm ~/.ssh/akkas_isg_deploy
```

**Deneme:** GitHub → Actions → Backend → Run workflow. Testler ve yayın yeşil olmalı. Bundan sonra `backend/` altındaki her değişiklik testleri geçince kendiliğinden canlıya çıkar. Yalnızca mobil değişiklikler sunucuyu güncellemez.

## 7. Doğrulama

```bash
# Çökme denemesi: uygulama kapanır ve kendiliğinden yeniden açılır
docker exec akkas-isg-api pkill node; sleep 20; docker ps --filter name=akkas-isg-api
# Diğer projeler çalışıyor mu?
docker ps --format "table {{.Names}}\t{{.Status}}" | grep -v akkas-isg | head -40
```

## Günlük işler

**Video ve eğitim ekleme.** Videoyu bilgisayarınızdan sunucuya kopyalayın:

```bash
rsync -P yangin-1.mp4 kapak.jpg debian@213.32.21.117:/data/akkas-isg/incoming/
```

Sonra sunucuda:

```bash
docker exec akkas-isg-api npm run -s add-training -- --title "Yangın Güvenliği" --cover /incoming/kapak.jpg --passive
docker exec akkas-isg-api npm run -s add-video -- --training <id> --file /incoming/yangin-1.mp4 --title "Yangının sınıfları"
docker exec akkas-isg-api npm run -s list-trainings
rm /data/akkas-isg/incoming/*   # eklenen dosyalar videolar klasörüne kopyalandı
```

Ardından uygulamada eğitimin **Firmalar** bölümünden eğitimi görecek firmalar seçilir ve eğitim aktif yapılır. Yeni eklenen eğitim hiçbir firmaya atanmamış gelir.

**Ek admin açma.** Admin sayısında sınır yoktur. Admin hesapları uygulamadan açılmaz; sunucudan açılır. Şifre ekranda görünmez ve komut geçmişine yazılmaz:

```bash
read -rsp "Şifre: " ADMIN_PASSWORD; echo; export ADMIN_PASSWORD
docker exec -e ADMIN_PASSWORD akkas-isg-api npm run -s create-admin -- ilhan İlhan Soyad          # canlı
docker exec -e ADMIN_PASSWORD akkas-isg-staging-api npm run -s create-admin -- ilhan İlhan Soyad  # test
unset ADMIN_PASSWORD
```

Sıra: kullanıcı adı, ad, soyad. İki kelimelik soyad tırnakla yazılır (`"Kara Taş"`). Kişi şifresini ilk girişten sonra profilinden değiştirebilir. Canlı ve test ortamının hesapları birbirinden ayrıdır; bir kişinin iki ortamda da hesabı olacaksa ikisinde de açılır.

**Admin şifresini sıfırlama.** Admin şifresini unutursa geçici şifre üretilir; ekrana bir kez yazılır, kişiye iletilir. Admin ilk girişte yeni şifresini belirler ve açık oturumları kapanır:

```bash
docker exec akkas-isg-api npm run -s reset-admin-password -- ilhan          # canlı
docker exec akkas-isg-staging-api npm run -s reset-admin-password -- ilhan  # test
```

**Durum ve kayıtlar:**

```bash
docker ps --filter name=akkas-isg
docker logs --tail 100 akkas-isg-api
tail -50 ~/akkas-isg-data/deploy.log
du -sh /data/akkas-isg/videos; df -h / /data
```

**Elle güncelleme ve geri dönüş:**

```bash
~/akkas-isg/backend/deploy/deploy.sh                       # GitHub'daki son sürüme günceller
docker tag akkas-isg-api:previous akkas-isg-api:current \
  && docker compose -f ~/akkas-isg/backend/deploy/docker-compose.yml up -d api   # bir önceki sürüme döner
```

Geri dönüş yalnızca uygulamayı eski sürüme alır; veritabanı geçişleri geri alınmaz. Bu yüzden geçişler her zaman yalnızca ekleme yapacak şekilde yazılır.

**Disk:** Videolar ek diskte (`/data`, 100 GB) tutulur; bu disk ve ana disk tüm projelerce paylaşılır. Videolar büyüdükçe `du -sh /data/akkas-isg/videos; df -h /data` ile takip edin. Videoları Cloudflare R2'ye taşımak (ücretsiz katman 10 GB, izleme trafiği ücretsiz) ayrı bir geliştirme olarak planlanmıştır.

# Test ortamı

Canlıdan tamamen ayrı, yalnızca **test verisi** tutan ortam: `https://akkas-isg-test.213-32-21-117.sslip.io`

Canlıda yalnızca gerçek firmalar, çalışanlar ve videolar bulunur. Test firmaları, test kullanıcıları ve test videoları yalnızca test ortamına eklenir.

- **Branch:** `develop`'a gönderilen backend değişiklikleri testleri geçince kendiliğinden test ortamına çıkar. `main` canlıya çıkar.
- **Kapsayıcılar:** `akkas-isg-staging-api` ve `akkas-isg-staging-postgres`.
  - Veritabanı ayrıdır ve yedeklenmez.
  - Bellek sınırları canlının yarısıdır.
- **Veri ve dosyalar:** Kendi veritabanı ve kendi medya klasörü vardır (videolar, kapaklar, sertifika PDF'leri). Canlıyla hiçbir şey paylaşılmaz. `staging-reset.sh` test ortamını tamamen boşaltır.

| Yer | İçerik |
| --- | --- |
| `/home/debian/akkas-isg-staging` | `develop` branch'inin klonu |
| `/home/debian/akkas-isg-staging-data/env.production` | Test ortamının gizli ayarları |
| `/home/debian/akkas-isg-staging-data/storage` | Test videoları, kapaklar ve sertifika PDF'leri |
| `/home/debian/akkas-isg-staging-data/incoming` | Test ortamına eklenecek videoların yüklendiği klasör |

## Çalışma şekli (Mac)

Yeni bir değişiklik önce `develop`'a gönderilir ve test ortamında denenir:

```bash
cd ~/Desktop/akkas-isg
git checkout develop && git pull
git am 00NN-....patch && git push && rm 00NN-....patch
```

Test ortamında sorun yoksa canlıya alınır:

```bash
git checkout main && git pull
git merge --ff-only develop && git push
git checkout develop
```

`--ff-only`, main'de develop'ta olmayan bir değişiklik varsa birleştirmeyi durdurur. Böylece canlıya beklenmedik bir şey çıkmaz.

## Kurulum (bir kez)

```bash
# 1. develop branch'inin klonu ve ayarlar
git clone -b develop https://github.com/YUNUSEMREMERMER/akkas-isg.git ~/akkas-isg-staging
bash ~/akkas-isg/backend/deploy/init-env.sh staging

# 2. İlk yayın (imaj, veritabanı, geçişler)
~/akkas-isg/backend/deploy/deploy.sh staging
```

Ardından test admin'i açılır (aşağıda "Test verisi").

**Vekil ve HTTPS** (canlıdaki adımların aynısı, test adresiyle):

```bash
cp ~/akkas-isg/backend/deploy/nginx/akkas-isg-staging-bootstrap.conf ~/reverse-proxy/conf.d/akkas-isg-staging.conf
docker exec shared-reverse-proxy nginx -t && docker exec shared-reverse-proxy nginx -s reload

sudo certbot certonly --webroot -w /home/debian/reverse-proxy/conf.d \
  -d akkas-isg-test.213-32-21-117.sslip.io --key-type ecdsa
# Kanca iki ortamın sertifikasını da tanır; güncel sürümü kurulur
sudo install -m 0755 ~/akkas-isg/backend/deploy/certbot-deploy-hook.sh \
  /etc/letsencrypt/renewal-hooks/deploy/akkas-isg-nginx.sh
sudo RENEWED_LINEAGE=/etc/letsencrypt/live/akkas-isg-test.213-32-21-117.sslip.io \
  /etc/letsencrypt/renewal-hooks/deploy/akkas-isg-nginx.sh

cp ~/akkas-isg/backend/deploy/nginx/akkas-isg-staging.conf ~/reverse-proxy/conf.d/akkas-isg-staging.conf
docker exec shared-reverse-proxy nginx -t && docker exec shared-reverse-proxy nginx -s reload
sleep 3; curl -sS https://akkas-isg-test.213-32-21-117.sslip.io/health
```

## Test verisi

Komutlar canlıdakilerle aynıdır; yalnızca kapsayıcı adı (`akkas-isg-staging-api`) ve yükleme klasörü (`~/akkas-isg-staging-data/incoming`) farklıdır.

```bash
# Test admin'i (şifre ekranda görünmez)
read -rsp "Admin şifresi: " ADMIN_PASSWORD; echo; export ADMIN_PASSWORD
docker exec -e ADMIN_PASSWORD akkas-isg-staging-api npm run -s create-admin -- admin Test Yöneticisi
unset ADMIN_PASSWORD

# Test eğitimi (Mac'ten: rsync -P video.mp4 debian@213.32.21.117:akkas-isg-staging-data/incoming/)
docker exec akkas-isg-staging-api npm run -s add-training -- --title "Deneme Eğitimi" --passive
docker exec akkas-isg-staging-api npm run -s add-video -- --training <id> --file /incoming/video.mp4 --title "Deneme videosu"
docker exec akkas-isg-staging-api npm run -s list-trainings
rm ~/akkas-isg-staging-data/incoming/*
```

Ek admin açma, canlıdaki "Günlük işler" bölümündeki komutla yapılır; kapsayıcı adı `akkas-isg-staging-api` olur.

Test ortamını baştan kurmak için `staging-reset.sh` çalıştırılır; tüm test verisi ve dosyaları silinir, ardından test admin'i yeniden açılır.

## Günlük işler

```bash
~/akkas-isg/backend/deploy/deploy.sh staging     # develop'taki son sürümü elle yayınla
docker logs --tail 100 akkas-isg-staging-api
```

Mobil test sürümü (`npm run apk:staging`) "AKKAŞ İSG Test" adıyla ayrı bir uygulama olarak kurulur. Bu yüzden canlı sürümle aynı telefonda yan yana durabilir.

# Sorun giderme

| Belirti | Neden ve çözüm |
| --- | --- |
| Video/kapak eklerken `EACCES: permission denied` | Depolama klasörlerinden biri `root` sahipliğinde. `ls -la ~/akkas-isg-data/storage` (test için `~/akkas-isg-staging-data/storage`) ile bakılır, `sudo chown debian:debian <klasör>` ile düzeltilir. |
| `npm run apk:*` derlenen uygulama sunucuya bağlanmıyor | `curl -sS https://akkas-isg.213-32-21-117.sslip.io/health` (test: `akkas-isg-test...`) `ok` dönmeli. Dönmüyorsa `docker logs --tail 100 akkas-isg-api` |
| Actions'ta deploy kırmızı | Kayıtta `Hedef:` satırına ve sunucuda `tail -50 ~/akkas-isg-data/deploy.log` (test: `~/akkas-isg-staging-data/deploy.log`) çıktısına bakılır. Sağlık kontrolü geçmezse önceki sürüm kendiliğinden geri gelir. |
| `git pull` "Could not resolve host" | Mac'in internet/DNS bağlantısı geçici olarak kopmuş; bağlantı gelince komut tekrarlanır. `&&` ile bağlı komutlarda sonraki adımlar çalışmaz, patch dosyası silinmez. |
