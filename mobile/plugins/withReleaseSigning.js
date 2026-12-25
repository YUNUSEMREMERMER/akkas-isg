/**
 * Android release derlemelerini Google Play yükleme anahtarıyla (upload key) imzalar.
 *
 * Anahtar bilgileri repoda DEĞİL, Mac'teki ~/.gradle/gradle.properties dosyasında durur:
 *   AKKAS_UPLOAD_STORE_FILE=/Users/.../akkas-isg-upload.keystore
 *   AKKAS_UPLOAD_STORE_PASSWORD=...
 *   AKKAS_UPLOAD_KEY_ALIAS=akkas-isg
 *   AKKAS_UPLOAD_KEY_PASSWORD=...
 * Bu bilgiler yoksa (ör. test APK'sı derlenirken) release derlemesi eskisi gibi hata ayıklama
 * anahtarıyla imzalanır. android/ klasörü her prebuild'de yeniden üretildiği için ayar burada yapılır.
 */
const { withAppBuildGradle } = require("@expo/config-plugins");

const MARK = "// akkas-release-signing";

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes(MARK)) return cfg;

    const before = src;
    src = src.replace(
      /signingConfigs \{\n/,
      `signingConfigs {
        ${MARK}
        release {
            if (project.hasProperty('AKKAS_UPLOAD_STORE_FILE')) {
                storeFile file(AKKAS_UPLOAD_STORE_FILE)
                storePassword AKKAS_UPLOAD_STORE_PASSWORD
                keyAlias AKKAS_UPLOAD_KEY_ALIAS
                keyPassword AKKAS_UPLOAD_KEY_PASSWORD
            }
        }
`,
    );
    // buildTypes.release içindeki imza satırı
    src = src.replace(
      /(release \{[^}]*?)signingConfig signingConfigs\.debug/,
      "$1signingConfig project.hasProperty('AKKAS_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug",
    );
    if (src === before || !src.includes("signingConfigs.release")) {
      throw new Error("withReleaseSigning: android/app/build.gradle beklenen biçimde değil; imza ayarı eklenemedi.");
    }
    cfg.modResults.contents = src;
    return cfg;
  });
};
