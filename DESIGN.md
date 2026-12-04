# Hollowspan: design

## Pillars

1. **A battlefield a screen reader can hold.** Every fight is one line of 7 to 9 tiles. Position is a single number, distance is "3 left", and the whole field is one swipe-through list.
2. **Real tactics on that line.** Pushes, pulls, swaps, collisions, edges, gaps, fire, lines of fire and tile-targeted attacks give every turn a small puzzle.
3. **Perfect information, no arithmetic.** Enemies commit to their plans. The game forecasts exactly what will happen if you end your turn, and every target choice previews its result. The player decides; the game does the bookkeeping.
4. **A deckbuilding journey.** Three acts, branching map, cards, relics and tonics, with enough variety that each run plays differently.

## The world

The Shattering broke the world into islands above the Hollow. The First Warden, Ilsa Varn, set a light at the center, the Keystone, and living-stone bridges (the Spans) grew toward it. The Spans are crumbling (the Fray). The player walks inward to find out why. The twist, found in the Chronicle and at the final boss: the Keystone is Ilsa's own heart, burning for a thousand years, and she has decided to let it go out. Winning means taking up the light yourself.

Acts: 1 The Outer Spans (fog, scavengers, crows; boss: the Toll Knight), 2 The Cinder Arches (the Pyre Cult and constructs; boss: the Gnawing Maw), 3 The Keystone (the unmade, glass seraphs, echoes; boss: the Last Lamplighter, who becomes the Hollow Heart).

## Battle rules

- **The line.** Tiles are numbered from 1 on the left. Each end is a wall or open edge over the Hollow. Tiles may hold a rune of might (+3 attack damage while standing there), a ward rune (5 block at the start of each turn there), spikes (4 damage on entry), fire, a hidden snare, or be a gap.
- **Your turn.** 3 energy, draw 5. Play cards, then end the turn. One free step per turn: move 1 tile (the Duelist moves up to 2). The free step can also leap a one-tile gap.
- **Range words.** Adjacent (next tile; melee also reaches across a one-tile gap). Ranged N (first unit in a straight line within N; anything in between blocks). Lob N (any tile within N, over everything). Direction (everything one way).
- **Forced movement.** Pushed or pulled units slide tile by tile. If a wall or unit stops them, they take 3 impact per tile they could not move, and a unit they hit takes the same. Impact ignores block. Heavy units move one tile less; steadfast units do not move.
- **Falls.** A unit pushed off an open edge or into a gap falls into the Hollow and is defeated. Flying units cannot fall. Elites and bosses catch the ledge (12 or 18 damage, and they lose their next action). The hero never falls: at the brink you take 8.
- **Fire and Burn.** Entering a burning tile, or ending a round on one, gives 2 Burn. Burn deals its amount at the start of the unit's turn, ignoring block, then drops by 1.
- **The Fray.** Some spans crumble from the ends every few rounds (warned a round ahead). The span can never be broken into a middle gap wider than 1 tile or a stretch shorter than 2 tiles, so nobody can be stranded.
- **Statuses.** Strength, Weak, Exposed, Rooted, Stunned, Burn, Evasion, Thorns, Anchored, Riposte, Momentum, Marked, Smokescreen, Spearwall.

### Enemy plans

Each enemy shows its next move. Kinds: melee (walk in, strike if able), reach (spears, up to 2 even past an ally), shot (first unit in its line, so allies can be hit), pierce (every unit in a line), hook (drags you), lob and smash (land on the tile you stood on when the plan was made, so you can step off and something else may be hit), charge (runs until it hits the first unit), block, buff, debuff, summon, heal, and specials. Enemies act nearest first. Plans are made at the start of your turn and resolved deterministically, which is what makes the forecast exact.

## Heroes

