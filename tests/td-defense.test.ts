import { describe, expect, it } from 'vitest';
import { TD } from '../src/core/Constants.ts';
import { CATALOG, lookKey, STARTER_IDS, unitById } from '../src/td/catalog.ts';
import {
  aliveZombies,
  buildableTiles,
  createMatch,
  placeTower,
  sendWave,
  stepMatch,
  TILE_PATH,
} from '../src/td/match.ts';
import { buildSnake, MAP_ORDER, mapById, plannedWaves, waveAt } from '../src/td/maps.ts';
import {
  applyPayout,
  freshProfile,
  loadProfile,
  pickRoll,
  runPayout,
  saveProfile,
  tryRoll,
} from '../src/td/profile.ts';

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

  it('gives the first match six different starter jobs', () => {
    const roles = STARTER_IDS.map((id) => unitById(id).role);
    expect(new Set(roles).size).toBe(STARTER_IDS.length);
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
    expect(TD.REWARD_FARM).toBe(200);
    expect(runPayout('farm', 8, true, false)).toBe(200);
    expect(runPayout('city', 12, true, false)).toBe(500);
    expect(runPayout('hospital', 16, true, false)).toBe(1000);
    expect(runPayout('city', 12, true, false)).toBeGreaterThan(runPayout('farm', 8, true, false));
    expect(runPayout('hospital', 16, true, false)).toBeGreaterThan(runPayout('city', 12, true, false));
  });

  it('pays nothing for a lost or abandoned story map', () => {
    expect(runPayout('farm', 3, false, false)).toBe(0);
    expect(runPayout('hospital', 10, false, true)).toBe(0);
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
    const farm = waveAt('farm', 0);
    const city = waveAt('city', 0);
    const hospital = waveAt('hospital', 0);
    expect(farm && city && hospital && city.hp).toBeGreaterThan(farm?.hp ?? 0);
    expect(hospital?.hp).toBeGreaterThan(city?.hp ?? 0);
    expect(waveAt('farm', plannedWaves('farm') ?? 0)).toBeNull();
    expect(plannedWaves('endless')).toBeNull();
    const early = waveAt('endless', 0);
    const later = waveAt('endless', 20);
    expect(later && early && later.hp).toBeGreaterThan(early.hp);
    expect(waveAt('endless', 200)).not.toBeNull();
  });
});

describe('match', () => {
  it('rejects a fighter on the road, a duplicate, and a broke placement', () => {
    const state = createMatch('farm', 1);
    const owned = freshProfile().owned[0]!;
    const road = state.waypoints[0]!;
    const tileX = Math.floor(road.x / state.tile);
    const tileZ = Math.floor(road.z / state.tile);
    expect(state.grid[tileZ * state.cols + tileX]).toBe(TILE_PATH);
    expect(placeTower(state, owned, tileX, tileZ)).toBe('road');
    const spot = buildableTiles(state)[0]!;
    state.cash = 0;
    expect(placeTower(state, owned, spot.x, spot.z)).toBe('cash');
    state.cash = 9999;
    expect(placeTower(state, owned, spot.x, spot.z)).toBeNull();
    expect(placeTower(state, owned, spot.x + 1, spot.z)).toBe('already');
  });

  it('spawns at the gate and takes a life at the truck', () => {
    const state = createMatch('farm', 1);
    const lives = state.lives;
    expect(sendWave(state)).toBe(true);
    let guard = 0;
    while (state.leaked === 0 && guard < 20000) {
      stepMatch(state, 1 / 60);
      guard += 1;
    }
    expect(state.leaked).toBeGreaterThan(0);
    expect(state.lives).toBe(lives - 1);
    expect(guard).toBeGreaterThan(10);
  });

  it('lets placed fighters wipe a wave before anyone leaks', () => {
    const state = createMatch('farm', 1);
    state.cash = 99999;
    const owned = freshProfile().owned;
    let placed = 0;
    for (const tile of buildableTiles(state)) {
      if (placed >= 4) break;
      if (placeTower(state, owned[placed], tile.x, tile.z)) continue;
      const tower = state.towers[state.towers.length - 1]!;
      tower.damage = 800;
      tower.range = 80;
      tower.fireRate = 12;
      placed += 1;
    }
    expect(placed).toBe(4);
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
    const story = armed('farm');
    let guard = 0;
    while (story.phase !== 'victory' && story.phase !== 'defeat' && guard < 40000) {
      if (story.phase === 'build') sendWave(story);
      stepMatch(story, 1 / 60);
      guard += 1;
    }
    expect(story.phase).toBe('victory');
    expect(story.wavesCleared).toBe(plannedWaves('farm'));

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
    const solo = createMatch('city', 1);
    const crew = createMatch('city', 4);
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

  it('ends the run when the truck hits zero', () => {
    const state = createMatch('farm', 1);
    state.lives = 1;
    sendWave(state);
    let guard = 0;
    while (state.phase !== 'defeat' && guard < 20000) {
      stepMatch(state, 1 / 60);
      guard += 1;
    }
    expect(state.phase).toBe('defeat');
    expect(state.lives).toBe(0);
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
    storage.setItem('hackandslash.zombie-truck.v1', '{');
    expect(loadProfile(storage).bank).toBe(TD.STARTING_BANK);
  });
});

function armed(mode: 'farm' | 'endless') {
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
