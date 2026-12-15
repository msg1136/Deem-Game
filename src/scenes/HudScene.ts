import Phaser from "phaser";
import type { TestRoomScene } from "./TestRoomScene";
import { TouchControls } from "../ui/TouchControls";
import { arabicNumber, arabicText } from "../ui/text";
import { settings } from "../state";

/** Screen-space HUD: health, shield, light readiness, boss bar, messages, touch controls. */
export class HudScene extends Phaser.Scene {
  private room!: TestRoomScene;
  private bars!: Phaser.GameObjects.Graphics;
  private healthText!: Phaser.GameObjects.Text;
  private shieldText!: Phaser.GameObjects.Text;
  private bossName!: Phaser.GameObjects.Text;
  private message!: Phaser.GameObjects.Text;
  private touch!: TouchControls;

  constructor() {
    super("Hud");
  }

  create() {
    this.room = this.scene.get("TestRoom") as TestRoomScene;
    this.bars = this.add.graphics();
    this.healthText = arabicText(this, 300, 40, "", 26).setOrigin(0, 0.5);
    this.shieldText = arabicText(this, 90, 92, "", 20, "#cfeaff").setOrigin(0, 0.5);
    this.bossName = arabicText(this, this.scale.width / 2, 92, "", 24, "#fff6d8").setOrigin(0.5);
    this.message = arabicText(this, this.scale.width / 2, 170, "", 30, "#ffffff", { align: "center" }).setOrigin(0.5);
    arabicText(this, 20, this.scale.height - 28, "رسومات مؤقتة", 16, "#ffe9a8").setOrigin(0, 0.5).setAlpha(0.8);
    this.touch = new TouchControls(this, this.room.inputState);
  }

  update() {
    const r = this.room;
    if (!r?.vitals) return;
    this.touch.setVisible(settings.forceTouchControls || this.sys.game.device.input.touch);

    const g = this.bars.clear();
    // Health bar with heart, top-left.
    const v = r.vitals;
    const w = 220, x = 70, y = 28;
    g.fillStyle(0xe2354a).fillCircle(42, 40, 16).fillTriangle(26, 44, 58, 44, 42, 64);
    g.fillStyle(0x000000, 0.45).fillRoundedRect(x, y, w, 24, 12);
    g.fillStyle(v.health > 30 ? 0x6fd36a : 0xf0a03a).fillRoundedRect(x, y, Math.max(12, (w * v.health) / v.maxHealth), 24, 12);
    g.lineStyle(3, 0xffffff, 0.9).strokeRoundedRect(x, y, w, 24, 12);
    this.healthText.setText(`${arabicNumber(v.health)}`);

    // Shield icon with remaining seconds.
    const shieldLeft = v.shieldUntil - r.gameTime;
    if (shieldLeft > 0) {
      g.fillStyle(0x9fd4ff).fillCircle(72, 92, 14);
      this.shieldText.setText(`درع ${arabicNumber(Math.ceil(shieldLeft))}`);
    } else this.shieldText.setText("");

    // Light readiness dot.
    const ready = r.gameTime >= r.lightReadyAt;
    g.fillStyle(ready ? 0xfff2a8 : 0x666666).fillCircle(42, 92 + (shieldLeft > 0 ? 40 : 0), 10);

    // Boss bar.
    const b = r.boss;
    if (b?.fighting || (b && b.state === "defeated" && r.inArena && !r.bossWon)) {
      const bw = 420, bx = this.scale.width / 2 - bw / 2;
      g.fillStyle(0x000000, 0.45).fillRoundedRect(bx, 40, bw, 20, 10);
      g.fillStyle(0xb48cff).fillRoundedRect(bx, 40, Math.max(10, (bw * b.health) / b.data.health), 20, 10);
      g.lineStyle(3, 0xffffff, 0.9).strokeRoundedRect(bx, 40, bw, 20, 10);
      this.bossName.setText(b.data.name_ar);
    } else this.bossName.setText("");

    const m = r.messages[r.messages.length - 1];
    this.message.setText(m ? m.text : "");
  }
}
