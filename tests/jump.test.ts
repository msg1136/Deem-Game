import { describe, expect, it } from "vitest";
import { JumpController } from "../src/logic/jumpController";

const dt = 1 / 60;
const make = () => new JumpController({ coyoteSeconds: 0.12, bufferSeconds: 0.15, groundIgnoreSeconds: 0.08 });

function run(c: JumpController, frames: number, grounded: boolean, maxJumps = 2) {
  let jumps = 0;
  for (let i = 0; i < frames; i++) if (c.update(dt, grounded, false, maxJumps).jump) jumps++;
  return jumps;
}

describe("JumpController", () => {
  it("jumps from the ground", () => {
    const c = make();
    c.update(dt, true, false, 2);
    expect(c.update(dt, true, true, 2)).toEqual({ jump: true, jumpNumber: 1 });
  });

  it("double jump is available from the start, third press does nothing", () => {
    const c = make();
    c.update(dt, true, false, 2);
    expect(c.update(dt, true, true, 2).jump).toBe(true);
    run(c, 10, false);
    expect(c.update(dt, false, true, 2)).toEqual({ jump: true, jumpNumber: 2 });
    run(c, 10, false);
    expect(c.update(dt, false, true, 2).jump).toBe(false);
  });

  it("take-off frame still touching ground does not refill jumps", () => {
    const c = make();
    c.update(dt, true, false, 2);
    c.update(dt, true, true, 2);
    c.update(dt, true, false, 2); // body still reports grounded for a frame
    c.update(dt, false, true, 2); // second jump
    expect(c.jumpsUsed).toBe(2);
    expect(c.update(dt, false, true, 2).jump).toBe(false);
  });

  it("coyote time allows a ground jump shortly after leaving a ledge", () => {
    const c = make();
    c.update(dt, true, false, 2);
    run(c, 5, false); // ~0.083s < 0.12
    expect(c.update(dt, false, true, 2)).toEqual({ jump: true, jumpNumber: 1 });
  });

  it("after coyote expires the first air press is the second jump", () => {
    const c = make();
    c.update(dt, true, false, 2);
    run(c, 12, false); // 0.2s
    expect(c.update(dt, false, true, 2)).toEqual({ jump: true, jumpNumber: 2 });
    expect(c.update(dt, false, true, 2).jump).toBe(false);
  });

  it("a press just before landing is buffered into a jump on landing", () => {
    const c = make();
    c.update(dt, true, false, 2);
    c.update(dt, true, true, 2);
    run(c, 10, false);
    c.update(dt, false, true, 2); // use second jump
    run(c, 20, false);
    expect(c.update(dt, false, true, 2).jump).toBe(false); // no jumps left: buffered
    run(c, 3, false); // 0.05s later lands
    expect(c.update(dt, true, false, 2)).toEqual({ jump: true, jumpNumber: 1 });
  });

  it("a buffer older than the window is dropped", () => {
    const c = make();
    c.update(dt, true, false, 2);
    c.update(dt, true, true, 2);
    run(c, 10, false);
    c.update(dt, false, true, 2);
    c.update(dt, false, true, 2); // buffered with no jumps left
    run(c, 15, false); // 0.25s
    expect(c.update(dt, true, false, 2).jump).toBe(false);
  });

  it("flower wings raise the limit for this airtime", () => {
    const c = make();
    c.update(dt, true, false, 3);
    c.update(dt, true, true, 3);
    run(c, 10, false, 3);
    expect(c.update(dt, false, true, 3).jumpNumber).toBe(2);
    run(c, 10, false, 3);
    expect(c.update(dt, false, true, 3).jumpNumber).toBe(3);
  });
});

describe("JumpController.launch", () => {
  it("a bounce leaves one air jump and ignores the ground for the launch frame", () => {
    const c = make();
    c.update(dt, true, false, 2);
    c.launch(1);
    c.update(dt, true, false, 2); // still touching the mushroom this frame
    expect(c.jumpsUsed).toBe(1);
    expect(c.update(dt, false, true, 2)).toEqual({ jump: true, jumpNumber: 2 });
  });
});
