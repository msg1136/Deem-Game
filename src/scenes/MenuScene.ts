import Phaser from "phaser";
import { testRoomSave, settings } from "../state";
import { arabicText } from "../ui/text";

export class MenuScene extends Phaser.Scene {
  constructor() {
    super("Menu");
  }

  create() {
    const { width: W, height: H } = this.scale;
    // Cover the screen with the approved landscape background, limited crop, no stretching.
    const bg = this.add.image(W / 2, H / 2, "menu_bg");
    const s = Math.max(W / bg.width, H / bg.height);
    bg.setScale(s);

    // Menu lives in the calm right side; Deem and Warrouq stay visible on the left.
    const panelX = W - 250;
    const panel = this.add.graphics();
    panel.fillStyle(0x10261b, 0.35).fillRoundedRect(panelX - 190, 70, 380, 560, 28);

    arabicText(this, panelX, 120, "دِيم", 72, "#fff6d8").setOrigin(0.5);
    arabicText(this, panelX, 195, "وسرّ الوادي المنسي", 34, "#fff6d8").setOrigin(0.5);

    let y = 300;
    const hasSave = testRoomSave.hasSave();
    if (hasSave) {
      this.button(panelX, y, "تابعي", 0x2d6fa3, () => this.scene.start("TestRoom", { fromCheckpoint: true }));
      y += 100;
    }
    this.button(panelX, y, hasSave ? "ابدئي من جديد" : "العبي", 0x3d8a4f, () => {
      testRoomSave.clear();
      this.scene.start("TestRoom", { fromCheckpoint: false });
    });
    y += 100;
    const touchLabel = () => (settings.forceTouchControls ? "أزرار اللمس: تعمل" : "أزرار اللمس: تلقائي");
    const tb = this.button(panelX, y, touchLabel(), 0x6b5a3a, () => {
      settings.forceTouchControls = !settings.forceTouchControls;
      tb.setText(touchLabel());
    }, 24);

    arabicText(this, panelX, H - 70, "نسخة تجريبية: غرفة اختبار بأشكال مؤقتة", 18, "#ffe9a8").setOrigin(0.5);

    this.input.keyboard?.once("keydown-ENTER", () => this.scene.start("TestRoom", { fromCheckpoint: hasSave }));
  }

  private button(x: number, y: number, label: string, color: number, onClick: () => void, size = 34) {
    const w = 300, h = 76;
    const g = this.add.graphics();
    const draw = (alpha: number) => {
      g.clear();
      g.fillStyle(color, alpha).fillRoundedRect(x - w / 2, y - h / 2, w, h, 22);
      g.lineStyle(4, 0xfff3c4, 0.9).strokeRoundedRect(x - w / 2, y - h / 2, w, h, 22);
    };
    draw(0.92);
    const t = arabicText(this, x, y, label, size).setOrigin(0.5);
    const zone = this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
    zone.on("pointerover", () => draw(1));
    zone.on("pointerout", () => draw(0.92));
    zone.on("pointerup", onClick);
    return t;
  }
}
