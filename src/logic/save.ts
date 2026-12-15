import { maxHealthFromCharms } from "./combat";

export interface SaveData {
  schemaVersion: 1;
  profileId: string;
  preferences: { voiceVolume: number; musicVolume: number; sfxVolume: number; reducedMotion: boolean; hints: boolean };
  progress: {
    unlockedStageIds: string[];
    completedStageIds: string[];
    rewardIds: string[];
    uniqueUpgradeInstanceIds: string[];
    fruitIds: string[];
    replayedSceneIds: string[];
    heardSceneIds: string[];
    jewelIds: string[];
    secretIds: string[];
  };
  checkpoint: {
    stageId: string;
    segmentId: string;
    checkpointId: string;
    spawnId: string;
    storyTokenIds: string[];
    resolvedEnemyInstanceIds: string[];
    collectedStageItemIds: string[];
    healthAtCheckpoint: number;
  };
  permanentStats: { maxHealth: number; lightDamage: number };
  temporaryEffects: never[];
}

/** Minimal storage surface so tests can use an in-memory fake and the game can use localStorage. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ValidationContext {
  stageIds: readonly string[];
  /** Segment ids that a checkpoint may point at. */
  segmentIds: ReadonlySet<string>;
}

export function createDefaultSave(firstStage = "s01", firstSegment = "s01_m01"): SaveData {
  return {
    schemaVersion: 1,
    profileId: "local_default",
    preferences: { voiceVolume: 1, musicVolume: 0.3, sfxVolume: 0.7, reducedMotion: false, hints: true },
    progress: {
      unlockedStageIds: [firstStage],
      completedStageIds: [],
      rewardIds: [],
      uniqueUpgradeInstanceIds: [],
      fruitIds: [],
      replayedSceneIds: [],
      heardSceneIds: [],
      jewelIds: [],
      secretIds: [],
    },
    checkpoint: {
      stageId: firstStage,
      segmentId: firstSegment,
      checkpointId: `${firstSegment}_lantern`,
      spawnId: "main_entry",
      storyTokenIds: [],
      resolvedEnemyInstanceIds: [],
      collectedStageItemIds: [],
      healthAtCheckpoint: 100,
    },
    permanentStats: { maxHealth: 100, lightDamage: 10 },
    temporaryEffects: [],
  };
}

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const isNum = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;

/** Returns a list of problems; empty means the save is valid. */
export function validateSave(raw: unknown, ctx: ValidationContext): string[] {
  const errors: string[] = [];
  if (!raw || typeof raw !== "object") return ["not an object"];
  const s = raw as Partial<SaveData>;
  if (s.schemaVersion !== 1) errors.push("schemaVersion");
  if (typeof s.profileId !== "string") errors.push("profileId");
  const p = s.preferences;
  if (!p || !isNum(p.voiceVolume, 0, 1) || !isNum(p.musicVolume, 0, 1) || !isNum(p.sfxVolume, 0, 1) || typeof p.reducedMotion !== "boolean" || typeof p.hints !== "boolean") errors.push("preferences");
  const g = s.progress;
  const arrays = ["unlockedStageIds", "completedStageIds", "rewardIds", "uniqueUpgradeInstanceIds", "fruitIds", "replayedSceneIds", "heardSceneIds", "jewelIds", "secretIds"] as const;
  if (!g) errors.push("progress");
  else {
    for (const k of arrays) if (!isStringArray(g[k])) errors.push(`progress.${k}`);
    if (isStringArray(g.unlockedStageIds) && (g.unlockedStageIds.length === 0 || g.unlockedStageIds.some((id) => !ctx.stageIds.includes(id)))) errors.push("progress.unlockedStageIds");
  }
  const stats = s.permanentStats;
  if (!stats || !isNum(stats.maxHealth, 100, 120) || !isNum(stats.lightDamage, 10, 16)) errors.push("permanentStats");
  else if (g && isStringArray(g.uniqueUpgradeInstanceIds)) {
    const charms = g.uniqueUpgradeInstanceIds.filter((id) => id.includes("lotus")).length;
    if (stats.maxHealth > maxHealthFromCharms(charms)) errors.push("permanentStats.maxHealth exceeds earned charms");
  }
  const c = s.checkpoint;
  if (!c) errors.push("checkpoint");
  else {
    if (!ctx.stageIds.includes(c.stageId)) errors.push("checkpoint.stageId");
    if (g && isStringArray(g.unlockedStageIds) && !g.unlockedStageIds.includes(c.stageId)) errors.push("checkpoint.stage locked");
    if (!ctx.segmentIds.has(c.segmentId)) errors.push("checkpoint.segmentId");
    if (typeof c.checkpointId !== "string" || typeof c.spawnId !== "string") errors.push("checkpoint.ids");
    for (const k of ["storyTokenIds", "resolvedEnemyInstanceIds", "collectedStageItemIds"] as const) if (!isStringArray(c[k])) errors.push(`checkpoint.${k}`);
    if (!isNum(c.healthAtCheckpoint, 1, stats && isNum(stats.maxHealth, 100, 120) ? stats.maxHealth : 120)) errors.push("checkpoint.healthAtCheckpoint");
  }
  if (!Array.isArray(s.temporaryEffects) || s.temporaryEffects.length !== 0) errors.push("temporaryEffects");
  return errors;
}

