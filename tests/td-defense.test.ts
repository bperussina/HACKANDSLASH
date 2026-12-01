import { describe, expect, it } from 'vitest';
import { TD } from '../src/core/Constants.ts';
import { CATALOG, HELICOPTER_ID, lookKey, PLANE_ID, STARTER_IDS, unitById } from '../src/td/catalog.ts';
import {
  activeBoss,
  aliveZombies,
  buildableTiles,
  createMatch,
  placeTower,
  sendWave,
  stepMatch,
  strikeHero,
  swingSword,
  TILE_PATH,
  upgradeScale,
  upgradeUnit,
} from '../src/td/match.ts';
import { kickBall, stepBall } from '../src/td/ball.ts';
import { buildSnake, MAP_ORDER, mapById, plannedWaves, waveAt } from '../src/td/maps.ts';
import {
  applyPayout,
  freshProfile,
  loadProfile,
  pickRoll,
  runPayout,
  saveProfile,
  tryBuyWeapon,
  tryRoll,
} from '../src/td/profile.ts';
import { weaponCost } from '../src/td/weapons.ts';

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('fighter roster', () => {
  it('has 2000 fighters with different names and looks', () => {
    expect(CATALOG).toHaveLength(TD.UNIT_COUNT);
    expect(TD.UNIT_COUNT).toBeGreaterThanOrEqual(2000);
    const names = new Set<string>();
    const looks = new Set<string>();
    for (const unit of CATALOG) {
      names.add(unit.name);
      looks.add(lookKey(unit.look));
      expect(unit.damage).toBeGreaterThan(0);
      expect(unit.range).toBeGreaterThan(0);
      expect(unit.deployCost).toBeGreaterThan(0);
    }
    expect(names.size).toBe(TD.UNIT_COUNT);
    expect(looks.size).toBe(TD.UNIT_COUNT);
  });

  it('starts the first match with one fighter', () => {
    expect(STARTER_IDS).toHaveLength(1);
    expect(freshProfile().owned).toHaveLength(1);
    expect(unitById(STARTER_IDS[0]).damage).toBeGreaterThan(0);
  });
});

describe('rolls', () => {
  it('reads mutation bands off one roll', () => {
    expect(pickRoll(() => 0, { sinceGold: 0, sinceGalaxy: 0 }).mutation).toBe('galaxy');
    expect(pickRoll(() => 0.01, { sinceGold: 0, sinceGalaxy: 0 }).mutation).toBe('gold');
    expect(pickRoll(() => 0.5, { sinceGold: 0, sinceGalaxy: 0 }).mutation).toBe('normal');
  });

  it('guarantees gold and galaxy after a dry streak', () => {
    const gold = pickRoll(() => 0.9, { sinceGold: TD.PITY_GOLD - 1, sinceGalaxy: 0 });
    expect(gold.mutation).toBe('gold');
    expect(gold.pity.sinceGold).toBe(0);
    const galaxy = pickRoll(() => 0.9, { sinceGold: 0, sinceGalaxy: TD.PITY_GALAXY - 1 });
    expect(galaxy.mutation).toBe('galaxy');
    expect(galaxy.pity.sinceGalaxy).toBe(0);
  });

  it('spends $100 and refuses a broke roll', () => {
    const start = freshProfile();
    const rolled = tryRoll(start, mulberry32(3));
    expect(rolled.ok).toBe(true);
    if (!rolled.ok) return;
    expect(rolled.profile.bank).toBe(TD.STARTING_BANK - TD.ROLL_COST);
    expect(rolled.profile.owned).toHaveLength(start.owned.length + 1);
    expect(start.bank).toBe(TD.STARTING_BANK);
    const broke = tryRoll({ ...rolled.profile, bank: TD.ROLL_COST - 1 }, () => 0);
    expect(broke.ok).toBe(false);
    expect(broke.profile.bank).toBe(TD.ROLL_COST - 1);
  });

  it('is deterministic for a seed', () => {
    const a = pickRoll(mulberry32(11), { sinceGold: 0, sinceGalaxy: 0 });
    const b = pickRoll(mulberry32(11), { sinceGold: 0, sinceGalaxy: 0 });
    expect(a).toEqual(b);
  });
});

