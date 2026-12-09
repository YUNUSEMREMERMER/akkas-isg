/**
 * Backend adresi .env.local dosyasındaki EXPO_PUBLIC_API_URL değerinden gelir.
 * Expo bu değeri derleme anında koda gömer; değiştirince uygulamayı yeniden yükleyin.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/+$/, "");
