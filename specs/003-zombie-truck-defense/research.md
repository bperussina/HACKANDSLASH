# Research: Zombie Truck Defense

## Decision: Second game on the title, not a Demolisher mode

**Rationale**: Brody asked for a zombie tower defense with rolls, a truck lobby, and endless play. Folding that into The Demolisher would break the silent-god combat loop. The title keeps both.

**Alternatives considered**: Replacing The Demolisher, or refusing the feature under the fantasy bible. Replacing throws away the existing fight. A separate launch keeps both.

## Decision: Generate 2,000 looks, do not author 2,000 meshes

**Rationale**: Every fighter needs a different silhouette. A mixed-radix body, head, weapon, and hat guarantees uniqueness and stays inside the frame budget because geometries are shared. The album pages 20 at a time. The 3D preview shows one.

**Alternatives considered**: Unique files per fighter. That cannot load or draw at 60 fps, and it cannot ship in this pass.

## Decision: Two purses of money

**Rationale**: "$200 for clearing a match" is meta progress for rolls. Placing fighters needs a purse that resets, or the first map becomes free forever after one win. Bank is saved. Match money is not.

**Alternatives considered**: One wallet for both. Rolls would drain the money needed to place, and a rich bank would trivialize later maps.

## Decision: Local crew, not online players

**Rationale**: "How many players hop in" reads as a party in the truck. There is no account system. One keyboard places fighters. Extra crew makes zombies tougher and adds match money so the choice matters.

**Alternatives considered**: Networked co-op. Out of scope for this increment.

## Decision: Pity on Gold and Galaxy

**Rationale**: 0.5% Galaxy means a child can roll for a long time and see nothing. A guarantee at 160 rolls, shown as a filling bar, keeps the chase rare without making it feel broken.

**Alternatives considered**: Flat odds only. Rejected because a dry streak that long feels like the button is broken.
