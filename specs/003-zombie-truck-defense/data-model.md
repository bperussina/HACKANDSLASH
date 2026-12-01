# Data Model: Zombie Truck Defense

## Fighter definition

| Field | Notes |
| --- | --- |
| id | 0–1999 |
| name | Unique rank + first + last |
| role | One of 16 jobs (rifle, cannon, frost, and so on) |
| style | bullet, splash, slow, pierce, burn, or chain |
| damage, range, fireRate, deployCost | Jittered from the job so neighbors are not copies |
| look | body 0–9, head 0–7, weapon 0–4, hat 0–4, plus paint, bulk, height |

The tuple `(body, head, weapon, hat)` is unique across the roster.

## Owned fighter

| Field | Notes |
| --- | --- |
| uid | `starter-n` or `roll-n` |
| defId | Roster id |
| mutation | `normal`, `gold`, or `galaxy` |

Copies are separate. Each copy can be placed once per match.

## Profile

| Field | Notes |
| --- | --- |
| bank | Saved money. Starts at $500 |
| owned | Starters plus rolls |
| pity.sinceGold | Rolls since a Gold or Galaxy. Gold is forced at 40 |
| pity.sinceGalaxy | Rolls since a Galaxy. Galaxy is forced at 160 |
| rolls, wins, bestEndless, nextUid | Stats and the next roll id |

## Match

| Field | Notes |
| --- | --- |
| mode | easy, medium, hard, nightmare, endless |
| players | 1–4 |
| lives, cash | Truck strength and match money |
| phase | build, combat, victory, defeat |
| waveIndex, wavesCleared | Endless never reaches victory by running out of waves |
| grid | empty, road, or tower |
| towers | Placed copies with mutated stats |
| zombies | Pooled slots. Position is distance along the road |

## Payout

| Ending | Bank change |
| --- | --- |
| Easy clear | +$200 |
| Medium clear | +$350 |
| Hard clear | +$500 |
| Nightmare clear | +$1,000 |
| Abandoned story map | +$0 |
| Endless, N waves finished | +$40 × N |

Match money is discarded.
