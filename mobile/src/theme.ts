import { useMemo, useSyncExternalStore } from "react";
import { Appearance, StyleSheet, useColorScheme } from "react-native";
import { storage } from "@/lib/storage";

/**
 * Uygulama renkleri ve ölçüleri. Renkler logodan alınmıştır; sertifika tasarımında da aynıları kullanılır.
 * Açık ve koyu olmak üzere iki palet vardır. Bileşenler renkleri useTheme() veya makeStyles() ile alır;
 * böylece tema değişince ekranlar yeniden çizilir.
 */
const light = {
  /** Dolgu rengi: butonlar, seçili çip, ilerleme çubuğu */
  primary: "#18552C",
  /** Üst başlık çubuğu */
  header: "#18552C",
  /** Zemin üzerindeki vurgulu yazı ve simgeler: başlıklar, bağlantılar, ikincil butonlar */
  tint: "#18552C",
  accent: "#23874E",
  background: "#F4F7F5",
  surface: "#FFFFFF",
  /** Form alanları ve ikincil zeminler */
  surfaceAlt: "#F0F5F1",
  text: "#14201A",
  textMuted: "#56665D",
  border: "#DCE5DF",
  danger: "#C0392B",
  dangerFill: "#C0392B",
  dangerBg: "#FDECEA",
  success: "#1B7545",
  successBg: "#E6F4EC",
  warning: "#855C00",
  warningBg: "#FFF4D6",
  infoBg: "#E7F2EB",
  mutedBg: "#ECEFED",
  /** Seçili satırın zemini */
  selectedBg: "#E7F2EB",
  /** Görsel yokken gösterilen simge */
  placeholder: "#C5D3CA",
  /** Oynatıcıda izlenmiş (sarılabilir) bölüm */
  trackAllowed: "#B5CDBE",
  white: "#FFFFFF",
  /** Gölge rengi */
  shadow: "#0B2E1B",
  /** Degrade kahraman kartları (koyu yeşil → yeşil) */
  heroFrom: "#0B2E1B",
  heroMid: "#17502F",
  heroTo: "#237D49",
  /** Degrade kart üzerindeki açık yeşil etiket */
  heroLabel: "#9FE3BB",
  /** İlerleme halkası, onay işaretleri gibi parlak vurgu */
  mint: "#6FD39A",
};

export type Colors = typeof light;

const dark: Colors = {
  primary: "#1F7A45",
  header: "#16301F",
  tint: "#6FD39A",
  accent: "#2A8F57",
  background: "#0D1310",
  surface: "#18201B",
  surfaceAlt: "#212A24",
  text: "#E6ECE8",
  textMuted: "#9BA8A1",
  border: "#2E3833",
  danger: "#FF8A80",
  dangerFill: "#B3261E",
  dangerBg: "#3B1C1A",
  success: "#5CC98A",
  successBg: "#173525",
  warning: "#F2C14E",
  warningBg: "#3A3012",
  infoBg: "#1B2E23",
  mutedBg: "#2A302C",
  selectedBg: "#1B2E23",
  placeholder: "#4A5650",
  trackAllowed: "#3D5446",
  white: "#FFFFFF",
  shadow: "#000000",
  heroFrom: "#0A2416",
  heroMid: "#123F26",
  heroTo: "#1C6438",
  heroLabel: "#9FE3BB",
  mint: "#6FD39A",
};

export const palettes = { light, dark };
export type Scheme = keyof typeof palettes;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };

export const font = { xs: 12, sm: 13, md: 15, lg: 17, xl: 20, xxl: 26, display: 32 };

/**
 * Yazı tipi: Plus Jakarta Sans. Android'de kalınlık fontWeight ile seçilemediği için
 * her kalınlığın ayrı bir ailesi vardır; stillerde fontWeight yerine bunlar kullanılır.
 */
export const fonts = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extrabold: "PlusJakartaSans_800ExtraBold",
};

/** Yumuşak gölge: 1 kartlar, 2 yüzen menü ve kahraman kartlar, 3 belirgin. */
export function shadow(colors: Colors, level: 1 | 2 | 3 = 1) {
  const s = { 1: [6, 20, 0.07, 3], 2: [12, 32, 0.16, 8], 3: [16, 40, 0.26, 12] }[level] as [number, number, number, number];
  return {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: s[0] },
    shadowRadius: s[1] / 2,
    shadowOpacity: s[2],
    elevation: s[3],
  };
}

/* ---------------------------------------------------------------------------------------------
 * Tema seçimi: "system" telefonun ayarını izler; "light"/"dark" sabitler. Seçim cihazda saklanır.
 * ------------------------------------------------------------------------------------------- */

export type ThemePreference = "system" | Scheme;
export const THEME_PREFERENCES: ThemePreference[] = ["system", "light", "dark"];
const THEME_KEY = "akkas.theme";

let preference: ThemePreference = "system";
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getPreference = () => preference;

/** Sistem pencereleri (uyarılar, klavye) de seçilen temada açılsın diye işletim sistemine bildirilir. */
function applyToSystem(pref: ThemePreference) {
  try {
    Appearance.setColorScheme?.(pref === "system" ? "unspecified" : pref);
  } catch {
    // Web'de desteklenmez; uygulamanın kendi renkleri yine de değişir
  }
}

export async function loadThemePreference(): Promise<void> {
  const saved = await storage.getItemAsync(THEME_KEY).catch(() => null);
  if (saved === "light" || saved === "dark" || saved === "system") preference = saved;
  applyToSystem(preference);
}

export async function setThemePreference(pref: ThemePreference): Promise<void> {
  if (pref !== preference) {
    preference = pref;
    applyToSystem(pref);
    listeners.forEach((l) => l());
  }
  await storage.setItemAsync(THEME_KEY, pref).catch(() => {});
}

/** Etkin tema, renkler ve kullanıcının tercihi. */
export function useTheme() {
  const pref = useSyncExternalStore(subscribe, getPreference, getPreference);
  const system = useColorScheme();
  const scheme: Scheme = pref === "system" ? (system === "dark" ? "dark" : "light") : pref;
  return { scheme, colors: palettes[scheme], preference: pref, setPreference: setThemePreference };
}

/**
 * Temaya bağlı stil kancası üretir:
 *   const useStyles = makeStyles((colors) => ({ box: { backgroundColor: colors.surface } }));
 *   function Comp() { const styles = useStyles(); ... }
 * Stiller tema başına bir kez oluşturulur.
 */
/** StyleSheet.create'in kabul ettiği stil haritası. */
type StyleMap = Parameters<typeof StyleSheet.create>[0];

export function makeStyles<S extends StyleMap>(factory: (colors: Colors) => S & StyleMap) {
  const cache: Partial<Record<Scheme, Readonly<S>>> = {};
  return function useStyles(): Readonly<S> {
    const { scheme } = useTheme();
    return useMemo(() => (cache[scheme] ??= StyleSheet.create(factory(palettes[scheme]))), [scheme]);
  };
}
