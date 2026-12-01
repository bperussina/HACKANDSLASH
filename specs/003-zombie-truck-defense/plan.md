# Implementation Plan: Zombie Truck Defense

**Branch**: `003-zombie-truck-defense` | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-zombie-truck-defense/spec.md`

## Summary

Add a second game, Zombie Truck Defense, beside The Demolisher. The player rolls from a 2,000-fighter roster, rides a truck with 1–4 crew, and places those fighters on grass while zombies walk a road toward the truck. Easy pays $200. Medium, Hard, and Nightmare pay more. Endless pays $40 per finished wave. The player swings a sword. Nobody on the player's side can die. Simulation stays headless. Three.js only draws it.

## Technical Context

**Language/Version**: TypeScript 5, ES2022

**Primary Dependencies**: Existing Vite, Three.js, Vitest. No new libraries.

**Storage**: `localStorage` key `hackandslash.zombie-truck.v1` for bank, fighters, pity, and best endless wave

**Testing**: Vitest, node environment, no WebGL

**Target Platform**: Desktop and phone browsers

**Project Type**: Browser game

**Performance Goals**: 60 fps on a laptop. Zombies are instanced. Fighter meshes are shared geometries. Only placed fighters and one preview exist as unique objects, never all 2,000 at once.

**Constraints**: Delta capped at 0.1. Pixel ratio capped at 2. No shadows. No post-processing. Fixed 1/60 combat step.

**Scale/Scope**: 2,000 fighter definitions, 4 destinations, 1–4 crew, up to 40 placed fighters and 200 live zombies.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Simulation owns truth**: Rolls, payouts, paths, placement, zombie health, and waves live in plain data under `src/td/`. Meshes copy positions. PASS.
- **Restart-safe**: A new match builds a fresh state. Leaving a match disposes that battlefield's geometries and unique materials. Exiting the mode disposes the renderer and shared figure assets. PASS.
- **Numbers in Constants**: Bank, roll cost, rewards, odds, pity, crew scaling, tile size, and lives live in `TD` inside `src/core/Constants.ts`. Wave scripts are content tables next to the maps. PASS.
- **Frame budget**: Instanced zombies and roads, shared geometries, delta cap, pixel-ratio cap, shadows off. PASS.
- **Specified before code**: This spec, plan, and tasks exist for the feature. PASS.
- **Demolisher fantasy**: This does not change Demolisher combat, cameras, or loot. It is a second game on the title because Brody ordered a zombie tower defense. The Demolisher loop still starts from the title. The bible is unchanged. PASS as a separate game, not a Demolisher system.

## Project Structure

### Documentation (this feature)

```text
specs/003-zombie-truck-defense/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/sim.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/boot.ts                 # Title: Zombie Truck Defense or The Demolisher
src/td/catalog.ts           # 2,000 fighters
src/td/maps.ts              # Roads, waves, endless curve
src/td/profile.ts           # Rolls, pity, payouts, save
src/td/match.ts             # Placement, zombies, waves
src/td/meshes.ts            # Figures, truck, battlefield
src/td/TdGame.ts            # Loop, yard, truck, match
src/td/ui.ts
tests/td-defense.test.ts
```

## Design notes

- A fighter look is a mixed-radix encoding of body (10) × head (8) × weapon (5) × hat (5) = 2,000 unique combinations. Names use a 50 × 40 first/last grid so all 2,000 names differ.
- Gold is 2.5% and 1.85× power. Galaxy is 0.5% and 3× power. Pity forces Gold at 40 dry rolls and Galaxy at 160.
- Story maps are snakes with a grass row between lanes. Endless uses the same road shape and a scaling wave function.
- Crew size multiplies zombie health by `1 + 0.35 × (players - 1)` and adds $60 match money per extra player.
- The truck interior is a camera move, not a second scene. Hop-in is a short jump into four seats.
