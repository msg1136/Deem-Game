let counter = 0;
/** Unique id for one execution of an attack. All projectiles of that execution share it. */
export function newAttackInstanceId(prefix: string) {
  counter++;
  return `${prefix}#${counter}`;
}

export interface ProjectileInfo {
  attackInstanceId: string;
  damage: number;
  destroyOnHit: boolean;
  expiresAt: number;
  minX: number;
  maxX: number;
}
