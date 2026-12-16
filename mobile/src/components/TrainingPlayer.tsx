import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { useEvent, useEventListener } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { Ionicons } from "@expo/vector-icons";
import type { Progress } from "@/api/company";
import { myApi } from "@/api/my";
import { absoluteUrl } from "@/api/client";
import { useI18n, type TKey } from "@/i18n";
import { formatClock } from "@/lib/format";
import { advanceFrontier, clampSeek, resumePosition } from "@/lib/playback";
import { font, fonts, makeStyles, radius, spacing, useTheme } from "@/theme";

const HEARTBEAT_MS = 15_000;

interface Props {
  videoId: string;
  streamUrl: string;
  durationSeconds: number;
  initialProgress: Progress;
  /** Sunucunun döndüğü her ilerleme güncellemesinde çağrılır; eğitim tamamlandıysa tamamlanma zamanıyla. */
  onProgress(progress: Progress, trainingCompletedAt: string | null): void;
}

/**
 * Eğitim videosu oynatıcısı.
 * - İleri sarma kapalı, geri sarma açık (tamamlanmış eğitimde serbest).
 * - Oynatma hızı sabit (1x); tam ekran kapalı (tam ekranda sistem kontrolleri ileri sarmaya izin verir).
 * - Oynatma başlarken, oynarken ~15 sn'de bir ve duraklatınca ilerleme sunucuya bildirilir.
 */
