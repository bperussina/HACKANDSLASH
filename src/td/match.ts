import { TD } from '../core/Constants.ts';
import { kickBall, stepBall, type Ball } from './ball.ts';
import { mutationPower, unitById, type AttackStyle, type Mutation } from './catalog.ts';
import { weaponById, weaponPower, type WeaponId } from './weapons.ts';
import {
  bossName,
  buildSnake,
  mapById,
  waveAt,
  type MapId,
  type WaveDef,
  type ZombieKind,
} from './maps.ts';
import type { OwnedUnit } from './profile.ts';

export const TILE_EMPTY = 0;
export const TILE_PATH = 1;
export const TILE_TOWER = 2;

export type Phase = 'build' | 'combat' | 'victory' | 'defeat';
export type PlaceError = 'closed' | 'bounds' | 'road' | 'occupied' | 'cash' | 'missing' | 'already' | 'full';

export interface Waypoint {
  x: number;
  z: number;
  d: number;
}

export interface Zombie {
  alive: boolean;
  kind: ZombieKind;
  hp: number;
  maxHp: number;
  speed: number;
  distance: number;
  reward: number;
  leak: number;
  slow: number;
  burn: number;
  burnDps: number;
  x: number;
  z: number;
  facing: number;
  name: string;
}

export interface Tower {
  uid: string;
  defId: number;
  mutation: Mutation;
  name: string;
  tileX: number;
  tileZ: number;
  x: number;
  z: number;
  damage: number;
  range: number;
  fireRate: number;
  cooldown: number;
  style: AttackStyle;
  splash: number;
  slow: number;
  level: number;
  flight: boolean;
  baseDamage: number;
  baseRange: number;
}

export interface Marcher {
  uid: string;
  defId: number;
  mutation: Mutation;
  name: string;
  tileX: number;
  tileZ: number;
  level: number;
  hp: number;
  maxHp: number;
  baseHp: number;
  damage: number;
  baseDamage: number;
  speed: number;
  distance: number;
  cooldown: number;
  respawn: number;
  x: number;
  z: number;
  facing: number;
}

export interface ShotFlash {
  x: number;
  z: number;
  tx: number;
  tz: number;
  style: AttackStyle;
  mutation: Mutation;
}

export interface MatchState {
  mode: MapId;
  players: number;
  cols: number;
  rows: number;
  tile: number;
  grid: Uint8Array;
  waypoints: Waypoint[];
  pathLength: number;
  lives: number;
  maxLives: number;
  cash: number;
  phase: Phase;
  waveIndex: number;
  wavesCleared: number;
  zombies: Zombie[];
  towers: Tower[];
  spawnLeft: number;
  spawnTimer: number;
  current: WaveDef | null;
  hpScale: number;
  kills: number;
  leaked: number;
  shotCount: number;
  shots: ShotFlash[];
  time: number;
  heroX: number;
  heroZ: number;
  heroFacing: number;
  swordCooldown: number;
  marchers: Marcher[];
  ball: Ball;
}

const scratch = { x: 0, z: 0, facing: 0 };

function deadZombie(): Zombie {
  return {
    alive: false,
    kind: 'walker',
    hp: 0,
    maxHp: 0,
    speed: 0,
    distance: 0,
    reward: 0,
    leak: 1,
    slow: 0,
    burn: 0,
    burnDps: 0,
    x: 0,
    z: 0,
    facing: 0,
    name: '',
  };
}

export function toWaypoints(tiles: ReadonlyArray<readonly [number, number]>, tile: number): Waypoint[] {
  const out: Waypoint[] = [];
  let distance = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    const tileCoord = tiles[i]!;
    const x = (tileCoord[0] + 0.5) * tile;
    const z = (tileCoord[1] + 0.5) * tile;
    if (i > 0) {
      const prev = out[i - 1]!;
      distance += Math.hypot(x - prev.x, z - prev.z);
    }
    out.push({ x, z, d: distance });
  }
  return out;
}

