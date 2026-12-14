/**
 * app.json'u temel alır; yalnızca derleme anında belirlenen ayarları ekler.
 *
 * ALLOW_HTTP=1 → Android'de şifresiz http bağlantısına izin verilir. YALNIZCA test APK'sı içindir
 * (sunucu henüz https değilken Mac'teki backend'e bağlanmak için: npm run apk:test).
 * Mağaza derlemelerinde bu değişken verilmez; uygulama yalnızca https sunucuya bağlanır.
 */
module.exports = ({ config }) => {
  if (process.env.ALLOW_HTTP !== "1") return config;
  return {
    ...config,
    plugins: [...(config.plugins ?? []), ["expo-build-properties", { android: { usesCleartextTraffic: true } }]],
  };
};
