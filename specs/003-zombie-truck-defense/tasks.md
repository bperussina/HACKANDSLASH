# Tasks: Zombie Truck Defense

**Input**: Design documents from `/specs/003-zombie-truck-defense/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/sim.md

## Phase 1: Setup

- [x] T001 Add `TD` balance numbers to `src/core/Constants.ts`
- [x] T002 Add the title chooser in `src/boot.ts` and point `src/main.ts` at it

## Phase 2: Foundation

- [x] T003 Build the 2,000-fighter roster in `src/td/catalog.ts`
- [x] T004 Build roads, story waves, and the endless curve in `src/td/maps.ts`
- [x] T005 Build rolls, pity, payouts, and save/load in `src/td/profile.ts`
- [x] T006 Build placement, zombies, and waves in `src/td/match.ts`
- [x] T007 Cover roster, rolls, payouts, and matches in `tests/td-defense.test.ts`

## Phase 3: User Story 1 — Stop the zombies

- [x] T008 [US1] Draw the road, gate, truck, and instanced zombies in `src/td/meshes.ts`
- [x] T009 [US1] Place owned fighters and step the match from `src/td/TdGame.ts`
- [x] T010 [US1] Show truck strength, match money, and the fighter tray in `src/td/ui.ts`

## Phase 4: User Story 2 — Fill the truck

- [x] T011 [US2] Build the yard truck and the hop-in crew in `src/td/TdGame.ts`
- [x] T012 [US2] Add the player-count and destination panel in `src/td/ui.ts`

## Phase 5: User Story 3 — Pay and endless

- [x] T013 [US3] Award bank money from `runPayout` when a run ends
- [x] T014 [US3] Keep Endless Highway generating waves until the truck falls

## Phase 6: User Story 4 — Rolls

- [x] T015 [US4] Spend $100, reveal Normal / Gold / Galaxy, and show pity bars
- [x] T016 [US4] Mark Gold and Galaxy fighters in the tray and on the field

## Phase 7: User Story 5 — The roster

- [x] T017 [US5] Page all 2,000 fighters and preview the clicked one on the pedestal

## Phase 8: Polish

- [x] T018 Dispose match geometries when a run ends and the renderer when the mode exits
- [x] T019 Keep The Demolisher launch path on the title