export function samplePath(points: readonly Waypoint[], distance: number, out: { x: number; z: number; facing: number }): void {
  const first = points[0];
  if (!first) return;
  if (distance <= 0 || points.length === 1) {
    const next = points[1] ?? first;
    out.x = first.x;
    out.z = first.z;
    out.facing = Math.atan2(next.x - first.x, next.z - first.z);
    return;
  }
  const last = points[points.length - 1]!;
  if (distance >= last.d) {
    const prev = points[points.length - 2] ?? last;
    out.x = last.x;
    out.z = last.z;
    out.facing = Math.atan2(last.x - prev.x, last.z - prev.z);
    return;
  }
  let index = 1;
  while (index < points.length && points[index]!.d < distance) index += 1;
  const b = points[index]!;
  const a = points[index - 1]!;
  const span = b.d - a.d || 1;
  const t = (distance - a.d) / span;
  out.x = a.x + (b.x - a.x) * t;
  out.z = a.z + (b.z - a.z) * t;
  out.facing = Math.atan2(b.x - a.x, b.z - a.z);
}

export function createMatch(mode: MapId, players: number): MatchState {
  const map = mapById(mode);
  const crew = Math.min(TD.MAX_PLAYERS, Math.max(TD.MIN_PLAYERS, Math.floor(players)));
  const tiles = buildSnake(map.cols, map.rows);
  const waypoints = toWaypoints(tiles, TD.TILE);
  const grid = new Uint8Array(map.cols * map.rows);
  for (const [x, z] of tiles) grid[z * map.cols + x] = TILE_PATH;
  const shots: ShotFlash[] = Array.from({ length: 64 }, () => ({
    x: 0,
    z: 0,
    tx: 0,
    tz: 0,
    style: 'bullet' as const,
    mutation: 'normal' as const,
  }));
  const state: MatchState = {
    mode,
    players: crew,
    cols: map.cols,
    rows: map.rows,
    tile: TD.TILE,
    grid,
    waypoints,
    pathLength: waypoints[waypoints.length - 1]?.d ?? 0,
    lives: map.lives,
    maxLives: map.lives,
    cash: map.startCash + (crew - 1) * TD.EXTRA_PLAYER_CASH,
    phase: 'build',
    waveIndex: 0,
    wavesCleared: 0,
    zombies: Array.from({ length: TD.ZOMBIE_POOL }, () => deadZombie()),
    towers: [],
    spawnLeft: 0,
    spawnTimer: 0,
    current: null,
    hpScale: 1 + (crew - 1) * TD.EXTRA_PLAYER_HP,
    kills: 0,
    leaked: 0,
    shotCount: 0,
    shots,
    time: 0,
    heroX: 0,
    heroZ: 0,
    heroFacing: 0,
    swordCooldown: 0,
    marchers: [],
    ball: {
      x: (map.cols * TD.TILE) / 2 + TD.TILE,
      z: (map.rows * TD.TILE) / 2,
      vx: 0,
      vz: 0,
    },
  };
  placeHero(state);
  return state;
}

function levelMul(level: number): number {
  return 1 + (level - 1) * 0.55;
}

export function upgradeCost(level: number): number {
  return TD.UPGRADE_BASE * Math.max(1, level);
}

/** Level 1 stays the size you placed. Each upgrade doubles that size. */
export function upgradeScale(level: number): number {
  const steps = Math.max(0, Math.floor(level) - 1);
  return TD.UPGRADE_SIZE ** Math.min(2, steps);
}

function cellTaken(state: MatchState, tileX: number, tileZ: number): boolean {
  if (state.towers.some((tower) => tower.tileX === tileX && tower.tileZ === tileZ)) return true;
  return state.marchers.some((marcher) => marcher.tileX === tileX && marcher.tileZ === tileZ);
}

function placeHero(state: MatchState): void {
  const midX = Math.floor(state.cols / 2);
  const midZ = Math.floor(state.rows / 2);
  const span = Math.max(state.cols, state.rows);
  for (let radius = 0; radius < span; radius += 1) {
    for (let z = midZ - radius; z <= midZ + radius; z += 1) {
      for (let x = midX - radius; x <= midX + radius; x += 1) {
        if (x < 0 || z < 0 || x >= state.cols || z >= state.rows) continue;
        if (state.grid[z * state.cols + x] !== TILE_EMPTY) continue;
        state.heroX = (x + 0.5) * state.tile;
        state.heroZ = (z + 0.5) * state.tile;
        return;
      }
    }
  }
  state.heroX = state.tile * 0.5;
  state.heroZ = state.tile * 0.5;
}

