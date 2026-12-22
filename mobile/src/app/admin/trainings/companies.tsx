import { useLocalSearchParams } from "expo-router";
import { Screen } from "@/components/ui";
import { TrainingCompaniesSection } from "@/components/TrainingAssignments";

/** Eğitimin firmaları: eğitimi hangi firmaların çalışanları görür? (eğitim detayından açılır) */
export default function TrainingCompaniesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Screen>
      <TrainingCompaniesSection trainingId={id} />
    </Screen>
  );
}
