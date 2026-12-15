import Phaser from "phaser";

/** Abstract commands. Gameplay reads these, never raw keys or pointers. */
export interface Commands {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  lightPressed: boolean;
  interactPressed: boolean;
  pausePressed: boolean;
}

export type TouchButton = "left" | "right" | "jump" | "light" | "interact" | "pause";

/**
 * Merges keyboard and touch into one set of commands each frame.
 * Touch buttons track the pointer ids holding them, so several fingers work at once
 * and lifting or sliding a finger off a button always releases it.
 */
export class InputState {
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  private touchHeld = new Map<TouchButton, Set<number>>();
  private touchEdges = new Set<TouchButton>();
  private prevJumpHeld = false;
  commands: Commands = { left: false, right: false, jumpHeld: false, jumpPressed: false, lightPressed: false, interactPressed: false, pausePressed: false };

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (kb) {
      const K = Phaser.Input.Keyboard.KeyCodes;
      this.keys = kb.addKeys({
        left: K.LEFT, right: K.RIGHT, up: K.UP, space: K.SPACE, a: K.A, d: K.D, w: K.W,
        x: K.X, e: K.E, esc: K.ESC, p: K.P,
      }) as Record<string, Phaser.Input.Keyboard.Key>;
      kb.addCapture([K.SPACE, K.UP, K.DOWN, K.LEFT, K.RIGHT]);
    }
  }

  touchDown(button: TouchButton, pointerId: number) {
    let set = this.touchHeld.get(button);
    if (!set) this.touchHeld.set(button, (set = new Set()));
    if (!set.has(pointerId)) this.touchEdges.add(button);
    set.add(pointerId);
  }

  touchUp(button: TouchButton, pointerId: number) {
    this.touchHeld.get(button)?.delete(pointerId);
  }

  releasePointer(pointerId: number) {
    for (const set of this.touchHeld.values()) set.delete(pointerId);
  }

  releaseAll() {
    this.touchHeld.clear();
    this.touchEdges.clear();
  }

  private held(b: TouchButton) {
    return (this.touchHeld.get(b)?.size ?? 0) > 0;
  }

  /** Call once per frame before gameplay reads commands. */
  update() {
    const k = this.keys;
    const down = (name: string) => !!k[name]?.isDown;
    const just = (name: string) => (k[name] ? Phaser.Input.Keyboard.JustDown(k[name]) : false);
    const jumpHeld = down("space") || down("up") || down("w") || this.held("jump");
    const kbJump = just("space") || just("up") || just("w");
    const c = this.commands;
    c.left = down("left") || down("a") || this.held("left");
    c.right = down("right") || down("d") || this.held("right");
    c.jumpHeld = jumpHeld;
    c.jumpPressed = kbJump || this.touchEdges.has("jump") || (jumpHeld && !this.prevJumpHeld);
    c.lightPressed = just("x") || this.touchEdges.has("light");
    c.interactPressed = just("e") || this.touchEdges.has("interact");
    c.pausePressed = just("esc") || just("p") || this.touchEdges.has("pause");
    this.prevJumpHeld = jumpHeld;
    this.touchEdges.clear();
  }
}
