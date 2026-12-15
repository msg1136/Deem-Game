/** Typed views over the handoff JSON (see docs/design and implementation/data_contracts.ts in the handoff). */
export type AttackClass = "simple" | "medium_a" | "medium_b" | "strong";

export interface AttackData {
  id: string;
  name_ar: string;
  damage: number;
  pattern: string;
  telegraph_seconds: number;
  active_seconds: number;
  recovery_seconds: number;
  hit_once_per_attack_instance: boolean;
  projectile_speed?: number;
  max_range?: number;
  destroy_on_hit?: boolean;
  class?: AttackClass;
  minimum_strong_interval?: number | null;
  lock_target_at_telegraph_start?: boolean;
}

export interface MinorEnemyData {
  id: string;
  stage_id: string;
  name_ar: string;
  health: number;
  contact_damage: 0;
  first_segment: number;
  move_speed: number;
  patrol_width: number;
  airborne: boolean;
  attack: AttackData;
}

export interface BossData {
  id: string;
  stage_id: string;
  name_ar: string;
  health: number;
  damage_label_ar: string;
  attacks: (AttackData & { class: AttackClass })[];
  contact_damage: 0;
  hurt_invulnerability_seconds: number;
  arena: { main_width: number; minimum_safe_lane_width: number; small_enemy_spawns: boolean; show_entry_checkpoint: boolean; intro_skip_allowed: boolean };
  attack_order: AttackClass[];
  opening_order: AttackClass[];
  strong_requires_all_other_attacks_shown: boolean;
  strong_consecutive_allowed: boolean;
  narrative_resolution: string;
}

export interface PowerupData {
  id: string;
  name_ar: string;
  description_ar: string;
  effect: Record<string, number | string> & { kind: string; duration_seconds?: number };
}

export interface RewardData {
  id: string;
  name_ar: string;
  stage_id: string;
  effect: Record<string, number | string> & { kind: string };
}

export interface GameConfig {
  viewport: { logical_width: number; logical_height: number };
  player: {
    health: number; max_health_cap: number; walk_speed: number; base_jumps: number;
    jump_velocity: number; gravity: number; dream_gravity: number; fall_speed_cap: number;
    coyote_seconds: number; jump_buffer_seconds: number; body_width: number; body_height: number;
    base_light_damage: number; base_light_range: number; base_light_cooldown: number;
    hurt_invulnerability: number; stomp_damage: number;
  };
  combat: {
    contact_damage: number; boss_telegraph: number[]; boss_damage: number[]; fall_damage: number;
    max_simultaneous_minor_attackers: number; minimum_strong_interval_seconds: number;
  };
}
