# Feature Specification: Zombie Truck Defense

**Feature Branch**: `003-zombie-truck-defense`

**Created**: 2026-12-01

**Status**: Draft

**Input**: User description: "I want to make a tower defense game. It's where you fight zombies. The map has three different modes, and there are at least 2,000 units, and they all look different. Some might have mutations, like Galaxy or gold, and those ones are really rare to roll. Make a rolling system and a system where you could go inside a truck, press how many players you want to get in, and then they could hop in, and then you'll go into the match. The zombies will start spawning at a place, and then the units you have, you will be able to place. There's money, where if you complete a match, you get $200, but you get more the harder it is. There should be an endless mode too."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Stop the zombies (Priority: P1)

A player places fighters they own on the grass beside a road. Zombies appear at a gate and walk toward the truck. Fighters shoot the zombies. If a zombie reaches the truck, the truck loses strength. If the truck runs out, the run is over. If every wave on a story map is cleared, the player wins.

**Why this priority**: Without a fight, the rolls and the truck have nowhere to go.

**Independent Test**: Start Farm Road with the starter fighters, place them off the road, send a wave, and either clear it or lose the truck.

**Acceptance Scenarios**:

1. **Given** a match that has not ended, **When** the player places an owned fighter on grass they can afford, **Then** that fighter stands there and can hit zombies that walk into range.
2. **Given** a wave has been sent, **When** time passes, **Then** zombies appear at the gate and follow the road toward the truck.
3. **Given** a zombie reaches the end of the road, **When** it arrives, **Then** the truck loses strength and that zombie is gone.
4. **Given** the truck reaches zero strength, **When** the last hit lands, **Then** the run ends and a story map pays nothing.
5. **Given** the player tries to place a fighter on the road, on another fighter, or twice, **When** they click, **Then** the placement is refused and the fighter stays in the tray.

---

### User Story 2 - Fill the truck and roll out (Priority: P1)

From the yard the player walks up to a truck or presses the truck button, goes inside, chooses 1 to 4 players, watches that many people hop into the seats, picks a destination, and presses Hop in. The truck then leaves for the match.

**Why this priority**: Brody asked for the truck, the player count, and the hop-in as the way a match starts.

**Independent Test**: Open the truck, set the count to 3, watch three people hop in, choose a mode, and arrive in a match with that crew size.

**Acceptance Scenarios**:

1. **Given** the player is in the yard, **When** they enter the truck, **Then** they can choose 1, 2, 3, or 4 players.
2. **Given** a player count, **When** it is chosen, **Then** that many people hop into the truck and extras hop back out if the count drops.
3. **Given** a destination is chosen, **When** the player presses Hop in, **Then** the doors close and the match for that destination begins.
4. **Given** more than one player hopped in, **When** the match starts, **Then** zombies are tougher and the match starts with more match money.

---

### User Story 3 - Three roads and an endless highway (Priority: P1)

The truck can drive to three places, plus an endless highway. Clearing the easy road pays $200. The harder roads pay more. Endless never announces a final win; it pays for every wave the player finishes, including when the truck finally falls.

**Why this priority**: The payout and the endless mode are the reason to play again.

**Independent Test**: Clear Farm Road and receive $200. Start Endless, finish five waves, lose, and receive $200. Lose Farm Road and receive $0.

**Acceptance Scenarios**:

1. **Given** Farm Road is cleared, **When** the run ends in victory, **Then** the player receives $200.
2. **Given** City Street is cleared, **When** the run ends in victory, **Then** the player receives more than $200.
3. **Given** Hospital Night is cleared, **When** the run ends in victory, **Then** the player receives more than City Street.
4. **Given** Endless Highway, **When** any number of waves are finished, **Then** there is always another wave until the truck is lost.
5. **Given** Endless Highway ends after 5 finished waves, **When** pay is awarded, **Then** the player receives $200, and a longer run pays more.
6. **Given** a story map is lost or abandoned, **When** the player returns to the yard, **Then** they receive $0 for that run.

---

### User Story 4 - Roll a rare fighter (Priority: P2)

The player spends $100 of their saved money to roll a fighter from the roster. Most rolls are normal. Gold is rare. Galaxy is rarer. A long dry streak cannot go on forever. The new fighter can be placed in later matches. The game remembers money and fighters on this computer.

**Why this priority**: The roster is the collection the player is building, and the rare mutations are the chase.

**Independent Test**: Roll with at least $100, see a named fighter, and see the money drop by $100. Try to roll with less than $100 and get nothing.

**Acceptance Scenarios**:

1. **Given** the player has at least $100, **When** they roll, **Then** they receive one fighter and $100 is spent.
2. **Given** the player has less than $100, **When** they roll, **Then** nothing is spent and no fighter is added.
3. **Given** a normal roll, **When** the mutation is chosen, **Then** Gold is much less common than Normal and Galaxy is much less common than Gold.
4. **Given** 39 rolls in a row with no Gold or Galaxy, **When** the next roll resolves, **Then** it is at least Gold.
5. **Given** 159 rolls in a row with no Galaxy, **When** the next roll resolves, **Then** it is Galaxy.
6. **Given** a Gold or Galaxy fighter, **When** they are placed, **Then** they hit harder than the same fighter would with no mutation, and they are visibly marked.

---

### User Story 5 - Two thousand different fighters (Priority: P2)

The roster has at least 2,000 fighters. Each one has its own name and its own look: body, head, weapon, and hat do not repeat as a set. The player can page through all of them. Owned fighters are marked. Clicking one shows that fighter up close.

