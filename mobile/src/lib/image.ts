import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

const MAX_COVER_WIDTH = 1280;

/**
 * Galeriden seçilen kapak görselini yüklemeye hazırlar: en fazla 1280 px genişliğe küçültür ve
 * JPEG'e çevirir. Telefon fotoğrafları çok büyük olabildiği (ve iPhone'da HEIC biçiminde
 * gelebildiği) için yükleme hem hızlanır hem de sunucunun kabul ettiği biçime girer.
 */
export async function prepareCoverImage(uri: string, width?: number): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  if (!width || width > MAX_COVER_WIDTH) context.resize({ width: MAX_COVER_WIDTH });
  const image = await context.renderAsync();
  const result = await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  return result.uri;
}
