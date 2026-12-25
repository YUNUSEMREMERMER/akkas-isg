import type { Request } from "express";

/**
 * API yanıt dili. Mesajlar kaynak kodda Türkçe yazılır; istemci `Accept-Language: en`
 * gönderirse hata ve bilgi mesajları buradaki karşılıklarıyla İngilizceye çevrilir.
 * Sertifika PDF'i ile eğitim ve video başlıkları çevrilmez.
 */
export type Lang = "tr" | "en";

/** Accept-Language başlığından desteklenen ilk dili seçer; yoksa Türkçe. */
export function requestLang(req: Pick<Request, "headers">): Lang {
  const header = req.headers["accept-language"];
  if (typeof header !== "string" || !header) return "tr";
  const ranked = header
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { lang: tag.trim().toLowerCase().split("-")[0], q: q ? Number(q.slice(2)) || 0 : 1, index };
    })
    .filter((x) => x.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  for (const { lang } of ranked) {
    if (lang === "tr" || lang === "en") return lang;
  }
  return "tr";
}

/** Türkçe mesaj → İngilizce karşılığı. Yeni bir kullanıcı mesajı eklenince buraya da eklenmeli (test kontrol eder). */
export const EN_MESSAGES: Record<string, string> = {
  // Genel
  "Gönderilen bilgiler geçersiz.": "The submitted information is invalid.",
  "Oturum açmanız gerekiyor.": "You need to sign in.",
  "Bu işlem için yetkiniz yok.": "You are not allowed to do this.",
  "Kayıt bulunamadı.": "Record not found.",
  "İstenen adres bulunamadı.": "The requested address was not found.",
  "Gönderilen veri çok büyük.": "The submitted data is too large.",
  "İstek gövdesi geçerli JSON değil.": "The request body is not valid JSON.",
  "Beklenmeyen bir hata oluştu.": "An unexpected error occurred.",
  "Geçersiz kayıt numarası.": "Invalid record ID.",
  "Durum ACTIVE veya PASSIVE olmalı.": "Status must be ACTIVE or PASSIVE.",

  // Oturum ve hesap
  "Kullanıcı adı veya şifre hatalı.": "Incorrect username or password.",
  "Hesabınız firma yetkilisinin onayını bekliyor.": "Your account is awaiting approval by your company manager.",
  "Hesabınız pasif durumda. Yöneticinize başvurun.": "Your account is inactive. Please contact your manager.",
  "Hesabınız aktif değil. Yöneticinize başvurun.": "Your account is not active. Please contact your manager.",
  "Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.": "Your session has expired. Please sign in again.",
  "Devam etmeden önce yeni şifrenizi belirlemelisiniz.": "You must set a new password before continuing.",
  "Çok fazla hatalı deneme yapıldı. Lütfen biraz sonra tekrar deneyin.":
    "Too many failed attempts. Please try again later.",
  "Firma kodu bulunamadı. Kodu firma yetkilinizden kontrol edin.":
    "Company code not found. Please check the code with your company manager.",
  "Kaydınız alındı. Firma yetkiliniz onayladıktan sonra giriş yapabilirsiniz.":
    "Your registration has been received. You can sign in after your company manager approves it.",
  "Bu kullanıcı adı kullanılıyor. Lütfen başka bir kullanıcı adı seçin.":
    "This username is already taken. Please choose another one.",
  "Kullanıcı bulunamadı.": "User not found.",
  "Mevcut şifre hatalı.": "Current password is incorrect.",
  "Kullanıcı adı zorunlu.": "Username is required.",
  "Şifre zorunlu.": "Password is required.",
  "Yenileme anahtarı zorunlu.": "Refresh token is required.",
  "Mevcut şifre zorunlu.": "Current password is required.",
  "Yeni şifre mevcut şifreden farklı olmalı.": "The new password must be different from the current one.",

  // Kullanıcı adı, şifre, ad soyad, firma
  "Kullanıcı adı en az 3 karakter olmalı.": "Username must be at least 3 characters.",
  "Kullanıcı adı en fazla 50 karakter olabilir.": "Username can be at most 50 characters.",
  "Kullanıcı adı yalnızca harf, rakam, nokta, tire ve alt çizgi içerebilir.":
    "Username may contain only letters, digits, dots, hyphens and underscores.",
  "Şifre en az 8 karakter olmalı.": "Password must be at least 8 characters.",
  "Şifre en fazla 72 karakter olabilir.": "Password can be at most 72 characters.",
  "Şifre en az bir harf içermeli.": "Password must contain at least one letter.",
  "Şifre en az bir rakam içermeli.": "Password must contain at least one digit.",
  "Ad zorunlu.": "First name is required.",
  "Ad en fazla 50 karakter olabilir.": "First name can be at most 50 characters.",
  "Ad yalnızca harf içerebilir.": "First name may contain only letters.",
  "Soyad zorunlu.": "Last name is required.",
  "Soyad en fazla 50 karakter olabilir.": "Last name can be at most 50 characters.",
  "Soyad yalnızca harf içerebilir.": "Last name may contain only letters.",
  "Firma kodu zorunlu.": "Company code is required.",
  "Firma kodu en fazla 50 karakter olabilir.": "Company code can be at most 50 characters.",
  "Firma unvanı en az 2 karakter olmalı.": "Company name must be at least 2 characters.",
  "Firma unvanı en fazla 200 karakter olabilir.": "Company name can be at most 200 characters.",

  // Admin
  "Bu firmanın aktif bir yetkilisi var. Yeni yetkili için önce mevcut yetkiliyi pasife alın.":
    "This company already has an active manager. Deactivate the current manager before adding a new one.",
  "Firma yetkilisi bulunamadı.": "Company manager not found.",

  // Firma yetkilisi: çalışanlar
  "Çalışan bulunamadı.": "Employee not found.",
  "Bu çalışanın onay bekleyen bir kaydı yok.": "This employee has no pending registration.",
  "Onay bekleyen kayıt için önce onaylayın veya reddedin.": "Approve or reject the pending registration first.",
  "Onay bekleyen kaydın şifresi sıfırlanamaz.": "The password of a pending registration cannot be reset.",

  // Eğitimler, videolar ve medya
  "Eğitim bulunamadı.": "Training not found.",
  "Eğitim bulunamadı veya artık yayında değil.": "Training not found or no longer published.",
  "Firma bulunamadı.": "Company not found.",
  "Yetkili ve yönetici hesapları uygulamadan silinemez. Hesabınızın silinmesi için bizimle iletişime geçin.":
    "Manager and administrator accounts cannot be deleted in the app. Please contact us to have your account deleted.",
  "Şifre hatalı.": "Incorrect password.",
  "Listede bulunamayan bir firma var.": "The list contains a company that was not found.",
  "Listede bulunamayan bir eğitim var.": "The list contains a training that was not found.",
  "Firma listesi geçersiz.": "Invalid company list.",
  "Eğitim listesi geçersiz.": "Invalid training list.",
  "Video bulunamadı.": "Video not found.",
  "Test ortamında kapak görseli değiştirilemez.": "The cover image cannot be changed in the test environment.",
  "Video bulunamadı veya artık yayında değil.": "Video not found or no longer published.",
  "Bu videoyu izlemek için önce önceki videoları tamamlayın.": "Complete the previous videos before watching this one.",
  "Eğitimin son videosu silinemez. Eğitimi silebilirsiniz.":
    "The last video of a training cannot be deleted. You can delete the training instead.",
  "Eğitimdeki videoların hepsi, her biri bir kez gönderilmeli.": "Send every video of the training exactly once.",
  "En az bir video gönderilmeli.": "Send at least one video.",
  "Konum saniye cinsinden sayı olmalı.": "Position must be a number of seconds.",
  "Konum negatif olamaz.": "Position cannot be negative.",
  "Konum geçersiz.": "Invalid position.",
  "Başlık en az 2 karakter olmalı.": "Title must be at least 2 characters.",
  "Başlık en fazla 200 karakter olabilir.": "Title can be at most 200 characters.",
  "Açıklama en fazla 2000 karakter olabilir.": "Description can be at most 2000 characters.",
  "Değiştirilecek bir alan gönderin.": "Send at least one field to change.",
  "Kapak görseli JPEG, PNG veya WebP biçiminde olmalı.": "The cover image must be JPEG, PNG or WebP.",
  "Kapak görseli en fazla 5 MB olabilir.": "The cover image can be at most 5 MB.",
  'Görsel "cover" alanında tek dosya olarak gönderilmeli.': 'The image must be sent as a single file in the "cover" field.',
  "Kapak görseli seçilmedi.": "No cover image was selected.",
  "Dosya bulunamadı.": "File not found.",
  "Bağlantının süresi dolmuş veya geçersiz.": "The link has expired or is invalid.",

  // Sertifikalar
  "Sertifika bulunamadı.": "Certificate not found.",
  "Bu eğitim için sertifika zaten oluşturulmuş.": "A certificate has already been issued for this training.",
  "Çalışan bu eğitimi henüz tamamlamadı.": "The employee has not completed this training yet.",
  "Seçilen eğitimlerden bazıları için sertifika oluşturulamıyor.":
    "Certificates cannot be issued for some of the selected trainings.",
  "Geçersiz çalışan numarası.": "Invalid employee ID.",
  "Geçersiz video numarası.": "Invalid video ID.",
  "Geçersiz eğitim numarası.": "Invalid training ID.",
  "En az bir sertifika seçilmeli.": "Select at least one certificate.",
  "Tek seferde en fazla 100 sertifika oluşturulabilir.": "At most 100 certificates can be issued at once.",
};

/** Mesajı istenen dile çevirir; karşılığı yoksa Türkçesini döner. */
export function translate(message: string, lang: Lang): string {
  if (lang === "tr") return message;
  return EN_MESSAGES[message] ?? message;
}

/** Hata ayrıntılarındaki (ör. alan hataları) `message` alanlarını çevirir. */
export function translateDetails(details: unknown, lang: Lang): unknown {
  if (lang === "tr" || details === null || typeof details !== "object") return details;
  if (Array.isArray(details)) return details.map((d) => translateDetails(d, lang));
  const out: Record<string, unknown> = { ...(details as Record<string, unknown>) };
  if (typeof out.message === "string") out.message = translate(out.message, lang);
  return out;
}
