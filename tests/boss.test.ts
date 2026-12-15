import { describe, expect, it } from "vitest";
import { BossScheduler } from "../src/logic/bossScheduler";
import { BOSSES } from "../src/data/gameData";

function schedulerFor(id: string) {
  const b = BOSSES.find((x) => x.id === id)!;
  return new BossScheduler({
    openingOrder: b.opening_order,
    attackOrder: b.attack_order,
    strongRequiresAllOthersShown: b.strong_requires_all_other_attacks_shown,
    strongConsecutiveAllowed: b.strong_consecutive_allowed,
    minimumStrongInterval: 12,
  });
}

describe("BossScheduler", () => {
  it("opens with the teaching order", () => {
    const s = schedulerFor("s01_boss");
    expect([s.next(0), s.next(3), s.next(6)]).toEqual(["simple", "simple", "medium_a"]);
  });

  it("never uses strong before all others were shown, never twice in a row, never within 12s", () => {
    for (const b of BOSSES) {
      const s = schedulerFor(b.id);
      const shown = new Set<string>();
      let last: string | null = null;
      let lastStrong = -Infinity;
      let t = 0;
      for (let i = 0; i < 200; i++) {
        const c = s.next(t);
        if (c === "strong") {
          expect(shown.has("simple") && shown.has("medium_a") && shown.has("medium_b")).toBe(true);
          expect(last).not.toBe("strong");
          expect(t - lastStrong).toBeGreaterThanOrEqual(12);
          lastStrong = t;
        }
        shown.add(c);
        last = c;
        t += 2.5 + (i % 3); // varied attack spacing
      }
      expect(lastStrong).toBeGreaterThan(-Infinity); // strong does appear eventually
    }
  });

  it("downgrades a too-early strong to simple", () => {
    const s = new BossScheduler({ openingOrder: ["simple", "medium_a", "medium_b"], attackOrder: ["strong"], strongRequiresAllOthersShown: true, strongConsecutiveAllowed: false, minimumStrongInterval: 12 });
    s.next(0); s.next(1); s.next(2);
    expect(s.next(3)).toBe("strong");
    expect(s.next(4)).toBe("simple"); // consecutive blocked
    expect(s.next(10)).toBe("simple"); // within 12s blocked
    expect(s.next(15.1)).toBe("strong");
  });

  it("reset restarts the opening", () => {
    const s = schedulerFor("s01_boss");
    for (let i = 0; i < 7; i++) s.next(i * 3);
    s.reset();
    expect(s.next(100)).toBe("simple");
  });
});
