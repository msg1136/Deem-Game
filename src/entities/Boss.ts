import Phaser from "phaser";
import type { AttackClass, BossData } from "../data/types";
import { BossScheduler } from "../logic/bossScheduler";
import { newAttackInstanceId } from "./attacks";
import { arabicText } from "../ui/text";

export type BossState = "dormant" | "intro" | "idle" | "telegraph" | "active" | "recovery" | "defeated";

export interface BossHost {
  gameTime: number;
  player: Phaser.Physics.Arcade.Sprite;
  groundY: number;
  arena: { left: number; right: number };
  minimumStrongInterval: number;
  spawnProjectile(texture: string, x: number, y: number, vx: number, vy: number, attackInstanceId: string, damage: number, destroyOnHit: boolean, lifetime: number): Phaser.Physics.Arcade.Image;
  spawnHazard(texture: string, x: number, y: number, attackInstanceId: string, damage: number, lifetime: number): Phaser.Physics.Arcade.Image;
  onBossDefeated(): void;
}

const IDLE_GAP = 1.0;
const INTRO_SECONDS = 2.5;
const MAX_WAVE_TRAVEL = 760; // px; data speeds are slow, so waves sink instead of crossing the whole arena.

/**
 * Boss with intro, teaching opening, then the attack cycle from data. Light only hurts
 * during rest (recovery and idle) windows, with its own hurt cooldown.
 */
export class Boss {
  sprite: Phaser.GameObjects.Image;
  state: BossState = "dormant";
  health: number;
  current: (BossData["attacks"][number]) | null = null;
  private stateUntil = 0;
  private hurtUntil = -Infinity;
  private scheduler: BossScheduler;
  private target = { x: 0, y: 0 };
  private markers: Phaser.GameObjects.Image[] = [];
  private pillarXs: number[] = [];
  private instanceId = "";
  private warn: Phaser.GameObjects.Text;
  private restGlow: Phaser.GameObjects.Ellipse;
  private homeX: number;

  constructor(private scene: Phaser.Scene, private host: BossHost, public data: BossData, x: number) {
    this.homeX = x;
    this.health = data.health;
    this.restGlow = scene.add.ellipse(x, host.groundY - 100, 220, 240, 0xfff2a8, 0.25).setVisible(false);
    this.sprite = scene.add.image(x, host.groundY - 100, "ph_boss");
    this.warn = arabicText(scene, x, host.groundY - 240, "!", 56, "#ff7a3d").setOrigin(0.5).setVisible(false);
    this.scheduler = new BossScheduler({
      openingOrder: data.opening_order,
      attackOrder: data.attack_order,
      strongRequiresAllOthersShown: data.strong_requires_all_other_attacks_shown,
      strongConsecutiveAllowed: data.strong_consecutive_allowed,
      minimumStrongInterval: host.minimumStrongInterval,
    });
  }

  get resting() {
    return this.state === "recovery" || this.state === "idle";
  }

  get fighting() {
    return this.state !== "dormant" && this.state !== "defeated";
  }

  startIntro() {
    if (this.state !== "dormant") return;
    this.state = "intro";
    this.stateUntil = this.host.gameTime + INTRO_SECONDS;
  }

  skipIntro() {
    if (this.state === "intro" && this.data.arena.intro_skip_allowed) this.stateUntil = this.host.gameTime;
  }

  /** Back to the start of the fight (used when Deem is knocked out in the arena). */
  reset() {
    this.clearMarkers();
    this.state = "dormant";
    this.health = this.data.health;
    this.current = null;
    this.hurtUntil = -Infinity;
    this.scheduler.reset();
    this.warn.setVisible(false);
    this.restGlow.setVisible(false);
    this.sprite.clearTint().setAlpha(1).setPosition(this.homeX, this.host.groundY - 100);
  }

  update() {
    const t = this.host.gameTime;
    this.restGlow.setVisible(this.fighting && this.resting);
    if (this.state === "telegraph") {
      this.sprite.setTintMode(Phaser.TintModes.MULTIPLY).setTint(Math.floor(t * 8) % 2 ? 0xffb07a : 0xffffff);
      this.sprite.setX(this.homeX + Math.sin(t * 50) * 3);
    } else if (t >= this.hurtUntil + 0.1 && this.state !== "defeated") {
      this.sprite.clearTint();
      this.sprite.setX(this.homeX);
    }

    if (this.state === "dormant" || this.state === "defeated") return;
    if (t < this.stateUntil) return;

    switch (this.state) {
      case "intro":
      case "recovery":
        this.state = "idle";
        this.stateUntil = t + IDLE_GAP;
        this.current = null;
        break;
      case "idle": {
        const cls: AttackClass = this.scheduler.next(t);
        this.current = this.data.attacks.find((a) => a.class === cls)!;
        this.instanceId = newAttackInstanceId(this.current.id);
        // Target is locked when the telegraph starts (data: lock_target_at_telegraph_start).
        this.target = { x: this.host.player.x, y: this.host.player.y };
        this.state = "telegraph";
        this.stateUntil = t + this.current.telegraph_seconds;
        this.warn.setVisible(true);
        this.beginTelegraph();
        break;
      }
      case "telegraph":
        this.warn.setVisible(false);
        this.clearMarkers();
        this.state = "active";
        this.stateUntil = t + this.current!.active_seconds;
        this.execute();
        break;
      case "active":
        this.state = "recovery";
        this.stateUntil = t + this.current!.recovery_seconds;
        break;
    }
  }