export function sendWave(state: MatchState): boolean {
  if (state.phase !== 'build') return false;
  const wave = waveAt(state.mode, state.waveIndex);
  if (!wave) {
    state.phase = 'victory';
    return false;
  }
  state.current = wave;
  state.phase = 'combat';
  state.spawnLeft = wave.count;
  state.spawnTimer = 0.4;
  return true;
}

function cellIndex(state: MatchState, x: number, z: number): number {
  return z * state.cols + x;
}

export function placeTower(state: MatchState, owned: OwnedUnit | undefined, tileX: number, tileZ: number): PlaceError | null {
  if (state.phase === 'victory' || state.phase === 'defeat') return 'closed';
  if (!owned) return 'missing';
  if (tileX < 0 || tileZ < 0 || tileX >= state.cols || tileZ >= state.rows) return 'bounds';
  const cell = state.grid[cellIndex(state, tileX, tileZ)] ?? TILE_EMPTY;
  const def = unitById(owned.defId);
  const flying = def.flight || def.placement === 'anywhere';
  if (!flying && cell !== TILE_EMPTY && cell !== TILE_PATH) return 'occupied';
  if (cellTaken(state, tileX, tileZ)) return 'occupied';
  if (state.towers.length + state.marchers.length >= TD.MAX_TOWERS) return 'full';
  if (state.towers.some((tower) => tower.uid === owned.uid) || state.marchers.some((marcher) => marcher.uid === owned.uid)) return 'already';
  if (state.cash < def.deployCost) return 'cash';
  const power = mutationPower(owned.mutation);
  state.cash -= def.deployCost;
  if (!flying && cell === TILE_PATH) {
    const marcher: Marcher = {
      uid: owned.uid,
      defId: def.id,
      mutation: owned.mutation,
      name: def.name,
      tileX,
      tileZ,
      level: 1,
      hp: TD.MARCH_HP,
      maxHp: TD.MARCH_HP,
      baseHp: TD.MARCH_HP,
      damage: def.damage * power.damage * 1.4,
      baseDamage: def.damage * power.damage * 1.4,
      speed: TD.MARCH_SPEED,
      distance: state.pathLength,
      cooldown: 0.2,
      respawn: 0,
      x: 0,
      z: 0,
      facing: 0,
    };
    samplePath(state.waypoints, marcher.distance, scratch);
    marcher.x = scratch.x;
    marcher.z = scratch.z;
    marcher.facing = scratch.facing + Math.PI;
    state.marchers.push(marcher);
    return null;
  }
  if (cell === TILE_EMPTY) state.grid[cellIndex(state, tileX, tileZ)] = TILE_TOWER;
  const damage = def.damage * power.damage;
  const range = def.range * power.range;
  state.towers.push({
    uid: owned.uid,
    defId: def.id,
    mutation: owned.mutation,
    name: def.name,
    tileX,
    tileZ,
    x: (tileX + 0.5) * state.tile,
    z: (tileZ + 0.5) * state.tile,
    damage,
    range,
    fireRate: Math.max(0.2, def.fireRate),
    cooldown: (def.id % 7) * 0.04,
    style: def.style,
    splash: def.splash,
    slow: def.slow,
    level: 1,
    flight: flying,
    baseDamage: damage,
    baseRange: range,
  });
  return null;
}

export function upgradeUnit(state: MatchState, uid: string): 'missing' | 'max' | 'cash' | null {
  const tower = state.towers.find((entry) => entry.uid === uid);
  const marcher = state.marchers.find((entry) => entry.uid === uid);
  const level = tower?.level ?? marcher?.level;
  if (!level) return 'missing';
  if (level >= 3) return 'max';
  const cost = upgradeCost(level);
  if (state.cash < cost) return 'cash';
  state.cash -= cost;
  const next = level + 1;
  if (tower) {
    tower.level = next;
    tower.damage = tower.baseDamage * levelMul(next);
    tower.range = tower.baseRange * (1 + (next - 1) * 0.12);
    return null;
  }
  if (!marcher) return 'missing';
  marcher.level = next;
  marcher.damage = marcher.baseDamage * levelMul(next);
  marcher.maxHp = marcher.baseHp * levelMul(next);
  marcher.hp = marcher.maxHp;
  return null;
}