export function TrainingPlayer({ videoId, streamUrl, durationSeconds, initialProgress, onProgress }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const completed = initialProgress.status === "COMPLETED";
  const frontier = useRef(completed ? durationSeconds : initialProgress.maxVerifiedSeconds);
  const previousTime = useRef(0);
  const lastSentAt = useRef(0);
  const started = useRef(false);
  const progressRef = useRef(initialProgress);

  const [currentTime, setCurrentTime] = useState(0);
  const [frontierView, setFrontierView] = useState(frontier.current);
  const { t } = useI18n();
  // Uyarının anahtarı saklanır; dil değişince metni de değişir
  const [notice, setNotice] = useState<TKey>();
  const [barWidth, setBarWidth] = useState(0);

  const player = useVideoPlayer(absoluteUrl(streamUrl), (p) => {
    p.timeUpdateEventInterval = 1;
    p.playbackRate = 1;
  });
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  const { status, error } = useEvent(player, "statusChange", { status: player.status });

  const send = useCallback(
    async (position: number) => {
      lastSentAt.current = Date.now();
      try {
        const { progress, trainingCompletedAt } = await myApi.progress(videoId, position);
        const wasCompleted = progressRef.current.status === "COMPLETED";
        progressRef.current = progress;
        if (progress.status === "COMPLETED") {
          frontier.current = durationSeconds;
          setFrontierView(durationSeconds);
          if (!wasCompleted) setNotice(undefined);
        }
        onProgress(progress, trainingCompletedAt);
        return progress;
      } catch {
        // Bağlantı sorunu: bir sonraki bildirimde tekrar denenir
        return undefined;
      }
    },
    [videoId, durationSeconds, onProgress],
  );

  // Hazır olunca kaldığı yerden başlat
  useEventListener(player, "statusChange", ({ status: s }) => {
    if (s !== "readyToPlay" || started.current) return;
    started.current = true;
    const p = progressRef.current;
    const start = resumePosition(p.lastPositionSeconds, p.maxVerifiedSeconds, durationSeconds, p.status === "COMPLETED");
    player.currentTime = start;
    previousTime.current = start;
    setCurrentTime(start);
  });

  useEventListener(player, "timeUpdate", ({ currentTime: t }) => {
    const r = advanceFrontier(frontier.current, previousTime.current, t);
    if (r.seekTo !== undefined) {
      player.currentTime = r.seekTo;
      previousTime.current = r.seekTo;
      setCurrentTime(r.seekTo);
      setNotice("player.noSkip");
      return;
    }
    frontier.current = r.frontier;
    previousTime.current = t;
    setCurrentTime(t);
    setFrontierView(r.frontier);
    if (player.playbackRate !== 1) player.playbackRate = 1;
    if (player.playing && Date.now() - lastSentAt.current >= HEARTBEAT_MS) void send(t);
  });

  useEventListener(player, "playingChange", ({ isPlaying: playing }) => {
    void send(player.currentTime);
    if (playing) setNotice(undefined);
  });

  useEventListener(player, "playToEnd", () => {
    void send(durationSeconds).then((p) => {
      if (p && p.status !== "COMPLETED") {
        // Bazı bildirimler sunucuya ulaşmadıysa doğrulanmış noktadan devam edilmeli
        frontier.current = p.maxVerifiedSeconds;
        setFrontierView(p.maxVerifiedSeconds);
        player.currentTime = p.maxVerifiedSeconds;
        previousTime.current = p.maxVerifiedSeconds;
        setNotice("player.notSynced");
      }
    });
  });

  // Uygulama arka plana geçince duraklat (duraklatma ilerlemeyi de kaydeder)
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active" && player.playing) player.pause();
    });
    return () => sub.remove();
  }, [player]);

  // Ekrandan çıkarken son konumu kaydet
  useEffect(() => {
    return () => {
      void myApi.progress(videoId, previousTime.current).catch(() => {});
    };
  }, [videoId]);

  function togglePlay() {
    if (player.playing) player.pause();
    else player.play();
  }

  function rewind() {
    const t = Math.max(0, player.currentTime - 10);
    player.currentTime = t;
    previousTime.current = t;
    setCurrentTime(t);
  }

  function onSeekPress(x: number | undefined) {
    if (!barWidth || x === undefined || !Number.isFinite(x)) return;
    const { time, blocked } = clampSeek((x / barWidth) * durationSeconds, frontier.current, durationSeconds);
    player.currentTime = time;
    previousTime.current = time;
    setCurrentTime(time);
    setNotice(blocked ? "player.notWatchedYet" : undefined);
  }

  const pct = (v: number) => `${Math.min(100, (v / durationSeconds) * 100)}%` as const;

  return (
    <View style={styles.wrap}>
      <Pressable onPress={togglePlay} accessibilityRole="button" accessibilityLabel={isPlaying ? t("player.pause") : t("player.play")}>
        <VideoView
          player={player}
          style={styles.video}
          nativeControls={false}
          contentFit="contain"
          fullscreenOptions={{ enable: false }}
          allowsPictureInPicture={false}
        />
        {!isPlaying && status === "readyToPlay" ? (
          <View style={styles.overlay} pointerEvents="none">
            <View style={styles.bigPlay}>
              <Ionicons name="play" size={36} color={colors.white} />
            </View>
          </View>
        ) : null}
        {status === "loading" ? (
          <View style={styles.overlay} pointerEvents="none">
            <Text style={styles.overlayText}>{t("common.loading")}</Text>
          </View>
        ) : null}
      </Pressable>

      {status === "error" ? (
        <Text style={styles.error}>
          {t("player.loadFailed")}
          {error?.message ? ` (${error.message})` : ""}
        </Text>
      ) : null}

      <View style={styles.controls}>
        <Pressable
          style={styles.barHit}
          onLayout={(e: LayoutChangeEvent) => setBarWidth(e.nativeEvent.layout.width)}
          onPress={(e) => {
            // Web'de locationX olmayabilir; offsetX kullanılır
            const ev = e.nativeEvent as { locationX?: number; offsetX?: number };
            onSeekPress(ev.locationX ?? ev.offsetX);
          }}
          accessibilityRole="adjustable"
          accessibilityLabel={t("player.progressBar")}
          accessibilityValue={{ min: 0, max: Math.round(durationSeconds), now: Math.round(currentTime) }}
        >
          <View style={styles.track}>
            <View style={[styles.allowed, { width: pct(frontierView) }]} />
            <View style={[styles.played, { width: pct(currentTime) }]} />
          </View>
        </Pressable>
        <View style={styles.row}>
          <Text style={styles.time}>
            {formatClock(currentTime)} / {formatClock(durationSeconds)}
          </Text>
          <View style={styles.buttons}>
            <Pressable onPress={rewind} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("player.back10")}>
              <Ionicons name="play-back" size={26} color={colors.tint} />
            </Pressable>
            <Pressable onPress={togglePlay} hitSlop={10} accessibilityRole="button" accessibilityLabel={isPlaying ? t("player.pause") : t("player.play")}>
              <Ionicons name={isPlaying ? "pause-circle" : "play-circle"} size={44} color={colors.tint} />
            </Pressable>
          </View>
        </View>
        {notice ? <Text style={styles.notice}>{t(notice)}</Text> : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrap: { backgroundColor: colors.surface },
  video: { width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000" },
  overlay: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  bigPlay: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  overlayText: { fontFamily: fonts.regular, color: colors.white, fontSize: font.md },
  error: { fontFamily: fonts.regular, color: colors.danger, padding: spacing.md, fontSize: font.sm },
  controls: { padding: spacing.lg, gap: spacing.sm },
  barHit: { paddingVertical: spacing.sm },
  track: { height: 8, borderRadius: radius.sm, backgroundColor: colors.border, overflow: "hidden" },
  allowed: { position: "absolute", top: 0, bottom: 0, left: 0, backgroundColor: colors.trackAllowed },
  played: { position: "absolute", top: 0, bottom: 0, left: 0, backgroundColor: colors.primary },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  time: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted, fontVariant: ["tabular-nums"] },
  buttons: { flexDirection: "row", alignItems: "center", gap: spacing.xl },
  notice: { fontSize: font.sm, color: colors.warning, fontFamily: fonts.semibold },
}));
