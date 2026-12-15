import { resolveDamage } from "./combat";

export interface HitOutcome {
  applied: boolean;
  damage: number;
  shieldConsumed: boolean;
  knockedOut: boolean;
}

/**
 * Player health, shield, invulnerability and per-attack-instance hit registry.
 * Time is the scene's own game clock in seconds, so pausing freezes it.
 */
export class PlayerVitals {
  health: number;
  maxHealth: number;
  invulnerableUntil = -Infinity;
  shieldUntil = -Infinity;
  damageMultiplierUntil = -Infinity;
  damageMultiplier = 1;
  private hitInstances = new Map<string, number>();

  constructor(maxHealth = 100, public invulnerabilitySeconds = 2) {
    this.maxHealth = maxHealth;
    this.health = maxHealth;
  }

  isInvulnerable(now: number) {
    return now < this.invulnerableUntil;
  }

  hasShield(now: number) {
    return now < this.shieldUntil;
  }

  grantShield(now: number, seconds: number) {
    this.shieldUntil = now + seconds;
  }

  grantDamageReduction(now: number, multiplier: number, seconds: number) {
    this.damageMultiplier = multiplier;
    this.damageMultiplierUntil = now + seconds;
  }

  /** Apply a hit from one attack instance. Each instance can register at most once. */
  applyHit(attackInstanceId: string, baseDamage: number, now: number): HitOutcome {
    this.pruneHits(now);
    const reduction = now < this.damageMultiplierUntil ? this.damageMultiplier : 1;
    const result = resolveDamage({
      health: this.health,
      maxHealth: this.maxHealth,
      baseDamage,
      shield: this.hasShield(now),
      reduction,
      invulnerable: this.isInvulnerable(now),
      alreadyHit: this.hitInstances.has(attackInstanceId),
    });
    if (result.registerHit) this.hitInstances.set(attackInstanceId, now);
    if (result.shieldConsumed) {
      this.shieldUntil = -Infinity;
      // A blocked hit still gives a short grace so the rest of the volley cannot land immediately.
      this.invulnerableUntil = now + 0.5;
    }
    const applied = result.damage > 0;
    if (applied) {
      this.health = result.health;
      // Invulnerability starts on a real hit only; hits during it never extend it.
      this.invulnerableUntil = now + this.invulnerabilitySeconds;
    }
    return { applied, damage: result.damage, shieldConsumed: result.shieldConsumed, knockedOut: this.health <= 0 };
  }

  /** Environmental fall damage (5): applied once per rescue, ignores shield and invulnerability. */
  applyFall(damage: number): HitOutcome {
    const before = this.health;
    this.health = Math.max(0, this.health - damage);
    return { applied: before !== this.health, damage: before - this.health, shieldConsumed: false, knockedOut: this.health <= 0 };
  }

  heal(amount: number) {
    this.health = Math.min(this.maxHealth, this.health + Math.max(0, amount));
  }

  fullHeal() {
    this.health = this.maxHealth;
  }

  /** Reset temporary state (used when respawning at a lantern or retrying a boss). */
  resetTemporary() {
    this.invulnerableUntil = -Infinity;
    this.shieldUntil = -Infinity;
    this.damageMultiplierUntil = -Infinity;
    this.damageMultiplier = 1;
    this.hitInstances.clear();
  }

  private pruneHits(now: number) {
    if (this.hitInstances.size < 64) return;
    for (const [id, t] of this.hitInstances) if (now - t > 30) this.hitInstances.delete(id);
  }
}