export function buildableTiles(state: MatchState): Array<{ x: number; z: number }> {
  const tiles: Array<{ x: number; z: number }> = [];
  for (let z = 0; z < state.rows; z += 1) {
    for (let x = 0; x < state.cols; x += 1) {
      if (state.grid[cellIndex(state, x, z)] === TILE_EMPTY) tiles.push({ x, z });
    }
  }
  return tiles;
}

function freeZombie(state: MatchState): Zombie | null {
  for (const zombie of state.zombies) {
    if (!zombie.alive) return zombie;
  }
  return null;
}

function hurt(state: MatchState, zombie: Zombie, amount: number): void {
  if (!zombie.alive || amount <= 0) return;
  zombie.hp -= amount;
  if (zombie.hp <= 0) {
    zombie.alive = false;
    zombie.hp = 0;
    state.cash += zombie.reward;
    state.kills += 1;
  }
}

function inRange(tower: Tower, zombie: Zombie): boolean {
  const dx = zombie.x - tower.x;
  const dz = zombie.z - tower.z;
  return dx * dx + dz * dz <= tower.range * tower.range;
}

function pickFront(state: MatchState, tower: Tower): Zombie | null {
  let best: Zombie | null = null;
  for (const zombie of state.zombies) {
    if (!zombie.alive || !inRange(tower, zombie)) continue;
    if (!best || zombie.distance > best.distance) best = zombie;
  }
  return best;
}

function recordShot(state: MatchState, tower: Tower, target: Zombie): void {
  if (state.shotCount >= state.shots.length) return;
  const shot = state.shots[state.shotCount]!;
  shot.x = tower.x;
  shot.z = tower.z;
  shot.tx = target.x;
  shot.tz = target.z;
  shot.style = tower.style;
  shot.mutation = tower.mutation;
  state.shotCount += 1;
}

function fire(state: MatchState, tower: Tower, target: Zombie): void {
  recordShot(state, tower, target);
  if (tower.style === 'bullet') {
    hurt(state, target, tower.damage);
    return;
  }
  if (tower.style === 'splash') {
    const radius = tower.splash * tower.splash;
    for (const zombie of state.zombies) {
      if (!zombie.alive) continue;
      const dx = zombie.x - target.x;
      const dz = zombie.z - target.z;
      if (dx * dx + dz * dz <= radius) hurt(state, zombie, tower.damage);
    }
    return;
  }
  if (tower.style === 'slow') {
    hurt(state, target, tower.damage);
    if (target.alive) target.slow = Math.max(target.slow, 1.1 + tower.slow * 1.6);
    return;
  }
  if (tower.style === 'burn') {
    hurt(state, target, tower.damage * 0.45);
    if (target.alive) {
      target.burn = Math.max(target.burn, 2.2);
      target.burnDps = Math.max(target.burnDps, tower.damage * 0.65);
    }
    return;
  }
  if (tower.style === 'pierce') {
    let first: Zombie | null = null;
    let second: Zombie | null = null;
    let third: Zombie | null = null;
    for (const zombie of state.zombies) {
      if (!zombie.alive || !inRange(tower, zombie)) continue;
      if (!first || zombie.distance > first.distance) {
        third = second;
        second = first;
        first = zombie;
      } else if (!second || zombie.distance > second.distance) {
        third = second;
        second = zombie;
      } else if (!third || zombie.distance > third.distance) {
        third = zombie;
      }
    }
    if (first) hurt(state, first, tower.damage);
    if (second) hurt(state, second, tower.damage * 0.7);
    if (third) hurt(state, third, tower.damage * 0.5);
    return;
  }
  hurt(state, target, tower.damage);
  const radius = tower.splash * tower.splash;
  let jumps = 0;
  for (const zombie of state.zombies) {
    if (!zombie.alive || zombie === target) continue;
    const dx = zombie.x - target.x;
    const dz = zombie.z - target.z;
    if (dx * dx + dz * dz > radius) continue;
    hurt(state, zombie, tower.damage * 0.65);
    jumps += 1;
    if (jumps >= 2) break;
  }
}

