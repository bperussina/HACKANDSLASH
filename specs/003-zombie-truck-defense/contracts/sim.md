# Contract: Zombie Truck Defense simulation

Headless. No renderer.

## Roster

- `CATALOG.length >= 2000`
- Names are unique
- `body|head|weapon|hat` is unique

## `pickRoll(rng, pity)`

- One random draw in `[0, 0.005)` is Galaxy
- One draw in `[0.005, 0.030)` is Gold
- Otherwise Normal, unless pity says otherwise
- `sinceGold + 1 >= 40` forces at least Gold
- `sinceGalaxy + 1 >= 160` forces Galaxy
- Galaxy pity wins if both are due

## `tryRoll(profile, rng)`

- Bank below $100 returns the same profile and `ok: false`
- Otherwise bank drops by $100, owned grows by one, pity updates

## `runPayout(mode, wavesCleared, won, bailed)`

- Easy win: 200. Medium win: 350. Hard win: 500. Nightmare win: 1,000.
- City win: 500
- Hospital win: 1000
- Story loss or bail: 0
- Endless: `40 * wavesCleared` whether the truck fell or the player left

## `createMatch` / `placeTower` / `sendWave` / `stepMatch`

- Road tiles reject placement
- A copy cannot be placed twice
- Placement spends match money
- Zombies spawn at distance 0 and follow the waypoint length
- Reaching the end removes that zombie and counts a leak. It does not damage fighters or the player, and it does not set defeat.
- A sword swing hurts living zombies within reach and starts a cooldown. Fighters have no health.
- A story map with no further wave sets phase `victory`
- Endless always has a next wave
- More players raise spawned health and starting match money
