import config from "./game_config.json";
import enemies from "./enemies.json";
import bosses from "./bosses.json";
import powerups from "./powerups.json";
import rewards from "./rewards.json";
import stagesIndex from "./stages_index.json";
import type { BossData, GameConfig, MinorEnemyData, PowerupData, RewardData } from "./types";

export const GAME_CONFIG = config as unknown as GameConfig;
export const MINOR_ENEMIES = enemies as unknown as MinorEnemyData[];
export const BOSSES = bosses as unknown as BossData[];
export const POWERUPS = powerups as unknown as PowerupData[];
export const REWARDS = rewards as unknown as RewardData[];
export const STAGE_IDS: string[] = (stagesIndex as { id: string }[]).map((s) => s.id);

function byId<T extends { id: string }>(list: T[], id: string): T {
  const found = list.find((x) => x.id === id);
  if (!found) throw new Error(`Unknown data id: ${id}`);
  return found;
}

export const minorEnemy = (id: string) => byId(MINOR_ENEMIES, id);
export const boss = (id: string) => byId(BOSSES, id);
export const powerup = (id: string) => byId(POWERUPS, id);
export const reward = (id: string) => byId(REWARDS, id);
