/**
 * Pure combat arithmetic, ported from the handoff's implementation/combat_reference.mjs
 * and docs/01_CANONICAL_DECISIONS_AR.md. No engine dependency so it can be unit tested.
 */
export interface DamageInput {
  health: number;
  maxHealth: number;
  baseDamage: number;
  shield?: boolean;
  /** Damage multiplier, e.g. 0.6 while the protective acorn is active. */
  reduction?: number;
  invulnerable?: boolean;
  alreadyHit?: boolean;
}

export interface DamageResult {
  health: number;
  damage: number;
  shieldConsumed: boolean;
  /** True when this attack instance should be recorded as having hit (so it cannot hit again). */
  registerHit: boolean;
}

export function resolveDamage({ health, maxHealth, baseDamage, shield = false, reduction = 1, invulnerable = false, alreadyHit = false }: DamageInput): DamageResult {
  for (const n of [health, maxHealth, baseDamage, reduction]) {
    if (!Number.isFinite(n)) throw new TypeError("Combat values must be finite");
  }
  if (maxHealth <= 0 || health < 0 || baseDamage < 0 || reduction < 0 || reduction > 1) throw new RangeError("Invalid combat range");
  const previous = Math.max(0, Math.min(health, maxHealth));
  if (invulnerable || alreadyHit) return { health: previous, damage: 0, shieldConsumed: false, registerHit: false };
  if (shield) return { health: previous, damage: 0, shieldConsumed: true, registerHit: true };
  const damage = Math.ceil(baseDamage * reduction);
  return { health: Math.max(0, previous - damage), damage: Math.min(previous, damage), shieldConsumed: false, registerHit: true };
}

/** Light damage: the larger of the permanent base (10..16) and an active temporary minimum (lantern = 15). Never additive. */
export function lightDamage({ permanentDamage = 10, temporaryMinimum = 0 }: { permanentDamage?: number; temporaryMinimum?: number }): number {
  return Math.max(10, Math.min(16, permanentDamage), temporaryMinimum);
}

/** Cooldown between light shots: the smallest of the active values; repeated powerups do not stack speed. */
export function lightCooldown(values: number[]): number {
  return Math.min(...values);
}

export interface AbilityStats {
  jumps: number;
  moveSpeed: number;
  lightRange: number;
  lightCooldown: number;
  invulnerability: number;
  glide: boolean;
  pickupRadius: number;
}

export function stageAbilityStats(rewardIds: readonly string[]): AbilityStats {
  return {
    jumps: rewardIds.includes("s07_reward") ? 3 : 2,
    moveSpeed: rewardIds.includes("s05_reward") ? 295 : 265,
    lightRange: rewardIds.includes("s03_reward") ? 270 : 200,
    lightCooldown: rewardIds.includes("s04_reward") ? 0.55 : 0.85,
    invulnerability: rewardIds.includes("s06_reward") ? 3 : 2,
    glide: rewardIds.includes("s01_reward"),
    pickupRadius: rewardIds.includes("s02_reward") ? 80 : 48,
  };
}

/** Total jumps with the temporary "flower wings" powerup: +1, capped at 4 overall. */
export function totalJumps(baseJumps: number, flowerWingsActive: boolean): number {
  return Math.min(4, baseJumps + (flowerWingsActive ? 1 : 0));
}

/** Max health from unique lotus charms: 100 + 5 each, capped at 120. */
export function maxHealthFromCharms(uniqueCharmCount: number): number {
  return Math.min(120, 100 + 5 * Math.max(0, uniqueCharmCount));
}
