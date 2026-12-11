import { palettes, setThemePreference, THEME_PREFERENCES } from "@/theme";

/** WCAG kontrast oranı */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, b2] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b2;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

describe("tema", () => {
  afterEach(() => setThemePreference("system"));

  it("açık ve koyu paletlerde aynı renk adları var", () => {
    expect(Object.keys(palettes.dark).sort()).toEqual(Object.keys(palettes.light).sort());
    expect(THEME_PREFERENCES).toEqual(["system", "light", "dark"]);
  });

  it.each(["light", "dark"] as const)("%s temada yazılar okunur kontrasttadır", (scheme) => {
    const c = palettes[scheme];
    for (const bg of [c.background, c.surface]) {
      expect(contrast(c.text, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.textMuted, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.tint, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.danger, bg)).toBeGreaterThanOrEqual(4.5);
    }
    // Dolgu renkleri üzerinde beyaz yazı
    for (const fill of [c.primary, c.header, c.dangerFill]) expect(contrast(c.white, fill)).toBeGreaterThanOrEqual(4.5);
    // Rozet ve uyarı kutuları
    expect(contrast(c.success, c.successBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.warning, c.warningBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.danger, c.dangerBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.tint, c.infoBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.textMuted, c.mutedBg)).toBeGreaterThanOrEqual(4.5);
  });
});
