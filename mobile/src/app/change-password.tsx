import { Alert } from "react-native";
import { router } from "expo-router";
import { PasswordChangeForm } from "@/components/PasswordChangeForm";
import { Screen, Subtitle } from "@/components/ui";

export default function ChangePasswordScreen() {
  return (
    <Screen>
      <Subtitle>Şifrenizi değiştirdiğinizde diğer cihazlardaki oturumlarınız kapanır.</Subtitle>
      <PasswordChangeForm
        currentLabel="Mevcut şifre"
        onDone={() => {
          Alert.alert("Şifreniz değiştirildi");
          router.back();
        }}
      />
    </Screen>
  );
}
