import { STAGE_IDS } from "./data/gameData";
import { SaveStore, type KeyValueStorage } from "./logic/save";
import s01 from "./data/levels/s01.json";

function safeLocalStorage(): KeyValueStorage | null {
  try {
    const ls = window.localStorage;
    const probe = "__deem_probe__";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    return ls;
  } catch {
    return null;
  }
}

export const TEST_ROOM_SEGMENT = "s01_test_room";

const segmentIds = new Set<string>([TEST_ROOM_SEGMENT, ...(s01 as { segments: { id: string }[] }).segments.map((s) => s.id)]);

/**
 * The test room uses its own save slot ("deem.testroom") so experiments never touch
 * the real story progress slot ("deem.save") that stage one will use.
 */
export const testRoomSave = new SaveStore(safeLocalStorage(), { stageIds: STAGE_IDS, segmentIds }, "deem.testroom");

export const settings = {
  forceTouchControls: false,
};
