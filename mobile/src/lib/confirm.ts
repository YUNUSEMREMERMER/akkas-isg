import { Alert, Platform } from "react-native";
import { t } from "@/i18n";

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmText: string;
  destructive?: boolean;
}

/**
 * "Emin misiniz?" penceresi. Kullanıcı onaylarsa true döner.
 * (Web'de Alert düğmeleri çalışmadığı için tarayıcının onay penceresi kullanılır.)
 */
export function confirm({ title, message, confirmText, destructive }: ConfirmOptions): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(globalThis.confirm?.([title, message].filter(Boolean).join("\n\n")) ?? false);
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: t("common.cancel"), style: "cancel", onPress: () => resolve(false) },
        { text: confirmText, style: destructive ? "destructive" : "default", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/** Bilgi penceresi (tek düğmeli). */
export function notify(title: string, message?: string) {
  if (Platform.OS === "web") {
    globalThis.alert?.([title, message].filter(Boolean).join("\n\n"));
    return;
  }
  Alert.alert(title, message);
}
