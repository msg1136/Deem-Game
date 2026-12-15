import type { AttackClass } from "../data/types";

export interface SchedulerRules {
  openingOrder: AttackClass[];
  attackOrder: AttackClass[];
  strongRequiresAllOthersShown: boolean;
  strongConsecutiveAllowed: boolean;
  minimumStrongInterval: number;
}

/**
 * Chooses the boss's next attack class: opening order first (teaching the attacks),
 * then the repeating cycle. The strong attack is never consecutive, never before the
 * other three were shown, and never sooner than the minimum interval after the last one.
 * When the cycle asks for a blocked strong attack, "simple" is used instead.
 */
export class BossScheduler {
  private index = 0;
  private inOpening = true;
  private shown = new Set<AttackClass>();
  private lastClass: AttackClass | null = null;
  private lastStrongAt = -Infinity;

  constructor(private rules: SchedulerRules) {}

  reset() {
    this.index = 0;
    this.inOpening = true;
    this.shown.clear();
    this.lastClass = null;
    this.lastStrongAt = -Infinity;
  }

  canUseStrong(now: number): boolean {
    const r = this.rules;
    if (!r.strongConsecutiveAllowed && this.lastClass === "strong") return false;
    if (r.strongRequiresAllOthersShown && !(["simple", "medium_a", "medium_b"] as AttackClass[]).every((c) => this.shown.has(c))) return false;
    if (now - this.lastStrongAt < r.minimumStrongInterval) return false;
    return true;
  }

  next(now: number): AttackClass {
    const list = this.inOpening ? this.rules.openingOrder : this.rules.attackOrder;
    let choice = list[this.index];
    this.index++;
    if (this.index >= list.length) {
      this.index = 0;
      this.inOpening = false;
    }
    if (choice === "strong" && !this.canUseStrong(now)) choice = "simple";
    if (choice === "strong") this.lastStrongAt = now;
    this.shown.add(choice);
    this.lastClass = choice;
    return choice;
  }
}
