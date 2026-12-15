import Phaser from "phaser";
import { arabicText } from "../ui/text";

export class PauseScene extends Phaser.Scene {
  constructor() {
    super("Pause");
  }

  create() {
    const { width: W, height: H } = this.scale;
    this.add.rectangle(0, 0, W, H, 0x0b1a12, 0.6).setOrigin(0).setInteractive();
    arabicText(this, W / 2, H / 2 - 170, "استراحة", 48).setOrigin(0.5);
    this.button(W / 2, H / 2 - 60, "متابعة", 0x3d8a4f, () => this.resume());
    this.button(W / 2, H / 2 + 40, "العودة إلى الفانوس", 0x2d6fa3, () => {
      this.scene.stop();
      this.scene.stop("Hud");
      this.scene.stop("TestRoom");
      this.scene.start("TestRoom", { fromCheckpoint: true });
    });
    this.button(W / 2, H / 2 + 140, "القائمة", 0x6b5a3a, () => {
      this.scene.stop("Hud");
      this.scene.stop("TestRoom");
      this.scene.start("Menu");
    });
    this.input.keyboard?.once("keydown-ESC", () => this.resume());
    this.input.keyboard?.once("keydown-P", () => this.resume());
  }

  private resume() {
    this.scene.stop();
    this.scene.resume("TestRoom");
  }

  private button(x: number, y: number, label: string, color: number, onClick: () => void) {
    const w = 340, h = 76;
    const g = this.add.graphics();
    g.fillStyle(color, 0.95).fillRoundedRect(x - w / 2, y - h / 2, w, h, 22);
    g.lineStyle(4, 0xfff3c4, 0.9).strokeRoundedRect(x - w / 2, y - h / 2, w, h, 22);
    arabicText(this, x, y, label, 32).setOrigin(0.5);
    this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }).on("pointerup", onClick);
  }
}
