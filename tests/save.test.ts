import { beforeEach, describe, expect, it } from "vitest";
import { createDefaultSave, SaveStore, validateSave, type KeyValueStorage } from "../src/logic/save";
import { STAGE_IDS } from "../src/data/gameData";
import example from "../src/data/save_example.json";

class MemoryStorage implements KeyValueStorage {
  data = new Map<string, string>();
  failWrites = false;
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { if (this.failWrites) throw new Error("quota"); this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

const ctx = { stageIds: STAGE_IDS, segmentIds: new Set(["s01_m01", "s01_m03", "s01_test_room"]) };

describe("save validation", () => {
  it("accepts the default and the handoff example", () => {
    expect(validateSave(createDefaultSave(), ctx)).toEqual([]);
    expect(validateSave(example, ctx)).toEqual([]);
  });
  it("rejects out-of-range numbers, locked checkpoint stage and unknown segments", () => {
    const s = createDefaultSave();
    s.permanentStats.maxHealth = 120; // no charms earned
    expect(validateSave(s, ctx)).toContain("permanentStats.maxHealth exceeds earned charms");
    const t = createDefaultSave();
    t.checkpoint.stageId = "s03";
    expect(validateSave(t, ctx)).toContain("checkpoint.stage locked");
    const u = createDefaultSave();
    u.checkpoint.segmentId = "nowhere";
    expect(validateSave(u, ctx)).toContain("checkpoint.segmentId");
    const w = createDefaultSave();
    w.checkpoint.healthAtCheckpoint = 0;
    expect(validateSave(w, ctx)).toContain("checkpoint.healthAtCheckpoint");
  });
  it("allows 120 max health with four lotus charms", () => {
    const s = createDefaultSave();
    s.progress.uniqueUpgradeInstanceIds = ["s01_lotus", "s02_lotus", "s03_lotus", "s04_lotus"];
    s.permanentStats.maxHealth = 120;
    expect(validateSave(s, ctx)).toEqual([]);
  });
});

describe("SaveStore", () => {
  let storage: MemoryStorage;
  let store: SaveStore;
  beforeEach(() => {
    storage = new MemoryStorage();
    store = new SaveStore(storage, ctx, "t");
  });

  it("saves at a lantern and reloads the same checkpoint", () => {
    const s = createDefaultSave();
    s.checkpoint.segmentId = "s01_m03";
    s.checkpoint.healthAtCheckpoint = 80;
    expect(store.write(s)).toMatchObject({ ok: true, persisted: true });
    const reopened = new SaveStore(storage, ctx, "t").load();
    expect(reopened.source).toBe("main");
    expect(reopened.save.checkpoint).toMatchObject({ segmentId: "s01_m03", healthAtCheckpoint: 80 });
    expect(storage.getItem("t.tmp")).toBeNull();
  });

  it("falls back to the last good save when the main slot is corrupted", () => {
    const a = createDefaultSave();
    a.checkpoint.healthAtCheckpoint = 70;
    store.write(a);
    const b = createDefaultSave();
    b.checkpoint.healthAtCheckpoint = 60;
    store.write(b);
    storage.setItem("t.main", "{broken");
    const loaded = new SaveStore(storage, ctx, "t").load();
    expect(loaded.source).toBe("backup");
    expect(loaded.save.checkpoint.healthAtCheckpoint).toBe(70);
  });

  it("refuses to write an invalid save", () => {
    const s = createDefaultSave();
    (s as any).schemaVersion = 2;
    expect(store.write(s).ok).toBe(false);
    expect(storage.getItem("t.main")).toBeNull();
  });

  it("keeps playing in memory when storage fails", () => {
    storage.failWrites = true;
    const s = createDefaultSave();
    s.checkpoint.healthAtCheckpoint = 55;
    expect(store.write(s)).toMatchObject({ ok: true, persisted: false });
    expect(store.storageAvailable).toBe(false);
    expect(store.load().save.checkpoint.healthAtCheckpoint).toBe(55);
  });

  it("import needs confirmation to replace progress and rejects invalid files", () => {
    store.write(createDefaultSave());
    const exported = store.exportString();
    expect(store.importString("nope", true)).toMatchObject({ ok: false, reason: "invalid_json" });
    expect(store.importString(JSON.stringify({ schemaVersion: 1 }), true).ok).toBe(false);
    expect(store.importString(exported, false)).toMatchObject({ ok: false, reason: "needs_confirmation" });
    expect(store.importString(exported, true).ok).toBe(true);
  });

  it("does not persist engine objects or timers", () => {
    store.write(createDefaultSave());
    const raw = JSON.parse(storage.getItem("t.main")!);
    expect(raw.temporaryEffects).toEqual([]);
  });
});
