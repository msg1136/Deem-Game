import Phaser from "phaser";

export const FONT = '"Noto Kufi Arabic", "Segoe UI", Tahoma, Arial, sans-serif';

/** Arabic text with RTL rendering. */
export function arabicText(scene: Phaser.Scene, x: number, y: number, text: string, size = 28, color = "#ffffff", extra: Phaser.Types.GameObjects.Text.TextStyle = {}) {
  const t = scene.add.text(x, y, text, {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color,
    rtl: true,
    align: "right",
    stroke: "#1b2a1f",
    strokeThickness: Math.max(2, Math.round(size / 8)),
    padding: { top: 6, bottom: 6, left: 4, right: 4 },
    ...extra,
  });
  return t;
}

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
export function arabicNumber(n: number): string {
  return String(Math.round(n)).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)]);
}