function spawnOne(state: MatchState, wave: WaveDef): boolean {
  const slot = freeZombie(state);
  if (!slot) return false;
  const hp = Math.max(1, Math.round(wave.hp * state.hpScale));
  slot.alive = true;
  slot.kind = wave.kind;
  slot.hp = hp;
  slot.maxHp = hp;
  slot.speed = wave.speed;
  slot.distance = 0;
  slot.reward = wave.reward;
  slot.leak = wave.leak;
  slot.slow = 0;
  slot.burn = 0;
  slot.burnDps = 0;
  samplePath(state.waypoints, 0, scratch);
  slot.x = scratch.x;
  slot.z = scratch.z;
  slot.facing = scratch.facing;
  slot.name = wave.kind === 'boss' ? bossName(state.mode) : '';
  return true;
}

function spawn(state: MatchState, dt: number): void {
  const wave = state.current;
  if (!wave || state.spawnLeft <= 0 || state.phase !== 'combat') return;
  state.spawnTimer -= dt;
  while (state.spawnTimer <= 0 && state.spawnLeft > 0 && state.phase === 'combat') {
    if (!spawnOne(state, wave)) return;
    state.spawnLeft -= 1;
    state.spawnTimer += wave.interval;
  }
}

function moveZombies(state: MatchState, dt: number): void {
  for (const zombie of state.zombies) {
    if (!zombie.alive) continue;
    if (zombie.burn > 0) {
      hurt(state, zombie, zombie.burnDps * dt);
      zombie.burn -= dt;
      if (!zombie.alive) continue;
    }
    const slow = zombie.slow > 0;
    if (slow) zombie.slow -= dt;
    zombie.distance += zombie.speed * (slow ? TD.SLOW_FACTOR : 1) * dt;
    if (zombie.distance >= state.pathLength) {
      zombie.alive = false;
      state.leaked += 1;
      continue;
    }
    samplePath(state.waypoints, zombie.distance, scratch);
    zombie.x = scratch.x;
    zombie.z = scratch.z;
    zombie.facing = scratch.facing;
  }
}

function shoot(state: MatchState, dt: number): void {
  if (state.phase !== 'combat') return;
  for (const tower of state.towers) {
    tower.cooldown -= dt;
    if (tower.cooldown > 0) continue;
    const target = pickFront(state, tower);
    if (!target) continue;
    tower.cooldown = 1 / tower.fireRate;
    fire(state, tower, target);
  }
}

function aliveCount(state: MatchState): number {
  let count = 0;
  for (const zombie of state.zombies) if (zombie.alive) count += 1;
  return count;
}

function stepMarchers(state: MatchState, dt: number): void {
  for (const marcher of state.marchers) {
    if (marcher.respawn > 0) {
      marcher.respawn -= dt;
      if (marcher.respawn <= 0) {
        marcher.respawn = 0;
        marcher.hp = marcher.maxHp;
        marcher.distance = state.pathLength;
      }
      continue;
    }
    let prey: Zombie | null = null;
    let gap = 1.5;
    for (const zombie of state.zombies) {
      if (!zombie.alive) continue;
      const along = marcher.distance - zombie.distance;
      if (along < 0 || along > gap) continue;
      prey = zombie;
      gap = along;
    }
    if (prey) {
      marcher.cooldown -= dt;
      if (marcher.cooldown <= 0) {
        hurt(state, prey, marcher.damage);
        marcher.cooldown = 0.42;
      }
      marcher.hp -= 12 * dt;
      if (marcher.hp <= 0) {
        marcher.hp = 0;
        marcher.respawn = 3.5;
        continue;
      }
    } else if (state.phase === 'combat') {
      marcher.distance = Math.max(0, marcher.distance - marcher.speed * dt);
      if (marcher.distance <= 0.25) marcher.distance = state.pathLength;
    }
    samplePath(state.waypoints, marcher.distance, scratch);
    marcher.x = scratch.x;
    marcher.z = scratch.z;
    marcher.facing = scratch.facing + Math.PI;
  }
}

function clearWave(state: MatchState): void {
  state.wavesCleared += 1;
  state.waveIndex += 1;
  state.current = null;
  state.spawnLeft = 0;
  const next = waveAt(state.mode, state.waveIndex);
  state.phase = next ? 'build' : 'victory';
}

