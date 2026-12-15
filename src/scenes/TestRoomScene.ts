import Phaser from "phaser";
import { GAME_CONFIG, boss as bossData, minorEnemy, powerup, reward } from "../data/gameData";
import { lightDamage, stageAbilityStats } from "../logic/combat";
import { JumpController } from "../logic/jumpController";
import { PlayerVitals } from "../logic/playerVitals";
import { createDefaultSave, type SaveData } from "../logic/save";
import { InputState } from "../input/InputState";
import { MinorEnemy } from "../entities/MinorEnemy";
import { Boss } from "../entities/Boss";
import { newAttackInstanceId, type ProjectileInfo } from "../entities/attacks";
import { testRoomSave, TEST_ROOM_SEGMENT } from "../state";
import { arabicText } from "../ui/text";

const P = GAME_CONFIG.player;
const GROUND_Y = 600;
const WORLD_W = 4700;
const KILL_Y = 860;
const ARENA = { left: 3000, right: 4600 };
const BOUNCE_VELOCITY = 1050;
const STOMP_BOUNCE = 520;

interface Lantern { id: string; x: number; sprite: Phaser.GameObjects.Image; lit: boolean; healedThisAttempt: boolean }
interface Pickup { id: string; kind: "heal" | "shield"; sprite: Phaser.Physics.Arcade.Image; arena: boolean; x: number; y: number }

/**
 * Jump and combat test room (docs/09 step 2). Built from placeholder shapes.
 * Proves: movement, double jump, coyote and buffer, one-way and moving platforms,
 * bounce mushroom, fall rescue, a minor enemy, the stage-one boss with four attacks,
 * health, shield, lantern checkpoints, saving and knock-out return.
 */
export class TestRoomScene extends Phaser.Scene {
  gameTime = 0;
  player!: Phaser.Physics.Arcade.Sprite;
  vitals!: PlayerVitals;
  inputState!: InputState;
  enemies: MinorEnemy[] = [];
  boss!: Boss;
  groundY = GROUND_Y;
  arena = ARENA;
  minimumStrongInterval = GAME_CONFIG.combat.minimum_strong_interval_seconds;
  maxSimultaneousMinorAttackers = GAME_CONFIG.combat.max_simultaneous_minor_attackers;
  lightReadyAt = 0;
  facing = 1;
  inArena = false;
  bossWon = false;
  interactionAvailable = false;
  messages: { text: string; until: number }[] = [];

  private jumps!: JumpController;
  private abilities = stageAbilityStats([]);
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private oneWays!: Phaser.Physics.Arcade.StaticGroup;
  private movers: { img: Phaser.Physics.Arcade.Image; min: number; max: number; speed: number }[] = [];
  private grounds: { left: number; right: number }[] = [];
  private projectiles!: Phaser.Physics.Arcade.Group;
  private hazards!: Phaser.Physics.Arcade.Group;
  private lanterns: Lantern[] = [];
  private pickups: Pickup[] = [];
  private activeLantern!: Lantern;
  private lastSafe = { x: 150, y: GROUND_Y - 50 };
  private arenaWall!: Phaser.GameObjects.Rectangle;
  private mushroom!: Phaser.Physics.Arcade.Image;
  private camLead = 0;
  private koUntil = 0;
  private collected = new Set<string>();
  private resolvedEnemies = new Set<string>();
  private save!: SaveData;
  private fromCheckpoint = false;

  constructor() {
    super("TestRoom");
  }

  init(data: { fromCheckpoint?: boolean }) {
    this.fromCheckpoint = !!data?.fromCheckpoint;
    this.gameTime = 0;
    this.enemies = [];
    this.movers = [];
    this.grounds = [];
    this.lanterns = [];
    this.pickups = [];
    this.messages = [];
    this.collected = new Set();
    this.resolvedEnemies = new Set();
    this.inArena = false;
    this.bossWon = false;
    this.camLead = 0;
    this.koUntil = 0;
    this.padLaunchUntil = 0;
    this.lightReadyAt = 0;
  }

