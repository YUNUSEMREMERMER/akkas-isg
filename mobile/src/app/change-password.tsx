import { Alert } from "react-native";
import { router } from "expo-router";
import { PasswordChangeForm } from "@/components/PasswordChangeForm";
import { Screen, Subtitle } from "@/components/ui";
import { useI18n } from "@/i18n";

export default function ChangePasswordScreen() {
  const { t } = useI18n();
  return (
    <Screen>
      <Subtitle>{t("auth.changePasswordIntro")}</Subtitle>
      <PasswordChangeForm
        currentLabel={t("auth.currentPassword")}
        onDone={() => {
          Alert.alert(t("auth.passwordChanged"));
          router.back();
        }}
      />
    </Screen>
  );
}
