import { router } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { PasswordChangeForm } from "@/components/PasswordChangeForm";
import { LinkText, Screen, Subtitle } from "@/components/ui";

/** İlk girişte ve şifre yönetici tarafından sıfırlandıktan sonra zorunlu şifre belirleme. */
export default function SetPasswordScreen() {
  const { signOut } = useAuth();
  return (
    <Screen>
      <Subtitle>
        Güvenliğiniz için size verilen geçici şifreyi kendi belirleyeceğiniz yeni bir şifreyle değiştirmelisiniz.
      </Subtitle>
      <PasswordChangeForm currentLabel="Geçici şifre" onDone={() => router.replace("/")} />
      <LinkText onPress={() => void signOut()}>Çıkış yap</LinkText>
    </Screen>
  );
}