describe('pay', () => {
  it('pays $200 for the easy clear and more when it is harder', () => {
    expect(runPayout('easy', 8, true, false)).toBe(TD.REWARD_EASY);
    expect(runPayout('medium', 8, true, false)).toBe(TD.REWARD_MEDIUM);
    expect(runPayout('hard', 12, true, false)).toBe(TD.REWARD_HARD);
    expect(runPayout('nightmare', 16, true, false)).toBe(TD.REWARD_NIGHTMARE);
    expect(TD.REWARD_EASY).toBe(200);
    expect(TD.REWARD_MEDIUM).toBeGreaterThan(TD.REWARD_EASY);
    expect(TD.REWARD_HARD).toBeGreaterThan(TD.REWARD_MEDIUM);
    expect(TD.REWARD_NIGHTMARE).toBeGreaterThan(TD.REWARD_HARD);
  });

  it('pays nothing for an abandoned story map', () => {
    expect(runPayout('easy', 3, false, false)).toBe(0);
    expect(runPayout('nightmare', 10, false, true)).toBe(0);
  });

  it('pays endless by finished waves, including a loss', () => {
    expect(runPayout('endless', 0, false, false)).toBe(0);
    expect(runPayout('endless', 5, false, false)).toBe(200);
    expect(runPayout('endless', 25, false, true)).toBe(1000);
    const profile = applyPayout(freshProfile(), 'endless', 200, 5, false);
    expect(profile.bestEndless).toBe(5);
    expect(profile.bank).toBe(TD.STARTING_BANK + 200);
  });
});

describe('maps', () => {
  it('gives every mode a walkable road and grass to build on', () => {
    for (const id of MAP_ORDER) {
      const map = mapById(id);
      const path = buildSnake(map.cols, map.rows);
      const seen = new Set<string>();
      expect(path.length).toBeGreaterThan(12);
      for (let i = 0; i < path.length; i += 1) {
        const tile = path[i]!;
        expect(tile[0]).toBeGreaterThanOrEqual(0);
        expect(tile[0]).toBeLessThan(map.cols);
        expect(tile[1]).toBeGreaterThanOrEqual(0);
        expect(tile[1]).toBeLessThan(map.rows);
        const key = `${tile[0]},${tile[1]}`;
        expect(seen.has(key)).toBe(false);
        seen.add(key);
        if (i === 0) continue;
        const prev = path[i - 1]!;
        expect(Math.abs(prev[0] - tile[0]) + Math.abs(prev[1] - tile[1])).toBe(1);
      }
      expect(map.cols * map.rows - path.length).toBeGreaterThan(8);
    }
  });

  it('makes later maps meaner and never ends endless', () => {
    const easy = waveAt('easy', 0);
    const medium = waveAt('medium', 0);
    const hard = waveAt('hard', 0);
    const nightmare = waveAt('nightmare', 0);
    expect(easy && medium && hard && nightmare && medium.hp).toBeGreaterThan(easy.hp);
    expect(hard.hp).toBeGreaterThan(medium.hp);
    expect(nightmare.hp).toBeGreaterThan(hard.hp);
    expect(waveAt('easy', plannedWaves('easy') ?? 0)).toBeNull();
    for (const id of ['easy', 'medium', 'hard', 'nightmare'] as const) {
      expect(waveAt(id, (plannedWaves(id) ?? 1) - 1)?.kind).toBe('boss');
    }
    expect(waveAt('endless', 4)?.kind).toBe('boss');
    expect(plannedWaves('endless')).toBeNull();
    const early = waveAt('endless', 0);
    const later = waveAt('endless', 20);
    expect(later && early && later.hp).toBeGreaterThan(early.hp);
    expect(waveAt('endless', 200)).not.toBeNull();
  });
});