- **The Warden (80 HP, Hook and Chain).** Moves enemies. Shield Bash, Hook, Drive, Haul, Over the Shoulder, Chain Lash, Battering Ram, Crushing Blow (bonus against pinned or immovable foes), Collapse (break a tile into a gap), Avalanche, Linebreaker, powers like Hold the Line, Anchor Chain, Unbreakable, Bastion, Immovable, Barbed Chain.
- **The Duelist (75 HP, Windstep Anklet: 2-tile step, 3 block on first move each turn).** Moves himself. Momentum builds 1 per tile moved and fades if he ends a turn without moving. Lunge, Vault, Quickstep, Slipstream, Flourish and Storm of Steel (spend Momentum), Sidestep and Smoke Bomb (Evasion), Cross Step, Death From Above, Rush, Cleaving Run, powers like Blade Dance, Afterimage, Pursuit, Thousand Steps, Perfect Form, Mirage.
- **The Emberwitch (66 HP, Ashwalker Boots: immune to burning tiles).** Changes the tiles. Spark, Firebomb, Smolder, Flame Jet, Kindle, Fire Wall, Firewalk, Combust, Meteor, Searing Beam, Heat Wave, Sunburst, powers like Wildfire, Inferno, Ash Shield, Firestorm, Living Flame, Phoenix Ember.
- **Any hero:** Dash, Bandage, Battle Cry, Snare, Second Wind, Caltrops, Flash Powder, Ghost Step, Lantern Flare. **Curses and statuses:** Vertigo (no free step while in hand), Dread, Hollow Whisper, Ashes, Wound.

## Enemies

- Act 1: Fogling, Span Scavenger (shoves you toward the edge), Carrion Crow (flying), Rust Archer (shoots or volleys), Shieldbearer (steadfast), Hollow Hound (pounces), Ash Tosser (firepots), Hookman. Elites: Gorran the Toll-Ogre, the Fogmother, the Twin Sentinels. Boss: the Toll Knight.
- Act 2: Pyre Cultist, Bone Lancer, Ash Wraith, Clockwork Sentry, Mire Leech, Ash Golem (explodes), Shade Duelist (swaps you), Cinder Hound, Hollow Grub. Elites: the Chainwarden, the Pyre Matron, the Mirror Knight (returns your last attack). Boss: the Gnawing Maw (eats the far end of the span, burrows end to end).
- Act 3: Unmade Husk (its tile falls away when it dies), Glass Seraph, Keystone Shard, Fray Stalker (blinks to you), Hollow Echo, Void Priest (breaks the tile beside you). Elites: the Hollow Titan, the three Ghosts of the first Wardens. Boss: the Last Lamplighter, then the Hollow Heart.

## The journey

- 12 floors per act plus the boss, 2 to 4 paths per floor. Floor 1 is always a battle, floor 7 a cache, floor 12 a camp. Mysteries, peddlers, camps and elites are mixed in, with at least one peddler, elite and camp per act.
- Rewards: gold, a choice of 3 cards (or skip), sometimes a tonic; elites add a relic; bosses add a choice of 3 boss relics and heal 75% of missing HP between acts.
- Peddler: 7 cards (one on sale), 3 relics, 3 tonics, and card removal (75 gold, +25 each use).
- Camp: rest (30% of max HP), sharpen (upgrade a card), or lift a curse.
- 17 events with real choices, including a riddle keeper and an encounter with the remains of your own last journey.
- 39 relics (3 starting, 12 common, 12 uncommon, 6 rare, 6 boss) and 12 tonics. 112 cards in all, 36 enemy types, 43 battle layouts.

## Progress

- Depths 1 to 10 add rules one at a time (more elites, tougher enemies, less healing, a starting curse, crumbling edges, pricier peddlers). Winning at your highest depth unlocks the next, per hero. Gentle mode for learning.
- Seeded journeys and a daily seed. The Chronicle (12 story pages) persists between journeys, as do the Compendium of seen cards, relics and enemies, and the record of past journeys.

## Accessibility design

- Each tile, card and choice is one button with a full aria-label sentence; the visible faces are compact.
- After any action, focus moves to the news line, which reads what happened, your energy, and the Incoming forecast. The next swipe lands in the hand.
- The step and End turn buttons include the forecast. Target buttons include the full preview and the forecast afterwards.
- Screens change focus to their heading. Overlays return focus to the button that opened them.
- Short announcements (errors, purchases) use a polite live region, cleared and re-set so VoiceOver reads repeats.
- No timing, no reflexes, no information carried by sound alone. Sound effects are synthesized and optional.

## Code

Plain files, no build step, no network use. `js/combat.js` is a pure engine over plain data, which is what lets previews and forecasts run on copies, saves happen after every action, and `tools/sim.js` play thousands of battles headless. Balance was first tuned with that bot; it plays positional heroes worse than a person does, so human playtesting is the next step.

## Ideas for next steps

- Playtest pass on difficulty, especially act 1 elites and the final boss.
- A fourth hero (an engineer who places turrets on tiles?), more events, an act 4 secret ending.
- Optional move history and an undo for the free step.
- iPhone app wrapper and App Store listing, the same way as the other playbyear games.
