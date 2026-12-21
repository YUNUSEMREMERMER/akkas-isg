/**
 * app.json'u temel alır; yalnızca derleme anında belirlenen ayarları ekler.
 *
 * APP_VARIANT=staging → test ortamı sürümü: adı "AKKAŞ İSG Test", paket kimliği ayrı (com.akkas.isg.staging).
 * Böylece test sürümü canlı sürümün üzerine kurulmaz, ikisi aynı telefonda yan yana durabilir
 * (npm run apk:staging).
 *
 * ALLOW_HTTP=1 → Android'de şifresiz http bağlantısına izin verilir. YALNIZCA yerel test APK'sı içindir
 * (Mac'teki backend'e bağlanmak için: npm run apk:test). Canlı ve test ortamı derlemelerinde verilmez;
 * uygulama yalnızca https sunucuya bağlanır.
 */
module.exports = ({ config }) => {
  let result = config;

  if (process.env.APP_VARIANT === "staging") {
    result = {
      ...result,
      name: `${config.name} Test`,
      ios: { ...config.ios, bundleIdentifier: `${config.ios.bundleIdentifier}.staging` },
      android: { ...config.android, package: `${config.android.package}.staging` },
    };
  }

  if (process.env.ALLOW_HTTP === "1") {
    result = {
      ...result,
      plugins: [...(result.plugins ?? []), ["expo-build-properties", { android: { usesCleartextTraffic: true } }]],
    };
  }
  return result;
};