describe('match', () => {
  it('sends a road fighter marching and still rejects a broke or duplicate placement', () => {
    const state = createMatch('easy', 1);
    const owned = freshProfile().owned[0]!;
    const road = state.waypoints[0]!;
    const tileX = Math.floor(road.x / state.tile);
    const tileZ = Math.floor(road.z / state.tile);
    expect(state.grid[tileZ * state.cols + tileX]).toBe(TILE_PATH);
    expect(placeTower(state, owned, tileX, tileZ)).toBeNull();
    expect(state.marchers).toHaveLength(1);
    expect(state.marchers[0]?.hp).toBeGreaterThan(0);
    expect(state.grid[tileZ * state.cols + tileX]).toBe(TILE_PATH);
    expect(placeTower(state, owned, tileX, tileZ)).toBe('occupied');
    const spot = buildableTiles(state)[0]!;
    expect(placeTower(state, owned, spot.x, spot.z)).toBe('already');
    const other = { uid: 'other', defId: owned.defId, mutation: 'normal' as const };
    state.cash = 0;
    expect(placeTower(state, other, spot.x, spot.z)).toBe('cash');
    state.cash = 9999;
    expect(placeTower(state, other, spot.x, spot.z)).toBeNull();
    expect(placeTower(state, other, spot.x + 1, spot.z)).toBe('already');
  });

  it('lets a zombie reach the truck without ending the run', () => {
    const state = createMatch('easy', 1);
    const spot = buildableTiles(state)[0]!;
    state.cash = 9999;
    expect(placeTower(state, freshProfile().owned[0], spot.x, spot.z)).toBeNull();
    state.towers[0]!.damage = 0;
    expect(sendWave(state)).toBe(true);
    let guard = 0;
    while (state.leaked === 0 && guard < 20000) {
      stepMatch(state, 1 / 60);
      guard += 1;
    }
    expect(state.leaked).toBeGreaterThan(0);
    expect(state.phase).not.toBe('defeat');
    expect(state.lives).toBe(state.maxLives);
    expect(state.towers).toHaveLength(1);
    expect(guard).toBeGreaterThan(10);
  });

  it('lets the starter wipe a wave before anyone leaks', () => {
    const state = createMatch('easy', 1);
    state.cash = 99999;
    const spot = buildableTiles(state)[3]!;
    expect(placeTower(state, freshProfile().owned[0], spot.x, spot.z)).toBeNull();
    const tower = state.towers[0]!;
    tower.damage = 800;
    tower.range = 80;
    tower.fireRate = 12;
    sendWave(state);
    let guard = 0;
    while (state.wavesCleared < 1 && state.phase !== 'defeat' && guard < 20000) {
      stepMatch(state, 1 / 60);
      guard += 1;
    }
    expect(state.wavesCleared).toBe(1);
    expect(state.lives).toBe(state.maxLives);
    expect(state.kills).toBeGreaterThan(0);
  });

  it('clears a story map and keeps endless going', () => {
    const story = armed('easy');
    let guard = 0;
    while (story.phase !== 'victory' && story.phase !== 'defeat' && guard < 40000) {
      if (story.phase === 'build') sendWave(story);
      stepMatch(story, 1 / 60);
      guard += 1;
    }
    expect(story.phase).toBe('victory');
    expect(story.wavesCleared).toBe(plannedWaves('easy'));

    const endless = armed('endless');
    guard = 0;
    while (endless.wavesCleared < 3 && endless.phase !== 'defeat' && guard < 40000) {
      if (endless.phase === 'build') sendWave(endless);
      stepMatch(endless, 1 / 60);
      guard += 1;
    }
    expect(endless.phase).not.toBe('victory');
    expect(endless.wavesCleared).toBeGreaterThanOrEqual(3);
  });

  it('makes a bigger crew face tougher zombies and start with more match money', () => {
    const solo = createMatch('hard', 1);
    const crew = createMatch('hard', 4);
    expect(crew.cash).toBeGreaterThan(solo.cash);
    expect(crew.players).toBe(4);
    sendWave(solo);
    sendWave(crew);
    for (let i = 0; i < 90; i += 1) {
      stepMatch(solo, 1 / 60);
      stepMatch(crew, 1 / 60);
    }
    const soloHp = firstHp(solo);
    const crewHp = firstHp(crew);
    expect(crewHp).toBeGreaterThan(soloHp);
    expect(aliveZombies(solo)).toBeGreaterThan(0);
  });

  it('cuts zombie health with the sword and leaves the fighter standing', () => {
    const state = createMatch('easy', 1);
    const spot = buildableTiles(state)[2]!;
    state.cash = 9999;
    expect(placeTower(state, freshProfile().owned[0], spot.x, spot.z)).toBeNull();
    state.towers[0]!.damage = 0;
    sendWave(state);
    let guard = 0;
    while (aliveZombies(state) === 0 && guard < 400) {
      stepMatch(state, 1 / 60);
      guard += 1;
    }
    const zombie = state.zombies.find((entry) => entry.alive);
    expect(zombie).toBeTruthy();
    if (!zombie) return;
    state.heroX = zombie.x;
    state.heroZ = zombie.z - 0.3;
    state.heroFacing = Math.atan2(zombie.x - state.heroX, zombie.z - state.heroZ);
    const before = zombie.hp;
    expect(swingSword(state)).toBeGreaterThan(0);
    expect(zombie.hp).toBeLessThan(before);
    expect(swingSword(state)).toBe(-1);
    expect(state.towers).toHaveLength(1);
    expect(state.phase).not.toBe('defeat');
  });

  it('puts a named boss on the last easy wave', () => {
    const state = createMatch('easy', 1);
    state.waveIndex = (plannedWaves('easy') ?? 1) - 1;
    expect(sendWave(state)).toBe(true);
    for (let i = 0; i < 40; i += 1) stepMatch(state, 1 / 60);
    const boss = activeBoss(state);
    expect(boss?.kind).toBe('boss');
    expect(boss?.name.length).toBeGreaterThan(0);
    expect(boss?.maxHp).toBeGreaterThan(100);
  });
});

