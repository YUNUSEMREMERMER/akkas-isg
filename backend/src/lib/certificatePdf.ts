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

/** Örgü bandı ölçüleri (pt) */
const BORDER = {
  inset: 16, // sayfa kenarından bandın dış kenarına
  band: 22, // bant kalınlığı
  strand: 3, // beyaz şerit kalınlığı
  gap: 1.1, // alttan geçen şeritte üstteki şeridin iki yanında kalan boşluk
};

/**
 * Sayfanın çevresine örgü (iki şeritli Kelt örgüsü) desenli bant çizer: yeşil zemin üstünde birbirinin
 * altından ve üstünden geçen beyaz şeritler, köşelerde düğüm süsü. Desen her kenarda tam sayıda
 * tekrar edecek şekilde gerilir.
 */
function drawBraidBorder(doc: PDFKit.PDFDocument, x: number, y: number, w: number, h: number) {
  const { band, strand, gap } = BORDER;
  doc.save();
  doc.rect(x, y, w, h).rect(x + band, y + band, w - band * 2, h - band * 2).fillColor(COLOR.primary).fill("even-odd");
  // Bandın iki kenarında ince beyaz çizgi
  doc.lineWidth(0.7).strokeColor("#FFFFFF");
  doc.rect(x + 2, y + 2, w - 4, h - 4).stroke();
  doc.rect(x + band - 2, y + band - 2, w - (band - 2) * 2, h - (band - 2) * 2).stroke();

  // Kenarlar: köşe kareleri arasında, bant ortasından geçen örgü
  const sides: [number, number, number, number][] = [
    [x + band, y + band / 2, w - band * 2, 0], // üst
    [x + w - band / 2, y + band, h - band * 2, 90], // sağ
    [x + w - band, y + h - band / 2, w - band * 2, 180], // alt
    [x + band / 2, y + h - band, h - band * 2, 270], // sol
  ];
  for (const [sx, sy, length, angle] of sides) {
    doc.save();
    doc.translate(sx, sy).rotate(angle);
    drawBraid(doc, length, band * 0.25, strand, gap);
    doc.restore();
  }

  // Köşeler: halka ve içinde baklava
  for (const [cx, cy] of [
    [x + band / 2, y + band / 2],
    [x + w - band / 2, y + band / 2],
    [x + w - band / 2, y + h - band / 2],
    [x + band / 2, y + h - band / 2],
  ] as const) {
    const r = band * 0.3;
    doc.lineWidth(strand * 0.8).strokeColor("#FFFFFF").circle(cx, cy, r).stroke();
    doc
      .polygon([cx, cy - r * 0.55], [cx + r * 0.55, cy], [cx, cy + r * 0.55], [cx - r * 0.55, cy])
      .fillColor("#FFFFFF")
      .fill();
  }
  doc.restore();
}

/** x ekseni boyunca, y = 0 çevresinde iki şeritli örgü: şeritler her kesişimde sırayla üstten geçer. */
function drawBraid(doc: PDFKit.PDFDocument, length: number, amplitude: number, strand: number, gap: number) {
  const halfWave = 11;
  const crossings = Math.max(2, Math.round(length / halfWave));
  const step = length / crossings; // kesişimler arası mesafe (kenara tam sığsın diye gerilir)
  const yA = (t: number) => amplitude * Math.sin((Math.PI * t) / step);
  const piece = (from: number, to: number, sign: 1 | -1) => {
    const n = Math.max(8, Math.ceil((to - from) / 0.5)); // yarım puntoda bir nokta: eğri pürüzsüz
    doc.moveTo(from, sign * yA(from));
    for (let i = 1; i <= n; i++) {
      const t = from + ((to - from) * i) / n;
      doc.lineTo(t, sign * yA(t));
    }
  };
  /** Yeşil kenar yalnızca kesişim çevresine çizilir; beyaz parça daha uzun olduğundan uçlarda iz kalmaz. */
  const ribbon = (from: number, to: number, sign: 1 | -1, edgeFrom = from, edgeTo = to) => {
    doc.lineCap("butt").lineJoin("round");
    piece(edgeFrom, edgeTo, sign);
    doc.lineWidth(strand + gap * 2).strokeColor(COLOR.primary).stroke();
    piece(from, to, sign);
    doc.lineWidth(strand).strokeColor("#FFFFFF").stroke();
  };
  // Önce iki şerit baştan sona, sonra her kesişimde üstteki şeridin kısa parçası yeniden çizilir
  ribbon(0, length, 1);
  ribbon(0, length, -1);
  // Kenarın iki ucundaki kesişimler köşe süsüne değdiği için atlanır
  for (let k = 1; k < crossings; k++) {
    const c = k * step;
    const clamp = (v: number) => Math.min(length, Math.max(0, v));
    ribbon(clamp(c - step / 2), clamp(c + step / 2), k % 2 === 0 ? 1 : -1, clamp(c - step * 0.3), clamp(c + step * 0.3));
  }
}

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

    // Çerçeve: dışta örgü desenli yeşil bant, içte ince çizgi
    drawBraidBorder(doc, BORDER.inset, BORDER.inset, W - BORDER.inset * 2, H - BORDER.inset * 2);
    const line = BORDER.inset + BORDER.band + 8;
    doc.lineWidth(1).strokeColor(COLOR.accent).rect(line, line, W - line * 2, H - line * 2).stroke();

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
