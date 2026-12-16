import PDFDocument from "pdfkit";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Sertifika PDF şablonu. Tasarımın tamamı bu dosyadadır. Logo varsayılan olarak assets/logo içindedir;
 * ortam değişkeniyle (CERTIFICATE_LOGO_PATH) başka bir dosya verilebilir.
 * Türkçe karakterler için Inter yazı tipi kullanılır (assets/fonts, SIL Open Font License).
 */

export interface CertificatePdfData {
  certificateNumber: string;
  employeeFullName: string;
  companyName: string;
  trainingTitle: string;
  trainingDurationSeconds: number;
  completedAt: Date;
  issuedAt: Date;
  issuerFullName: string;
  logoPath?: string;
}

/** assets klasörü: hem kaynak koddan (src/lib) hem derlenmiş koddan (dist/src/lib) bulunur. */
function findAssetsDir(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 5; i++) {
    const candidate = path.join(dir, "assets");
    if (existsSync(path.join(candidate, "fonts", "Inter-Regular.ttf"))) return candidate;
    dir = path.dirname(dir);
  }
  throw new Error("Sertifika yazı tipleri bulunamadı (assets/fonts).");
}

const ASSETS_DIR = findAssetsDir();
const FONTS_DIR = path.join(ASSETS_DIR, "fonts");
export const DEFAULT_LOGO_PATH = path.join(ASSETS_DIR, "logo", "akkas-isg-logo.png");
const FONT = {
  regular: path.join(FONTS_DIR, "Inter-Regular.ttf"),
  semibold: path.join(FONTS_DIR, "Inter-SemiBold.ttf"),
  bold: path.join(FONTS_DIR, "Inter-Bold.ttf"),
};

const COLOR = {
  primary: "#18552C",
  accent: "#23874E",
  text: "#1E2430",
  muted: "#5B6472",
};

const dateFormat = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function formatDate(date: Date): string {
  return dateFormat.format(date);
}

/** 754 → "12 dakika 34 saniye", 3900 → "1 saat 5 dakika" */
export function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const parts: string[] = [];
  if (h) parts.push(`${h} saat`);
  if (m) parts.push(`${m} dakika`);
  if (s && !h) parts.push(`${s} saniye`);
  return parts.join(" ") || "0 saniye";
}

export function renderCertificatePdf(data: CertificatePdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: 0,
      info: {
        Title: `Sertifika ${data.certificateNumber}`,
        Author: "AKKAŞ İSG",
        Subject: data.trainingTitle,
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.registerFont("regular", FONT.regular);
    doc.registerFont("semibold", FONT.semibold);
    doc.registerFont("bold", FONT.bold);

    const W = doc.page.width; // 841.89
    const H = doc.page.height; // 595.28
    const contentX = 90;
    const contentW = W - contentX * 2;

    // Çerçeve
    doc.lineWidth(6).strokeColor(COLOR.primary).rect(24, 24, W - 48, H - 48).stroke();
    doc.lineWidth(1).strokeColor(COLOR.accent).rect(38, 38, W - 76, H - 76).stroke();

    // Logo (bulunamazsa yazı)
    const logoPath = data.logoPath || DEFAULT_LOGO_PATH;
    if (existsSync(logoPath)) {
      doc.image(logoPath, contentX, 58, { fit: [180, 65] });
    } else {
      doc.font("bold").fontSize(20).fillColor(COLOR.primary).text("AKKAŞ İSG", contentX, 72);
    }

    // Başlık
    doc
      .font("bold")
      .fontSize(40)
      .fillColor(COLOR.primary)
      .text("SERTİFİKA", contentX, 130, { width: contentW, align: "center", characterSpacing: 6 });
    doc
      .font("semibold")
      .fontSize(13)
      .fillColor(COLOR.accent)
      .text("İŞ SAĞLIĞI VE GÜVENLİĞİ EĞİTİMİ", contentX, 185, { width: contentW, align: "center", characterSpacing: 2 });

    // Kişi
    doc.font("regular").fontSize(13).fillColor(COLOR.muted).text("Bu belge,", contentX, 232, { width: contentW, align: "center" });
    doc.font("bold").fontSize(30).fillColor(COLOR.text).text(data.employeeFullName, contentX, 254, {
      width: contentW,
      align: "center",
    });
    const nameLineY = doc.y + 6;
    doc
      .lineWidth(0.8)
      .strokeColor(COLOR.accent)
      .moveTo(W / 2 - 170, nameLineY)
      .lineTo(W / 2 + 170, nameLineY)
      .stroke();

    // Açıklama
    doc
      .font("regular")
      .fontSize(13)
      .fillColor(COLOR.text)
      .text(`${data.companyName} çalışanı olarak`, contentX, nameLineY + 16, { width: contentW, align: "center" })
      .moveDown(0.3);
    doc
      .font("semibold")
      .fontSize(17)
      .fillColor(COLOR.primary)
      .text(`“${data.trainingTitle}”`, { width: contentW, align: "center" })
      .moveDown(0.3);
    doc
      .font("regular")
      .fontSize(13)
      .fillColor(COLOR.text)
      .text(
        `eğitimini (${formatDuration(data.trainingDurationSeconds)}) ${formatDate(data.completedAt)} tarihinde başarıyla tamamladığını gösterir.`,
        { width: contentW, align: "center" },
      );

    // Alt bilgi: sol tarafta numara ve tarih, sağda imza alanı
    const footerY = H - 150;
    doc.font("regular").fontSize(10).fillColor(COLOR.muted).text("Sertifika No", contentX, footerY);
    doc.font("semibold").fontSize(12).fillColor(COLOR.text).text(data.certificateNumber, contentX, footerY + 14);
    doc.font("regular").fontSize(10).fillColor(COLOR.muted).text("Düzenlenme Tarihi", contentX, footerY + 40);
    doc.font("semibold").fontSize(12).fillColor(COLOR.text).text(formatDate(data.issuedAt), contentX, footerY + 54);

    const signW = 240;
    const signX = W - contentX - signW;
    doc
      .lineWidth(0.8)
      .strokeColor(COLOR.text)
      .moveTo(signX, footerY + 30)
      .lineTo(signX + signW, footerY + 30)
      .stroke();
    doc.font("semibold").fontSize(12).fillColor(COLOR.text).text(data.issuerFullName, signX, footerY + 38, {
      width: signW,
      align: "center",
    });
    doc.font("regular").fontSize(10).fillColor(COLOR.muted).text("Firma Yetkilisi", signX, doc.y + 2, {
      width: signW,
      align: "center",
    });

    doc.end();
  });
}
