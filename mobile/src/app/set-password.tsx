import { router } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { PasswordChangeForm } from "@/components/PasswordChangeForm";
import { LinkText, Screen, Subtitle } from "@/components/ui";
import { useI18n } from "@/i18n";

/** İlk girişte ve şifre yönetici tarafından sıfırlandıktan sonra zorunlu şifre belirleme. */
export default function SetPasswordScreen() {
  const { signOut } = useAuth();
  const { t } = useI18n();
  return (
    <Screen>
      <Subtitle>{t("auth.setPasswordIntro")}</Subtitle>
      <PasswordChangeForm currentLabel={t("common.temporaryPassword")} onDone={() => router.replace("/")} />
      <LinkText onPress={() => void signOut()}>{t("auth.signOutLink")}</LinkText>
    </Screen>
  );
}
