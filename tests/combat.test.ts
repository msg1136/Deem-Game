import { describe, expect, it } from "vitest";
import { lightCooldown, lightDamage, maxHealthFromCharms, resolveDamage, stageAbilityStats, totalJumps } from "../src/logic/combat";
import { PlayerVitals } from "../src/logic/playerVitals";

describe("resolveDamage (docs/08 combat checks)", () => {
  it("a strong hit (25) from 100 leaves 75", () => {
    expect(resolveDamage({ health: 100, maxHealth: 100, baseDamage: 25 }).health).toBe(75);
  });
  it("a strong hit with the acorn (x0.6, ceil) leaves 85", () => {
    expect(resolveDamage({ health: 100, maxHealth: 100, baseDamage: 25, reduction: 0.6 }).health).toBe(85);
  });
  it("shield cancels the hit and is consumed", () => {
    const r = resolveDamage({ health: 100, maxHealth: 100, baseDamage: 25, shield: true });
    expect(r).toMatchObject({ health: 100, damage: 0, shieldConsumed: true });
  });
  it("never goes below zero", () => {
    expect(resolveDamage({ health: 3, maxHealth: 100, baseDamage: 25 }).health).toBe(0);
  });
  it("rejects bad input", () => {
    expect(() => resolveDamage({ health: NaN, maxHealth: 100, baseDamage: 5 })).toThrow();
    expect(() => resolveDamage({ health: 10, maxHealth: 100, baseDamage: 5, reduction: 2 })).toThrow();
  });
});

describe("light, abilities and caps", () => {
  it("lantern gives at least 15, power flower caps at 16, never additive", () => {
    expect(lightDamage({})).toBe(10);
    expect(lightDamage({ temporaryMinimum: 15 })).toBe(15);
    expect(lightDamage({ permanentDamage: 16, temporaryMinimum: 15 })).toBe(16);
    expect(lightDamage({ permanentDamage: 30 })).toBe(16);
  });
  it("cooldown uses the smallest active value", () => {
    expect(lightCooldown([0.85, 0.5])).toBe(0.5);
    expect(lightCooldown([0.55, 0.5, 0.5])).toBe(0.5);
  });
  it("double jump from stage one; nilo wings give 3; total capped at 4", () => {
    expect(stageAbilityStats([]).jumps).toBe(2);
    expect(stageAbilityStats(["s07_reward"]).jumps).toBe(3);
    expect(totalJumps(3, true)).toBe(4);
    expect(totalJumps(4, true)).toBe(4);
  });
  it("max health 100 + 5 per charm up to 120", () => {
    expect(maxHealthFromCharms(0)).toBe(100);
    expect(maxHealthFromCharms(4)).toBe(120);
    expect(maxHealthFromCharms(9)).toBe(120);
  });
});

describe("PlayerVitals", () => {
  it("a multi-projectile attack instance hits only once", () => {
    const v = new PlayerVitals(100, 2);
    v.applyHit("atk-1", 15, 0);
    v.applyHit("atk-1", 15, 3); // same instance, after invulnerability
    v.applyHit("atk-1", 15, 6);
    expect(v.health).toBe(85);
  });
  it("hits during invulnerability do nothing and do not extend it", () => {
    const v = new PlayerVitals(100, 2);
    v.applyHit("a", 10, 0);
    v.applyHit("b", 10, 1.5);
    expect(v.health).toBe(90);
    expect(v.invulnerableUntil).toBe(2);
    v.applyHit("c", 10, 2.01);
    expect(v.health).toBe(80);
  });
  it("shield absorbs one hit then is gone", () => {
    const v = new PlayerVitals(100, 2);
    v.grantShield(0, 20);
    expect(v.applyHit("a", 25, 1).shieldConsumed).toBe(true);
    expect(v.health).toBe(100);
    v.applyHit("b", 25, 2);
    expect(v.health).toBe(75);
  });
  it("shield expires after its duration", () => {
    const v = new PlayerVitals(100, 2);
    v.grantShield(0, 20);
    v.applyHit("a", 10, 21);
    expect(v.health).toBe(90);
  });
  it("acorn reduction applies while active", () => {
    const v = new PlayerVitals(100, 2);
    v.grantDamageReduction(0, 0.6, 20);
    v.applyHit("a", 25, 1);
    expect(v.health).toBe(85);
  });
  it("fall damage is 5 and heals clamp to max", () => {
    const v = new PlayerVitals(100, 2);
    v.applyFall(5);
    expect(v.health).toBe(95);
    v.heal(20);
    expect(v.health).toBe(100);
  });
  it("reports knock out at zero", () => {
    const v = new PlayerVitals(100, 2);
    v.health = 10;
    expect(v.applyHit("a", 25, 0).knockedOut).toBe(true);
    expect(v.health).toBe(0);
  });
});
