import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Platform, StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useI18n } from "@/i18n";
import { fonts } from "@/theme";

/** Açılış ekranının zemini; app.json'daki splash rengiyle aynı olmalı. */
export const SPLASH_BACKGROUND = "#0B2E1B";
/** Sistem açılış ekranındaki A'nın genişliği (app.json imageWidth). */
const MARK_SIZE = 200;
/** Logonun okunabilmesi için en kısa görünme süresi. */
const MIN_VISIBLE_MS = 1200;

/**
 * Uygulamanın kendi açılış ekranı. Sistem açılış ekranı (koyu yeşil zemin, ortada A) kapanınca
 * aynı yerde başlar: A tam logoya dönüşür, altta telif yazısı görünür. Uygulama hazır olunca kaybolur.
 * Sistem açılış ekranına yazı konamadığı (Android 12+ yalnızca ortada simge gösterir) için bu ekran vardır.
 */
export function BrandSplash({ ready }: { ready: boolean }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(true);
  const [minElapsed, setMinElapsed] = useState(false);
  const reveal = useRef(new Animated.Value(0)).current; // 0: yalnızca A, 1: tam logo
  const fade = useRef(new Animated.Value(1)).current;
  const native = Platform.OS !== "web";

  function onLayout() {
    // Bu ekran çizildikten sonra sistem açılış ekranı kapanır; arada boş kare görünmez
    void SplashScreen.hideAsync().catch(() => {});
    Animated.timing(reveal, {
      toValue: 1,
      duration: 650,
      delay: 150,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: native,
    }).start();
  }

  useEffect(() => {
    const timer = setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready || !minElapsed) return;
    Animated.timing(fade, { toValue: 0, duration: 350, useNativeDriver: native }).start(() => setVisible(false));
  }, [ready, minElapsed, fade, native]);

  if (!visible) return null;
  return (
    <Animated.View style={[styles.root, { opacity: fade }]} onLayout={onLayout} pointerEvents={ready ? "none" : "auto"}>
      <StatusBar style="light" />
      <Animated.Image
        source={require("../../assets/splash-icon.png")}
        style={[
          styles.mark,
          {
            opacity: reveal.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: "clamp" }),
            transform: [{ scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [1, 0.85] }) }],
          },
        ]}
        resizeMode="contain"
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
      <Animated.View
        style={[
          styles.logoWrap,
          {
            opacity: reveal.interpolate({ inputRange: [0.3, 1], outputRange: [0, 1], extrapolate: "clamp" }),
            transform: [{ scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
          },
        ]}
      >
        <Image
          source={require("../../assets/logo-dark.png")}
          style={styles.logo}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel="AKKAŞ İSG"
        />
      </Animated.View>
      <Animated.View style={[styles.footer, { bottom: insets.bottom + 28, opacity: reveal }]}>
        <Text style={styles.copyright}>{t("common.copyright")}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: SPLASH_BACKGROUND,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
  },
  mark: { position: "absolute", width: MARK_SIZE, height: MARK_SIZE },
  logoWrap: { position: "absolute" },
  // logo-dark.png: 960 × 347
  logo: { width: 240, height: 87 },
  footer: { position: "absolute", left: 24, right: 24, alignItems: "center" },
  copyright: { fontFamily: fonts.medium, fontSize: 12, color: "rgba(255,255,255,0.6)", textAlign: "center" },
});
