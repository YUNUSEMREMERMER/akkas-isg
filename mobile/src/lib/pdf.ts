import { Linking, Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { absoluteUrl } from "@/api/client";
import { t } from "@/i18n";

/** Sertifika PDF'ini tarayıcıda/sistem görüntüleyicisinde açar. */
export async function openPdf(pdfUrl: string) {
  await Linking.openURL(absoluteUrl(pdfUrl));
}

/**
 * PDF'i telefona indirir ve paylaşım menüsünü açar. Kullanıcı buradan
 * "Dosyalara Kaydet", WhatsApp, e-posta vb. ile gönderebilir.
 */
export async function sharePdf(pdfUrl: string, fileName: string) {
  if (Platform.OS === "web") {
    await openPdf(pdfUrl);
    return;
  }
  const dir = new Directory(Paths.cache, "sertifikalar");
  dir.create({ idempotent: true, intermediates: true });
  const target = new File(dir, `${fileName.replace(/[^\p{L}\d._-]+/gu, "_")}.pdf`);
  const file = await File.downloadFileAsync(absoluteUrl(pdfUrl), target, { idempotent: true });
  if (!(await Sharing.isAvailableAsync())) {
    await openPdf(pdfUrl);
    return;
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle: t("certificate.shareDialog"),
  });
}