export function stepMatch(state: MatchState, dt: number): void {
  const step = Math.min(Math.max(dt, 0), 0.1);
  if (step === 0 || state.phase === 'victory' || state.phase === 'defeat') return;
  state.time += step;
  state.shotCount = 0;
  state.swordCooldown = Math.max(0, state.swordCooldown - step);
  kickBall(state.ball, state.heroX, state.heroZ);
  stepBall(state.ball, step, 0.7, state.cols * state.tile - 0.7, 0.7, state.rows * state.tile - 0.7);
  stepMarchers(state, step);
  if (state.phase !== 'combat') return;
  spawn(state, step);
  if (state.phase !== 'combat') return;
  moveZombies(state, step);
  if (state.phase !== 'combat') return;
  shoot(state, step);
  if (state.phase === 'combat' && state.spawnLeft <= 0 && aliveCount(state) === 0) clearWave(state);
}

export function aliveZombies(state: MatchState): number {
  return aliveCount(state);
}

export function activeBoss(state: MatchState): Zombie | null {
  for (const zombie of state.zombies) {
    if (zombie.alive && zombie.kind === 'boss') return zombie;
  }
  return null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** The hero walks the field. Fighters and the hero have no health to lose. */
export function moveHero(state: MatchState, moveX: number, moveZ: number, dt: number): void {
  if (state.phase === 'victory' || state.phase === 'defeat') return;
  const length = Math.hypot(moveX, moveZ);
  if (length === 0) return;
  const step = Math.min(Math.max(dt, 0), 0.1);
  const speed = TD.HERO_SPEED * step;
  state.heroX = clamp(state.heroX + (moveX / length) * speed, 0.4, state.cols * state.tile - 0.4);
  state.heroZ = clamp(state.heroZ + (moveZ / length) * speed, 0.4, state.rows * state.tile - 0.4);
  state.heroFacing = Math.atan2(moveX, moveZ);
}

export function faceHero(state: MatchState, x: number, z: number): void {
  state.heroFacing = Math.atan2(x - state.heroX, z - state.heroZ);
}

function recordHeroShot(state: MatchState, tx: number, tz: number): void {
  if (state.shotCount >= state.shots.length) return;
  const shot = state.shots[state.shotCount]!;
  shot.x = state.heroX;
  shot.z = state.heroZ;
  shot.tx = tx;
  shot.tz = tz;
  shot.style = 'bullet';
  shot.mutation = 'normal';
  state.shotCount += 1;
}

/** Returns how many zombies the attack hit. -1 means the weapon is still cooling down. */
export function strikeHero(state: MatchState, weaponId: WeaponId, level: number): number {
  if (state.phase === 'victory' || state.phase === 'defeat') return -1;
  if (state.swordCooldown > 0) return -1;
  const weapon = weaponById(weaponId);
  const power = weaponPower(Math.max(1, level));
  state.swordCooldown = weapon.cooldown;
  const range2 = weapon.range * weapon.range;
  if (weapon.kind === 'hole') {
    let hits = 0;
    for (const zombie of state.zombies) {
      if (!zombie.alive) continue;
      const dx = zombie.x - state.heroX;
      const dz = zombie.z - state.heroZ;
      if (dx * dx + dz * dz > range2) continue;
      hurt(state, zombie, zombie.hp);
      hits += 1;
    }
    return hits;
  }
  if (weapon.kind === 'melee') {
    let hits = 0;
    for (const zombie of state.zombies) {
      if (!zombie.alive) continue;
      const dx = zombie.x - state.heroX;
      const dz = zombie.z - state.heroZ;
      if (dx * dx + dz * dz > range2) continue;
      hurt(state, zombie, weapon.damage * power);
      hits += 1;
    }
    return hits;
  }
  const targets: Zombie[] = [];
  for (const zombie of state.zombies) {
    if (!zombie.alive) continue;
    const dx = zombie.x - state.heroX;
    const dz = zombie.z - state.heroZ;
    if (dx * dx + dz * dz > range2) continue;
    targets.push(zombie);
  }
  targets.sort((a, b) => {
    const da = (a.x - state.heroX) ** 2 + (a.z - state.heroZ) ** 2;
    const db = (b.x - state.heroX) ** 2 + (b.z - state.heroZ) ** 2;
    return da - db;
  });
  const count = Math.min(weapon.pellets, targets.length);
  for (let i = 0; i < count; i += 1) {
    const target = targets[i]!;
    hurt(state, target, weapon.damage * power);
    recordHeroShot(state, target.x, target.z);
  }
  return count;
}

export function swingSword(state: MatchState): number {
  return strikeHero(state, 'sword', 1);
}
