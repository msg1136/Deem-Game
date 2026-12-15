import Phaser from "phaser";
import { createPlaceholderTextures } from "../ui/placeholderArt";
import { arabicText } from "../ui/text";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("Boot");
  }

  preload() {
    const { width, height } = this.scale;
    const label = arabicText(this, width / 2, height / 2, "جارٍ التحميل…", 32).setOrigin(0.5);
    this.load.on("progress", (v: number) => label.setText(`جارٍ التحميل… ${Math.round(v * 100)}٪`));
    this.load.image("menu_bg", "assets/menu/main-menu-landscape.png");
  }

  create() {
    createPlaceholderTextures(this);
    this.scene.start("Menu");
  }
}