  create() {
    const loaded = this.fromCheckpoint ? testRoomSave.load().save : null;
    this.save = loaded && loaded.checkpoint.segmentId === TEST_ROOM_SEGMENT ? loaded : this.freshSave();

    this.physics.world.setBounds(0, -400, WORLD_W, 1400, true, true, false, false);
    this.cameras.main.setBounds(0, 0, WORLD_W, 720).setBackgroundColor("#9fd3f0");
    this.drawBackdrop();

    this.solids = this.physics.add.staticGroup();
    this.oneWays = this.physics.add.staticGroup();
    this.projectiles = this.physics.add.group({ allowGravity: false });
    this.hazards = this.physics.add.group({ allowGravity: false, immovable: true });

    this.buildLayout();

    this.inputState = new InputState(this);
    this.jumps = new JumpController({ coyoteSeconds: P.coyote_seconds, bufferSeconds: P.jump_buffer_seconds });
    this.vitals = new PlayerVitals(this.save.permanentStats.maxHealth, this.abilities.invulnerability);

    const startLantern = this.lanterns.find((l) => l.id === this.save.checkpoint.checkpointId) ?? this.lanterns[0];
    this.player = this.physics.add.sprite(startLantern.x + 40, GROUND_Y - 50, "ph_deem");
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(P.body_width, P.body_height).setOffset(3, 2);
    body.setMaxVelocityY(P.fall_speed_cap);
    this.player.setDepth(10);

    this.physics.add.collider(this.player, this.solids);
    this.physics.add.collider(this.player, this.oneWays);
    for (const m of this.movers) this.physics.add.collider(this.player, m.img);
    this.physics.add.collider(this.player, this.mushroom, () => this.onMushroom());
    this.physics.add.collider(this.player, this.arenaWall);
    this.physics.add.overlap(this.player, this.projectiles, (_p, proj) => this.onProjectile(proj as Phaser.Physics.Arcade.Image));
    this.physics.add.overlap(this.player, this.hazards, (_p, h) => this.onProjectile(h as Phaser.Physics.Arcade.Image));

    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);

    // Restore checkpoint state.
    for (const id of this.save.checkpoint.resolvedEnemyInstanceIds) this.resolvedEnemies.add(id);
    for (const id of this.save.checkpoint.collectedStageItemIds) this.collected.add(id);
    for (const e of this.enemies) if (this.resolvedEnemies.has(e.instanceId)) e.removeImmediately();
    for (const p of this.pickups) if (!p.arena && this.collected.has(p.id)) p.sprite.destroy();
    this.vitals.health = Math.min(this.vitals.maxHealth, this.save.checkpoint.healthAtCheckpoint);
    this.lightLantern(startLantern, false);

