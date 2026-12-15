/**
 * Engine-free jump decision logic: coyote time, jump buffering and multi-jumps.
 * The engine feeds in grounded state and input edges; this returns whether to jump now.
 */
export interface JumpSettings {
  coyoteSeconds: number;
  bufferSeconds: number;
  /** Ignore "grounded" briefly after a jump so the take-off frame does not refill jumps. */
  groundIgnoreSeconds?: number;
}

export interface JumpDecision {
  jump: boolean;
  /** 1 for a ground/coyote jump, 2+ for air jumps. */
  jumpNumber: number;
}

export class JumpController {
  jumpsUsed = 0;
  private coyote = 0;
  private buffer = 0;
  private groundIgnore = 0;
  private wasGrounded = false;

  constructor(private settings: JumpSettings) {}

  reset() {
    this.jumpsUsed = 0;
    this.coyote = 0;
    this.buffer = 0;
    this.groundIgnore = 0;
    this.wasGrounded = false;
  }

  /** Launched by a bounce pad or stomp: airborne now, with `jumpsUsed` jumps spent. */
  launch(jumpsUsed = 1) {
    this.jumpsUsed = jumpsUsed;
    this.coyote = 0;
    this.buffer = 0;
    this.groundIgnore = this.settings.groundIgnoreSeconds ?? 0.08;
    this.wasGrounded = false;
  }

  update(dt: number, groundedRaw: boolean, jumpPressed: boolean, maxJumps: number): JumpDecision {
    this.groundIgnore = Math.max(0, this.groundIgnore - dt);
    const grounded = groundedRaw && this.groundIgnore <= 0;

    if (grounded) {
      this.jumpsUsed = 0;
      this.coyote = this.settings.coyoteSeconds;
    } else {
      if (this.wasGrounded && this.jumpsUsed === 0) this.coyote = this.settings.coyoteSeconds;
      this.coyote = Math.max(0, this.coyote - dt);
      // Walked off a ledge and coyote time ran out: the ground jump is spent.
      if (this.coyote <= 0 && this.jumpsUsed === 0) this.jumpsUsed = 1;
    }
    this.wasGrounded = grounded;

    if (jumpPressed) this.buffer = this.settings.bufferSeconds;
    else this.buffer = Math.max(0, this.buffer - dt);

    if (this.buffer <= 0) return { jump: false, jumpNumber: 0 };

    const canGroundJump = grounded || (this.coyote > 0 && this.jumpsUsed === 0);
    if (canGroundJump) return this.consume(1);
    // Air jumps only fire on the press itself, not from a stale buffer, so a press
    // just before landing becomes the landing jump instead of a wasted air jump.
    if (jumpPressed && this.jumpsUsed < maxJumps) return this.consume(this.jumpsUsed + 1);
    return { jump: false, jumpNumber: 0 };
  }

  private consume(jumpNumber: number): JumpDecision {
    this.jumpsUsed = jumpNumber;
    this.coyote = 0;
    this.buffer = 0;
    this.groundIgnore = this.settings.groundIgnoreSeconds ?? 0.08;
    this.wasGrounded = false;
    return { jump: true, jumpNumber };
  }
}
