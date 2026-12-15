import Phaser from "phaser";
import type { InputState, TouchButton } from "../input/InputState";
import { arabicText } from "./text";

interface ButtonSpec { id: TouchButton; x: number; y: number; r: number; label: string; color: number }

/**
 * On-screen controls: movement bottom-left, jump and light bottom-right, hand button
 * near light when an interaction is available. Sizes follow docs/04 (>= 56px, jump 72px).
 * Drawn on the HUD scene so they stay fixed to the screen.
 */
export class TouchControls {
  private containers = new Map<TouchButton, Phaser.GameObjects.Container>();
  visible: boolean;

  constructor(private scene: Phaser.Scene, private input: InputState) {
    this.visible = scene.sys.game.device.input.touch;
    scene.input.addPointer(3);
    const H = scene.scale.height;
    const W = scene.scale.width;
    const specs: ButtonSpec[] = [
      { id: "left", x: 90, y: H - 90, r: 56, label: "◀", color: 0x2f6b4f },
      { id: "right", x: 230, y: H - 90, r: 56, label: "▶", color: 0x2f6b4f },
      { id: "light", x: W - 230, y: H - 80, r: 56, label: "✦", color: 0xc98a1b },
      { id: "jump", x: W - 95, y: H - 120, r: 72, label: "⤒", color: 0x2d6fa3 },
      { id: "interact", x: W - 230, y: H - 210, r: 48, label: "✋", color: 0x7d4fa0 },
      { id: "pause", x: W - 60, y: 52, r: 34, label: "II", color: 0x334433 },
    ];
    for (const s of specs) this.makeButton(s);
    scene.input.on("pointerup", (p: Phaser.Input.Pointer) => input.releasePointer(p.id));
    scene.input.on("gameout", () => input.releaseAll());
    this.setInteractVisible(false);
    this.setVisible(this.visible);
  }

  private makeButton(s: ButtonSpec) {
    const c = this.scene.add.container(s.x, s.y).setDepth(1000).setScrollFactor(0);
    const g = this.scene.add.graphics();
    g.fillStyle(s.color, 0.55).fillCircle(0, 0, s.r);
    g.lineStyle(4, 0xffffff, 0.8).strokeCircle(0, 0, s.r);
    const label = arabicText(this.scene, 0, 0, s.label, Math.round(s.r * 0.7)).setOrigin(0.5);
    c.add([g, label]);
    const zone = this.scene.add.zone(0, 0, s.r * 2 + 12, s.r * 2 + 12).setInteractive();
    c.add(zone);
    zone.on("pointerdown", (p: Phaser.Input.Pointer) => { this.input.touchDown(s.id, p.id); g.setAlpha(1); });
    const release = (p: Phaser.Input.Pointer) => { this.input.touchUp(s.id, p.id); g.setAlpha(0.8); };
    zone.on("pointerup", release);
    zone.on("pointerout", release);
    // Sliding a finger from one movement button onto the other switches direction.
    zone.on("pointerover", (p: Phaser.Input.Pointer) => { if (p.isDown && (s.id === "left" || s.id === "right")) this.input.touchDown(s.id, p.id); });
    this.containers.set(s.id, c);
  }

  setVisible(v: boolean) {
    this.visible = v;
    for (const [id, c] of this.containers) c.setVisible(id === "pause" ? true : v && (id !== "interact" || c.getData("on")));
  }

  setInteractVisible(on: boolean) {
    const c = this.containers.get("interact");
    if (!c) return;
    c.setData("on", on);
    c.setVisible(this.visible && on);
  }
}