  private beginTelegraph() {
    const a = this.current!;
    const g = this.host.groundY;
    if (a.pattern === "pillars") {
      const { left, right } = this.host.arena;
      const lo = left + 70, hi = right - 70;
      const spacing = 420; // leaves >= 300px safe lanes, above the 200px minimum in data
      let xs = [this.target.x - spacing, this.target.x, this.target.x + spacing];
      // Shift the whole group to stay inside the arena while keeping spacing.
      if (xs[0] < lo) xs = xs.map((x) => x + (lo - xs[0]));
      if (xs[2] > hi) xs = xs.map((x) => x - (xs[2] - hi));
      this.pillarXs = xs;
      for (const x of xs) {
        const m = this.scene.add.image(x, g - 10, "ph_marker");
        this.scene.tweens.add({ targets: m, alpha: 0.35, yoyo: true, repeat: -1, duration: 220 });
        this.markers.push(m);
      }
    } else if (a.pattern === "ground_wave" || a.pattern === "ground_ring") {
      const m = this.scene.add.image(this.homeX - 110, g - 10, "ph_marker");
      this.scene.tweens.add({ targets: m, alpha: 0.35, yoyo: true, repeat: -1, duration: 200 });
      this.markers.push(m);
    }
  }

  private execute() {
    const a = this.current!;
    const g = this.host.groundY;
    const speed = a.projectile_speed ?? 170;
    const mouth = { x: this.homeX - 70, y: g - 120 };
    const travelLife = MAX_WAVE_TRAVEL / speed;
    switch (a.pattern) {
      case "single": {
        const dx = this.target.x - mouth.x, dy = this.target.y - 30 - mouth.y;
        const len = Math.hypot(dx, dy) || 1;
        this.host.spawnProjectile("ph_leaf", mouth.x, mouth.y, (dx / len) * speed, (dy / len) * speed, this.instanceId, a.damage, true, 8);
        break;
      }
      case "ground_wave": {
        const dir = this.target.x < this.homeX ? -1 : 1;
        this.host.spawnProjectile("ph_root_wave", this.homeX + dir * 110, g - 23, dir * speed, 0, this.instanceId, a.damage, false, travelLife);
        break;
      }
      case "ground_ring": {
        // Three rolling leaves, one attack instance: at most one hit on Deem.
        const dir = this.target.x < this.homeX ? -1 : 1;
        for (let i = 0; i < 3; i++) {
          const p = this.host.spawnProjectile("ph_leaf", this.homeX + dir * (110 + i * 90), g - 12, dir * speed, 0, this.instanceId, a.damage, false, travelLife);
          p.setScale(1.4);
        }
        break;
      }
      case "pillars": {
        for (const x of this.pillarXs) {
          const h = this.host.spawnHazard("ph_pillar", x, g + 150, this.instanceId, a.damage, a.active_seconds);
          this.scene.tweens.add({ targets: h, y: g - 150, duration: 220, ease: "Back.Out", onUpdate: () => (h.body as Phaser.Physics.Arcade.Body | null)?.updateFromGameObject() });
        }
        break;
      }
    }
  }

  private clearMarkers() {
    for (const m of this.markers) m.destroy();
    this.markers = [];
  }

  /** Light hit. Returns "hurt", "blocked" (not resting) or "ignored" (hurt cooldown). */
  takeLight(amount: number): "hurt" | "blocked" | "ignored" | "defeated" {
    const t = this.host.gameTime;
    if (!this.fighting || this.state === "intro") return "ignored";
    if (!this.resting) return "blocked";
    if (t < this.hurtUntil) return "ignored";
    this.hurtUntil = t + this.data.hurt_invulnerability_seconds;
    this.health = Math.max(0, this.health - amount);
    this.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(100, () => this.sprite.active && this.state !== "defeated" && this.sprite.clearTint());
    if (this.health <= 0) {
      this.state = "defeated";
      this.clearMarkers();
      this.warn.setVisible(false);
      this.restGlow.setVisible(false);
      // Light clears the dust: the guardian returns to its true self.
      this.scene.tweens.add({ targets: this.sprite, alpha: 0.85, duration: 800 });
      this.sprite.clearTint().setTint(0xc8ffb0);
      this.host.onBossDefeated();
      return "defeated";
    }
    return "hurt";
  }
}