    this.scene.launch("Hud");
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scene.stop("Hud"));
    this.say(this.fromCheckpoint ? "عدتِ إلى الفانوس" : "غرفة التجربة: امشي واقفزي واستخدمي النور ✦", 3.5);

    (window as unknown as { __deem?: unknown }).__deem = { scene: this };
  }

  private freshSave(): SaveData {
    const s = createDefaultSave("s01", TEST_ROOM_SEGMENT);
    s.checkpoint.checkpointId = "tr_lantern_start";
    return s;
  }

  // ---------- Layout ----------

  private drawBackdrop() {
    // Placeholder parallax: two hill bands. Independent from collisions (docs/02).
    const far = this.add.graphics().setScrollFactor(0.3);
    far.fillStyle(0x8cc7a1);
    for (let x = -200; x < WORLD_W; x += 420) far.fillEllipse(x, 520, 600, 300);
    const near = this.add.graphics().setScrollFactor(0.6);
    near.fillStyle(0x5fa36d);
    for (let x = -100; x < WORLD_W; x += 300) near.fillEllipse(x, 600, 380, 220);
    this.add.rectangle(ARENA.left, 0, ARENA.right - ARENA.left, 720, 0x8a7a9a, 0.12).setOrigin(0);
  }

  private ground(left: number, right: number) {
    const ts = this.add.tileSprite(left, GROUND_Y, right - left, 300, "ph_ground").setOrigin(0);
    this.solids.add(ts);
    this.add.tileSprite(left, GROUND_Y, right - left, 14, "ph_grass").setOrigin(0);
    this.grounds.push({ left, right });
  }

  private oneWay(x: number, y: number, w: number) {
    const ts = this.add.tileSprite(x, y, w, 20, "ph_oneway").setOrigin(0);
    this.oneWays.add(ts);
    const b = ts.body as Phaser.Physics.Arcade.StaticBody;
    b.checkCollision.down = false;
    b.checkCollision.left = false;
    b.checkCollision.right = false;
  }

  private mover(x: number, y: number, w: number, min: number, max: number, speed: number) {
    const img = this.physics.add.image(x, y, "ph_moving").setDisplaySize(w, 24);
    const b = img.body as Phaser.Physics.Arcade.Body;
    b.setAllowGravity(false).setImmovable(true);
    b.checkCollision.down = false;
    b.checkCollision.left = false;
    b.checkCollision.right = false;
    img.setVelocityX(speed);
    this.movers.push({ img, min, max, speed });
  }

  private lantern(id: string, x: number) {
    const sprite = this.add.image(x, GROUND_Y - 35, "ph_lantern");
    this.lanterns.push({ id, x, sprite, lit: false, healedThisAttempt: false });
  }

  private pickup(id: string, kind: Pickup["kind"], x: number, y: number, arena = false) {
    const sprite = this.physics.add.image(x, y, kind === "heal" ? "ph_strawberry" : "ph_shield_flower");
    (sprite.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    this.tweens.add({ targets: sprite, y: y - 8, yoyo: true, repeat: -1, duration: 700, ease: "Sine.InOut" });
    this.pickups.push({ id, kind, sprite, arena, x, y });
  }

  private buildLayout() {
    // Section 1: walking, one-way steps, first gap with fall rescue.
    this.ground(0, 1150);
    this.lantern("tr_lantern_start", 150);
    this.oneWay(420, 490, 170);
    this.oneWay(650, 400, 170);
    this.oneWay(880, 310, 170);
    this.pickup("tr_strawberry_high", "heal", 965, 270);

    // Section 2: moving platform, bounce mushroom, a minor enemy, pickups.
    this.ground(1290, 2550);
    this.mover(1560, 450, 192, 1420, 1820, 90);
    this.oneWay(1880, 330, 180);
    const mush = this.physics.add.staticImage(2160, GROUND_Y - 30, "ph_mushroom");
    (mush.body as Phaser.Physics.Arcade.StaticBody).setSize(70, 40).setOffset(5, 4);
    this.mushroom = mush;
    this.oneWay(2080, 170, 170);
    this.pickup("tr_shield_high", "shield", 2165, 130);
    this.enemies.push(new MinorEnemy(this, this, "tr_acorn_1", minorEnemy("s01_minor1"), 2380, GROUND_Y));
    this.pickup("tr_strawberry_mid", "heal", 2480, 540);

    // Section 3: second gap, lantern before the arena, then the boss arena.
    this.ground(2690, WORLD_W);
    this.lantern("tr_lantern_arena", 2820);
    this.pickup("tr_arena_strawberry", "heal", 3250, 545, true);
    this.boss = new Boss(this, this, bossData("s01_boss"), 4380);
    this.arenaWall = this.add.rectangle(ARENA.left - 10, GROUND_Y - 360, 20, 360, 0x6b4a2a, 0.0).setOrigin(0);
    this.physics.add.existing(this.arenaWall, true);
    (this.arenaWall.body as Phaser.Physics.Arcade.StaticBody).enable = false;

    arabicText(this, 600, 140, "← اقفزي مرتين: اضغطي القفز مرة ثانية في الهواء", 22, "#ffffff").setOrigin(0.5);
    arabicText(this, 2160, 470, "الفطر يقفز بكِ عاليًا", 20).setOrigin(0.5);
    arabicText(this, 3150, 300, "ساحة حارس الجذور\nاضربيه بالنور حين يرتاح ويتوهج", 22, "#fff6d8", { align: "center" }).setOrigin(0.5);
  }

  // ---------- Host API for enemies and boss ----------

  spawnProjectile(texture: string, x: number, y: number, vx: number, vy: number, attackInstanceId: string, damage: number, destroyOnHit: boolean, lifetime: number) {
    const p = this.projectiles.create(x, y, texture) as Phaser.Physics.Arcade.Image;
    p.setVelocity(vx, vy);
    if (vx > 0) p.setFlipX(true);
    const info: ProjectileInfo = { attackInstanceId, damage, destroyOnHit, expiresAt: this.gameTime + lifetime, minX: 0, maxX: WORLD_W };
    p.setData("info", info);
    return p;
  }

  spawnHazard(texture: string, x: number, y: number, attackInstanceId: string, damage: number, lifetime: number) {
    const h = this.hazards.create(x, y, texture) as Phaser.Physics.Arcade.Image;
    (h.body as Phaser.Physics.Arcade.Body).setSize(90, 300);
    h.setData("info", { attackInstanceId, damage, destroyOnHit: false, expiresAt: this.gameTime + lifetime, minX: 0, maxX: WORLD_W } satisfies ProjectileInfo);
    return h;
  }

  countAttackingMinors() {
    return this.enemies.filter((e) => e.isAttacking).length;
  }

  onBossDefeated() {
    this.bossWon = true;
    for (const p of [...this.projectiles.getChildren(), ...this.hazards.getChildren()]) p.destroy();
    (this.arenaWall.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    this.time.delayedCall(4000, () => this.frameArena(false));
    const r = reward("s01_reward");
    this.say(`تبدّد الغبار! عاد ${this.boss.data.name_ar} إلى طبيعته`, 4);
    this.time.delayedCall(1800, () => this.say(`الهدية: ${r.name_ar} (في المرحلة الحقيقية تُحفظ دائمًا)`, 5));
  }

  // ---------- Events ----------

  private onMushroom() {
    const b = this.player.body as Phaser.Physics.Arcade.Body;
    if (b.touching.down || b.blocked.down) {
      this.player.setVelocityY(-BOUNCE_VELOCITY);
      this.jumps.launch(1);
      this.padLaunchUntil = this.gameTime + 0.6;
    }
  }

  private onProjectile(proj: Phaser.Physics.Arcade.Image) {
    const info = proj.getData("info") as ProjectileInfo | undefined;
    if (!info || this.gameTime < this.koUntil) return;
    const res = this.vitals.applyHit(info.attackInstanceId, info.damage, this.gameTime);
    if (res.shieldConsumed) this.say("الدرع حماكِ!", 1.5);
    if (res.applied) {
      this.cameras.main.shake(120, 0.004);
      this.player.setVelocityX(-this.facing * 160);
    }
    if ((res.applied || res.shieldConsumed) && info.destroyOnHit) proj.destroy();
    if (res.knockedOut) this.knockOut();
  }

  private lightLantern(l: Lantern, announce = true) {
    for (const o of this.lanterns) if (o !== l) o.sprite.setTexture(o.lit ? "ph_lantern_on" : "ph_lantern");
    l.lit = true;
    l.sprite.setTexture("ph_lantern_on");
    this.activeLantern = l;
    if (announce) {
      // One strawberry's worth of healing per lantern visit in an attempt, not endless healing.
      if (!l.healedThisAttempt && this.vitals.health < this.vitals.maxHealth) {
        this.vitals.heal(20);
        this.say("أضاء الفانوس، واستعدتِ بعض الحياة", 2);
      } else this.say("أضاء الفانوس وحُفظ تقدمك", 2);
      l.healedThisAttempt = true;
      this.writeCheckpoint();
    }
  }

  private writeCheckpoint() {
    const s = this.save;
    s.checkpoint.checkpointId = this.activeLantern.id;
    s.checkpoint.segmentId = TEST_ROOM_SEGMENT;
    s.checkpoint.spawnId = this.activeLantern.id;
    s.checkpoint.healthAtCheckpoint = Math.max(1, this.vitals.health);
    s.checkpoint.resolvedEnemyInstanceIds = [...this.resolvedEnemies];
    s.checkpoint.collectedStageItemIds = [...this.collected];
    const res = testRoomSave.write(s);
    if (!res.persisted) this.say("تعذّر الحفظ على هذا الجهاز، ويمكنك متابعة اللعب", 3);
  }

  private knockOut() {
    this.koUntil = this.gameTime + 0.8;
    this.cameras.main.fadeOut(300, 255, 255, 255);
    this.time.delayedCall(320, () => {
      this.vitals.resetTemporary();
      this.vitals.fullHeal();
      if (this.inArena) this.resetArena();
      for (const p of [...this.projectiles.getChildren(), ...this.hazards.getChildren()]) p.destroy();
      (this.player.body as Phaser.Physics.Arcade.Body).reset(this.activeLantern.x + 40, GROUND_Y - 50);
      this.jumps.reset();
      this.cameras.main.fadeIn(300, 255, 255, 255);
      this.say("لا بأس! عدتِ إلى الفانوس بحياة كاملة", 2.5);
    });
  }

  private resetArena() {
    this.inArena = false;
    this.boss.reset();
    (this.arenaWall.body as Phaser.Physics.Arcade.StaticBody).enable = false;
    this.frameArena(false);
    // Arena supplies come back on every retry.
    for (const p of this.pickups) if (p.arena && !p.sprite.active) {
      const fresh = this.physics.add.image(p.x, p.y, "ph_strawberry");
      (fresh.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
      p.sprite = fresh;
    }
  }

  /**
   * The arena (1600px in data) is wider than the 1280px view, so the camera zooms out
   * to show the whole arena: the boss, its markers and every escape lane stay on screen.
   */
  private frameArena(on: boolean) {
    const cam = this.cameras.main;
    if (on) {
      const w = ARENA.right - ARENA.left;
      const zoom = this.scale.width / w;
      const viewH = this.scale.height / zoom;
      cam.stopFollow();
      cam.setBounds(ARENA.left, GROUND_Y + 180 - viewH, w, viewH);
      cam.pan(ARENA.left + w / 2, GROUND_Y + 180 - viewH / 2, 600, Phaser.Math.Easing.Sine.InOut);
      cam.zoomTo(zoom, 600);
    } else {
      cam.setBounds(0, 0, WORLD_W, 720);
      cam.zoomTo(1, 400);
      cam.startFollow(this.player, true, 0.12, 0.12);
    }
  }

  private fallRescue() {
    const res = this.vitals.applyFall(GAME_CONFIG.combat.fall_damage);
    const seg = this.grounds.find((g) => this.lastSafe.x >= g.left && this.lastSafe.x <= g.right) ?? this.grounds[0];
    const x = Phaser.Math.Clamp(this.lastSafe.x, seg.left + 70, seg.right - 70);
    (this.player.body as Phaser.Physics.Arcade.Body).reset(x, GROUND_Y - 60);
    this.jumps.reset();
    const cloud = this.add.image(x, GROUND_Y - 10, "ph_cloud").setDepth(9);
    this.tweens.add({ targets: cloud, alpha: 0, duration: 900, delay: 300, onComplete: () => cloud.destroy() });
    this.say("غيمة صغيرة أعادتكِ إلى الحافة", 2);
    if (res.knockedOut) this.knockOut();
  }

  /** Debug/test helper: move Deem safely (physics-aware). */
  teleport(x: number, y: number) {
    (this.player.body as Phaser.Physics.Arcade.Body).reset(x, y);
  }

  say(text: string, seconds: number) {
    this.messages.push({ text, until: this.gameTime + seconds });
  }

  // ---------- Frame update ----------

  update(_time: number, deltaMs: number) {
    // Clamp long frames (e.g. returning from a background tab).
    const dt = Math.min(deltaMs / 1000, 1 / 20);
    this.gameTime += dt;
    this.inputState.update();
    const c = this.inputState.commands;
    this.messages = this.messages.filter((m) => m.until > this.gameTime);

    if (c.pausePressed) {
      this.scene.pause();
      this.scene.launch("Pause");
      return;
    }

    for (const m of this.movers) {
      if (m.img.x <= m.min) m.img.setVelocityX(Math.abs(m.speed));
      if (m.img.x >= m.max) m.img.setVelocityX(-Math.abs(m.speed));
    }

    if (this.gameTime >= this.koUntil) this.updatePlayer(dt);
    this.updateCamera(dt);

    for (const e of this.enemies) e.update();
    this.boss.update();

    for (const p of [...this.projectiles.getChildren(), ...this.hazards.getChildren()] as Phaser.Physics.Arcade.Image[]) {
      const info = p.getData("info") as ProjectileInfo;
      if (this.gameTime >= info.expiresAt || p.y > KILL_Y + 100) {
        if (p.texture.key === "ph_pillar") this.tweens.add({ targets: p, y: GROUND_Y + 200, duration: 200, onComplete: () => p.destroy() });
        else p.destroy();
        info.expiresAt = Infinity;
      }
    }

    // Lanterns.
    for (const l of this.lanterns) {
      if (Math.abs(this.player.x - l.x) < 40 && Math.abs(this.player.y - (GROUND_Y - 45)) < 60 && this.activeLantern !== l) this.lightLantern(l);
    }

    // Pickups.
    for (const p of this.pickups) {
      if (!p.sprite.active) continue;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, p.sprite.x, p.sprite.y) < this.abilities.pickupRadius) {
        p.sprite.destroy();
        if (!p.arena) this.collected.add(p.id);
        if (p.kind === "heal") {
          const amount = powerup("powerup_01").effect.health as number;
          this.vitals.heal(amount);
          this.say(`فراولة القلب: +${amount}`, 1.5);
        } else {
          const d = powerup("powerup_03").effect.duration_seconds ?? 20;
          this.vitals.grantShield(this.gameTime, d);
          this.say("درع الزهرة: يمتص الضربة التالية", 2);
        }
      }
    }

    // Arena entry.
    if (!this.inArena && !this.bossWon && this.player.x > ARENA.left + 90) {
      this.inArena = true;
      (this.arenaWall.body as Phaser.Physics.Arcade.StaticBody).enable = true;
      this.frameArena(true);
      this.boss.startIntro();
      this.say(`${this.boss.data.name_ar}`, 2.5);
    }
    if (this.boss.state === "intro" && (c.jumpPressed || c.interactPressed)) this.boss.skipIntro();
  }

  private updatePlayer(dt: number) {
    const c = this.inputState.commands;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const grounded = body.blocked.down || body.touching.down;

    const dir = (c.right ? 1 : 0) - (c.left ? 1 : 0);
    if (dir !== 0) this.facing = dir;
    this.player.setFlipX(this.facing < 0);
    // Short knockback window after a hit keeps the push readable.
    const hitRecently = this.vitals.invulnerableUntil - this.gameTime > this.vitals.invulnerabilitySeconds - 0.15;
    if (!hitRecently) body.setVelocityX(dir * this.abilities.moveSpeed);

    const decision = this.jumps.update(dt, grounded, c.jumpPressed, this.abilities.jumps);
    if (decision.jump) {
      this.jumpCutAvailable = true;
      body.setVelocityY(-P.jump_velocity * (decision.jumpNumber > 1 ? 0.92 : 1));
      if (decision.jumpNumber > 1) this.puff();
    }
    // Variable jump height: releasing early cuts the rise. Gentle for small hands.
    // Applied once per jump, on release, so a quick tap still gives a useful hop.
    if (this.jumpCutAvailable && !c.jumpHeld && body.velocity.y < -250 && !this.jumpsLaunchedByPad()) {
      body.setVelocityY(body.velocity.y * 0.6);
      this.jumpCutAvailable = false;
    }
    if (body.velocity.y >= 0) this.jumpCutAvailable = false;

    // Remember the last safe standing spot on solid ground (not on moving platforms).
    if (body.blocked.down && this.grounds.some((g) => this.player.x > g.left + 30 && this.player.x < g.right - 30) && this.player.y > GROUND_Y - 120) {
      this.lastSafe = { x: this.player.x, y: this.player.y };
    }

    if (this.player.y > KILL_Y) this.fallRescue();

    // Invulnerability blink.
    this.player.setAlpha(this.vitals.isInvulnerable(this.gameTime) ? (Math.floor(this.gameTime * 12) % 2 ? 0.35 : 1) : 1);

    if (c.lightPressed && this.gameTime >= this.lightReadyAt) this.castLight();

    // Stomp: landing on a minor enemy from above.
    for (const e of this.enemies) {
      if (!e.alive || body.velocity.y <= 0) continue;
      const eb = e.sprite.getBounds();
      const pb = this.player.getBounds();
      if (pb.right > eb.left + 6 && pb.left < eb.right - 6 && pb.bottom >= eb.top && pb.bottom <= eb.top + 22) {
        if (e.takeDamage(newAttackInstanceId("stomp"), P.stomp_damage)) this.resolvedEnemies.add(e.instanceId);
        body.setVelocityY(-STOMP_BOUNCE);
        this.jumps.launch(1);
        this.padLaunchUntil = this.gameTime + 0.3;
      }
    }
  }

  private padLaunchUntil = 0;
  private jumpCutAvailable = false;
  private jumpsLaunchedByPad() {
    return this.gameTime < this.padLaunchUntil;
  }

  private puff() {
    const p = this.add.image(this.player.x, this.player.y + 40, "ph_cloud").setScale(0.35).setAlpha(0.8);
    this.tweens.add({ targets: p, alpha: 0, scale: 0.5, duration: 300, onComplete: () => p.destroy() });
  }

  private castLight() {
    this.lightReadyAt = this.gameTime + this.abilities.lightCooldown;
    const dmg = lightDamage({ permanentDamage: this.save.permanentStats.lightDamage });
    const range = this.abilities.lightRange;
    const id = newAttackInstanceId("light");
    const x0 = this.player.x + this.facing * 20;
    const beam = this.add.image(x0 + this.facing * range / 2, this.player.y - 6, "ph_light").setDisplaySize(range, 40).setDepth(11);
    beam.setFlipX(this.facing < 0);
    this.tweens.add({ targets: beam, alpha: 0, duration: 200, onComplete: () => beam.destroy() });
    const hitRect = new Phaser.Geom.Rectangle(this.facing > 0 ? x0 : x0 - range, this.player.y - 50, range, 100);

    for (const e of this.enemies) {
      if (e.alive && Phaser.Geom.Intersects.RectangleToRectangle(hitRect, e.sprite.getBounds())) {
        if (e.takeDamage(id, dmg)) this.resolvedEnemies.add(e.instanceId);
      }
    }
    if (this.boss.fighting && Phaser.Geom.Intersects.RectangleToRectangle(hitRect, this.boss.sprite.getBounds())) {
      const r = this.boss.takeLight(dmg);
      if (r === "blocked") this.say("انتظري حتى يرتاح ويتوهج", 1.2);
    }
  }

  private updateCamera(dt: number) {
    // Look ahead in the running direction, easing so the edge never jumps.
    const target = -this.facing * 140;
    this.camLead += (target - this.camLead) * Math.min(1, dt * 2.5);
    this.cameras.main.setFollowOffset(this.camLead, 0);
  }
}