export type LoadSource = "main" | "backup" | "default";

/**
 * Atomic-ish local save: write to a temp slot, keep the previous good save as backup,
 * then write the main slot. Loading falls back main -> backup -> default.
 * If storage throws (private mode, quota), the session continues in memory.
 */
export class SaveStore {
  storageAvailable = true;
  private memory: SaveData | null = null;

  constructor(private storage: KeyValueStorage | null, private ctx: ValidationContext, private prefix = "deem.save") {
    if (!storage) this.storageAvailable = false;
  }

  private key(slot: "tmp" | "main" | "backup") {
    return `${this.prefix}.${slot}`;
  }

  private readSlot(slot: "tmp" | "main" | "backup"): SaveData | null {
    if (!this.storage) return null;
    try {
      const text = this.storage.getItem(this.key(slot));
      if (!text) return null;
      const parsed = JSON.parse(text);
      return validateSave(parsed, this.ctx).length === 0 ? (parsed as SaveData) : null;
    } catch {
      return null;
    }
  }

  hasSave(): boolean {
    return this.memory !== null || this.readSlot("main") !== null || this.readSlot("backup") !== null;
  }

  load(): { save: SaveData; source: LoadSource } {
    const main = this.readSlot("main");
    if (main) return { save: (this.memory = main), source: "main" };
    const backup = this.readSlot("backup");
    if (backup) return { save: (this.memory = backup), source: "backup" };
    if (this.memory) return { save: this.memory, source: "main" };
    return { save: createDefaultSave(), source: "default" };
  }

  write(save: SaveData): { ok: boolean; persisted: boolean; errors: string[] } {
    const errors = validateSave(save, this.ctx);
    if (errors.length) return { ok: false, persisted: false, errors };
    const text = JSON.stringify(save);
    this.memory = JSON.parse(text);
    if (!this.storage) return { ok: true, persisted: false, errors: [] };
    try {
      this.storage.setItem(this.key("tmp"), text);
      const previous = this.storage.getItem(this.key("main"));
      if (previous && this.readSlot("main")) this.storage.setItem(this.key("backup"), previous);
      this.storage.setItem(this.key("main"), text);
      this.storage.removeItem(this.key("tmp"));
      this.storageAvailable = true;
      return { ok: true, persisted: true, errors: [] };
    } catch {
      this.storageAvailable = false;
      return { ok: true, persisted: false, errors: [] };
    }
  }

  exportString(): string {
    return JSON.stringify(this.load().save, null, 2);
  }

  /** Replacing existing progress requires explicit confirmation. */
  importString(text: string, confirmReplace: boolean): { ok: boolean; reason?: string } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, reason: "invalid_json" };
    }
    const errors = validateSave(parsed, this.ctx);
    if (errors.length) return { ok: false, reason: `invalid_save: ${errors.join(", ")}` };
    if (this.hasSave() && !confirmReplace) return { ok: false, reason: "needs_confirmation" };
    const res = this.write(parsed as SaveData);
    return res.ok ? { ok: true } : { ok: false, reason: res.errors.join(", ") };
  }

  clear() {
    this.memory = null;
    if (!this.storage) return;
    try {
      for (const slot of ["tmp", "main", "backup"] as const) this.storage.removeItem(this.key(slot));
    } catch {
      /* ignore */
    }
  }
}
