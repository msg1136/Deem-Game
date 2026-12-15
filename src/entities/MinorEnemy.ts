import Phaser from "phaser";
import type { MinorEnemyData } from "../data/types";
import { newAttackInstanceId } from "./attacks";
import { arabicText } from "../ui/text";

export type MinorState = "patrol" | "telegraph" | "active" | "recovery" | "defeated";

export interface MinorEnemyHost {
  gameTime: number;
  player: Phaser.Physics.Arcade.Sprite;
  spawnProjectile(texture: string, x: number, y: number, vx: number, vy: number, attackInstanceId: string, damage: number, destroyOnHit: boolean, lifetime: number): void;
  countAttackingMinors(): number;
  maxSimultaneousMinorAttackers: number;
}

/**
 * Minor enemy: patrol -> telegraph -> one attack -> recovery -> patrol (docs/02).
 * Touching its body never hurts. Only the attack's projectile does.
 */
export class MinorEnemy {
  sprite: Phaser.Physics.Arcade.Sprite;
  state: MinorState = "patrol";
  health: number;
  private stateUntil = 0;
  private dir = -1;
  private warn: Phaser.GameObjects.Text;
  private lightHits = new Set<string>();

  constructor(private scene: Phaser.Scene, private host: MinorEnemyHost, public instanceId: string, public data: MinorEnemyData, private homeX: number, groundY: number) {
    this.health = data.health;
    this.sprite = scene.physics.add.sprite(homeX, groundY - 26, "ph_acorn_soldier");
    (this.sprite.body as Phaser.Physics.Arcade.Body).setAllowGravity(false).setImmovable(true);
    this.warn = arabicText(scene, homeX, groundY - 90, "!", 40, "#ffcf3d").setOrigin(0.5).setVisible(false);
  }

  get alive() {
    return this.state !== "defeated";
  }

  get isAttacking() {
    return this.state === "telegraph" || this.state === "active";
  }

  update() {
    if (!this.alive) return;
    const t = this.host.gameTime;
    const s = this.sprite;
    const p = this.host.player;
    const atk = this.data.attack;
    this.warn.setPosition(s.x, s.y - 60);

    switch (this.state) {
      case "patrol": {
        const half = this.data.patrol_width / 2;
        if (s.x < this.homeX - half) this.dir = 1;
        if (s.x > this.homeX + half) this.dir = -1;
        s.setVelocityX(this.dir * this.data.move_speed);
        s.setFlipX(this.dir > 0);
        const dx = p.x - s.x;
        const inRange = Math.abs(dx) <= (atk.max_range ?? 360) && Math.abs(p.y - s.y) < 160;
        if (inRange && this.host.countAttackingMinors() < this.host.maxSimultaneousMinorAttackers) {
          this.state = "telegraph";
          this.stateUntil = t + atk.telegraph_seconds;
          this.dir = Math.sign(dx) || -1;
          s.setFlipX(this.dir > 0);
          s.setVelocityX(0);
          this.warn.setVisible(true);
        }
        break;
      }
      case "telegraph":
        s.setX(s.x + Math.sin(t * 60) * 0.8); // wind-up wobble
        if (t >= this.stateUntil) {
          this.warn.setVisible(false);
          this.state = "active";
          this.stateUntil = t + atk.active_seconds;
          const speed = atk.projectile_speed ?? 150;
          const life = (atk.max_range ?? 360) / speed;
          this.host.spawnProjectile("ph_leaf", s.x + this.dir * 24, s.y, this.dir * speed, 0, newAttackInstanceId(atk.id), atk.damage, atk.destroy_on_hit ?? true, life);
        }
        break;
      case "active":
        if (t >= this.stateUntil) {
          this.state = "recovery";
          this.stateUntil = t + atk.recovery_seconds;
        }
        break;
      case "recovery":
        if (t >= this.stateUntil) this.state = "patrol";
        break;
    }
  }

  /** Returns true if this hit defeated the enemy. Each light/stomp instance counts once. */
  takeDamage(instanceId: string, amount: number): boolean {
    if (!this.alive || this.lightHits.has(instanceId)) return false;
    this.lightHits.add(instanceId);
    this.health -= amount;
    this.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(90, () => this.sprite.active && this.sprite.clearTint());
    if (this.health <= 0) {
      this.defeat();
      return true;
    }
    return false;
  }

  defeat() {
    this.state = "defeated";
    this.warn.destroy();
    this.sprite.setVelocity(0, 0);
    (this.sprite.body as Phaser.Physics.Arcade.Body).enable = false;
    this.scene.tweens.add({ targets: this.sprite, alpha: 0, y: this.sprite.y - 30, duration: 400, onComplete: () => this.sprite.destroy() });
  }

  removeImmediately() {
    this.state = "defeated";
    this.warn.destroy();
    this.sprite.destroy();
  }
}