describe('save', () => {
  it('round-trips a profile and drops junk', () => {
    const storage = memory();
    const profile = freshProfile();
    profile.bank = 640;
    profile.bestEndless = 9;
    saveProfile(profile, storage);
    const loaded = loadProfile(storage);
    expect(loaded.bank).toBe(640);
    expect(loaded.bestEndless).toBe(9);
    expect(loaded.owned).toHaveLength(profile.owned.length);
    storage.setItem('hackandslash.zombie-truck.v3', '{');
    expect(loadProfile(storage).bank).toBe(TD.STARTING_BANK);
  });
});

describe('beach armory', () => {
  it('sells a spiked bat, then charges more for the next gun', () => {
    const start = freshProfile();
    const first = weaponCost('bat', start.weaponBuys, 0);
    const bought = tryBuyWeapon(start, 'bat');
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    expect(bought.profile.equipped).toBe('bat');
    expect(bought.profile.weapons).toContain('bat');
    expect(weaponCost('pistol', bought.profile.weaponBuys, 0)).toBeGreaterThan(weaponCost('pistol', 0, 0));
    expect(weaponCost('bat', bought.profile.weaponBuys, 1)).toBeGreaterThan(first);
    expect(weaponCost('blackhole', bought.profile.weaponBuys, 0)).toBeGreaterThan(weaponCost('minigun', bought.profile.weaponBuys, 0));
  });

  it('lets the epic helicopter and legendary plane land on the road', () => {
    expect(unitById(HELICOPTER_ID).rarity).toBe('epic');
    expect(unitById(PLANE_ID).rarity).toBe('legendary');
    const state = createMatch('easy', 1);
    state.cash = 9999;
    const road = state.waypoints[2]!;
    const tileX = Math.floor(road.x / state.tile);
    const tileZ = Math.floor(road.z / state.tile);
    expect(placeTower(state, { uid: 'heli', defId: HELICOPTER_ID, mutation: 'gold' }, tileX, tileZ)).toBeNull();
    expect(state.towers[0]?.flight).toBe(true);
    expect(state.grid[tileZ * state.cols + tileX]).toBe(TILE_PATH);
    const grass = buildableTiles(state)[0]!;
    expect(placeTower(state, { uid: 'plane', defId: PLANE_ID, mutation: 'galaxy' }, grass.x, grass.z)).toBeNull();
    expect(state.towers[1]?.flight).toBe(true);
  });

  it('marches a road fighter into a zombie and keeps the fighter after a knockdown', () => {
    const state = createMatch('easy', 1);
    state.cash = 9999;
    const road = state.waypoints[4]!;
    const tileX = Math.floor(road.x / state.tile);
    const tileZ = Math.floor(road.z / state.tile);
    expect(placeTower(state, freshProfile().owned[0], tileX, tileZ)).toBeNull();
    sendWave(state);
    let guard = 0;
    while (aliveZombies(state) === 0 && guard < 400) {
      stepMatch(state, 1 / 60);
      guard += 1;
    }
    const zombie = state.zombies.find((entry) => entry.alive);
    const marcher = state.marchers[0];
    expect(zombie && marcher).toBeTruthy();
    if (!zombie || !marcher) return;
    zombie.speed = 0;
    zombie.hp = 400;
    marcher.distance = zombie.distance + 0.4;
    marcher.cooldown = 0;
    const before = zombie.hp;
    stepMatch(state, 1 / 60);
    expect(zombie.hp).toBeLessThan(before);
    expect(marcher.hp).toBeLessThan(marcher.maxHp);
    marcher.hp = 1;
    marcher.distance = zombie.distance + 0.4;
    stepMatch(state, 0.1);
    expect(state.marchers).toHaveLength(1);
    expect(marcher.respawn).toBeGreaterThan(0);
  });

  it('upgrades a fighter to hit harder and stops at level 3', () => {
    const state = createMatch('easy', 1);
    state.cash = 9999;
    const spot = buildableTiles(state)[1]!;
    expect(placeTower(state, freshProfile().owned[0], spot.x, spot.z)).toBeNull();
    const before = state.towers[0]!.damage;
    expect(upgradeUnit(state, state.towers[0]!.uid)).toBeNull();
    expect(state.towers[0]?.level).toBe(2);
    expect(state.towers[0]?.damage).toBeGreaterThan(before);
    expect(upgradeUnit(state, state.towers[0]!.uid)).toBeNull();
    expect(upgradeScale(1)).toBe(1);
    expect(upgradeScale(state.towers[0]!.level)).toBe(TD.UPGRADE_SIZE * TD.UPGRADE_SIZE);
    expect(upgradeScale(2)).toBe(TD.UPGRADE_SIZE);
    expect(upgradeUnit(state, state.towers[0]!.uid)).toBe('max');
  });

  it('kicks the beach ball when you walk into it', () => {
    const ball = { x: 1, z: 1, vx: 0, vz: 0 };
    expect(kickBall(ball, 1.4, 1)).toBe(true);
    expect(Math.hypot(ball.vx, ball.vz)).toBeGreaterThan(1);
    const before = ball.x;
    stepBall(ball, 0.1, -10, 10, -10, 10);
    expect(ball.x).not.toBe(before);
  });

  it('erases nearby zombies with the admin black hole gun', () => {
    const state = createMatch('easy', 1);
    sendWave(state);
    let guard = 0;
    while (aliveZombies(state) === 0 && guard < 400) {
      stepMatch(state, 1 / 60);
      guard += 1;
    }
    const zombie = state.zombies.find((entry) => entry.alive);
    expect(zombie).toBeTruthy();
    if (!zombie) return;
    state.heroX = zombie.x;
    state.heroZ = zombie.z;
    expect(strikeHero(state, 'blackhole', 1)).toBeGreaterThan(0);
    expect(zombie.alive).toBe(false);
  });
});

function armed(mode: 'easy' | 'endless') {
  const state = createMatch(mode, 1);
  state.cash = 99999;
  const owned = freshProfile().owned;
  let placed = 0;
  for (const tile of buildableTiles(state)) {
    if (placed >= owned.length) break;
    if (placeTower(state, owned[placed], tile.x, tile.z)) continue;
    const tower = state.towers[state.towers.length - 1]!;
    tower.damage = 900;
    tower.range = 100;
    tower.fireRate = 20;
    tower.cooldown = 0;
    placed += 1;
  }
  return state;
}

function firstHp(state: ReturnType<typeof createMatch>): number {
  for (const zombie of state.zombies) {
    if (zombie.alive) return zombie.maxHp;
  }
  return 0;
}

function memory(): { getItem(key: string): string | null; setItem(key: string, value: string): void } {
  const box = new Map<string, string>();
  return {
    getItem: (key) => box.get(key) ?? null,
    setItem: (key, value) => {
      box.set(key, value);
    },
  };
}