**Why this priority**: Brody asked for a huge roster where everyone looks different.

**Independent Test**: Open the roster, page through it, and confirm 2,000 entries with no repeated name and no repeated body-head-weapon-hat combination.

**Acceptance Scenarios**:

1. **Given** the roster, **When** it is counted, **Then** it contains at least 2,000 fighters.
2. **Given** any two fighters, **When** their looks are compared, **Then** the combination of body, head, weapon, and hat differs.
3. **Given** the roster browser, **When** the player moves between pages, **Then** they can reach every fighter.
4. **Given** a new game, **When** the yard opens, **Then** the player already owns a small starter crew so the first match is playable before a roll.

---

### Edge Cases

- Rolling with less than $100 does nothing.
- A fighter already on the field cannot be placed again in that match.
- Sending a wave with nobody placed asks the player to confirm, then still starts the wave.
- Player count never goes below 1 or above 4.
- Leaving a story match early pays $0. Leaving endless pays only for waves already finished.
- A broken save on this computer falls back to a fresh yard instead of crashing.
- Match money is spent to place fighters and disappears at the end of the run. Saved money is only the bank.
- The Demolisher remains available from the title. This mode does not replace that fight.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The game MUST offer a yard, a truck lobby, and a zombie-defense match.
- **FR-002**: The roster MUST contain at least 2,000 fighters, each with a unique name and a unique body, head, weapon, and hat combination.
- **FR-003**: A roll MUST cost $100 of saved money and MUST add exactly one fighter the player can place later.
- **FR-004**: Mutations MUST be Normal, Gold, and Galaxy. Gold MUST be rare. Galaxy MUST be rarer than Gold. Gold MUST be guaranteed by the 40th dry roll, and Galaxy by the 160th roll without one.
- **FR-005**: Gold and Galaxy fighters MUST be stronger than the normal version of that same fighter and MUST look marked on the field.
- **FR-006**: The player MUST be able to enter the truck, choose 1 to 4 players, see that many people hop in, choose a destination, and start the match.
- **FR-007**: Destinations MUST be Easy, Medium, Hard, Nightmare, and Endless. Each story mode MUST be harder than the one before it. Each story mode MUST end with a boss.
- **FR-008**: Clearing Easy MUST pay $200. Medium MUST pay $350. Hard MUST pay $500. Nightmare MUST pay $1,000. An abandoned story map MUST pay $0.
- **FR-009**: Endless MUST continue producing harder waves, with a boss every fifth wave, until the player leaves, and MUST pay $40 for each wave fully finished.
- **FR-010**: Zombies MUST spawn at a gate and travel along the road to the truck. Fighters MUST be placeable only on open grass, only if owned, only once each, and only if match money covers their cost.
- **FR-011**: Extra players MUST increase zombie toughness and starting match money.
- **FR-012**: Saved money, owned fighters, pity progress, and the best endless wave MUST persist on this computer between sessions.
- **FR-013**: A new profile MUST start with $500 and one starter fighter so the first match does not require a roll.
- **FR-014**: The title MUST still offer The Demolisher. Zombie Truck Defense MUST NOT change that fight.
- **FR-015**: During a match the player MUST have a sword that removes zombie health. Placed fighters MUST NOT die. The player MUST NOT die. A zombie that reaches the truck leaves the road and the run continues.
- **FR-016**: Every zombie MUST show a health bar above it. While a boss is alive, a large health bar MUST show at the top of the screen.
- **FR-017**: The player MUST be able to play emotes in the yard and in a match.

### Key Entities

- **Fighter**: A named defender with a job, a look, a place cost, and a mutation. The player owns individual copies.
- **Roll**: A paid draw that picks one fighter and one mutation, then updates pity.
- **Crew**: The 1 to 4 players who hop into the truck for a run.
- **Match**: One destination, its road, its waves, match money, truck strength, placed fighters, and zombies.
- **Bank**: Saved money. Rolls spend it. Finished runs add to it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new player can roll a fighter, enter the truck, hop a crew in, and be placing fighters in a match within two minutes.
- **SC-002**: The roster shows at least 2,000 fighters, and no two share both a name and the same body-head-weapon-hat look.
- **SC-003**: Across a long series of rolls, Gold stays near 1 in 40 and Galaxy near 1 in 200, and neither dry streak can pass its guarantee.
- **SC-004**: Clearing the easy road always awards $200, each harder cleared road awards more, and five finished endless waves award $200.
- **SC-005**: Zombies that are not stopped reach the truck and leave. The player and the placed fighters are still there, and the run continues.
- **SC-006**: After a finished run, the bank and the new fighters are still there when the player comes back to the yard.

## Assumptions

- "Players" are the crew that hop into the truck on one computer, not online accounts. One person places the fighters.
- The modes are Easy ($200), Medium ($350), Hard ($500), Nightmare ($1,000), and Endless.
- Match money and saved money are different. Only the saved bank is used for rolls and is kept after the run.
- The first session starts with $500 and one fighter so the truck can leave before the first roll. You and your fighters cannot die.
- A roll costs $100. Gold is a 2.5% chance (about 1 in 40). Galaxy is a 0.5% chance (about 1 in 200).
- Gold fights at 1.85× power. Galaxy fights at 3× power.
- Endless pays $40 per finished wave, so wave 5 pays the same $200 as the easy road and longer runs pay more.
- This is a second game beside The Demolisher because Brody asked for it. It does not replace the Demolisher fantasy.
