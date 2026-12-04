# Hollowspan

A tactical card game fought on a single line of tiles, at the edge of a falling world. Built from the ground up to be played with VoiceOver, JAWS and other screen readers.

**Play:** https://christopherabel3000-creator.github.io/Claude-s-Surprise/

## The idea

Most tactics games happen on a grid, which is hard to hold in your head with a screen reader. Hollowspan puts every battle on one line of 7 to 9 tiles. You can swipe through it in a second, and "2 tiles left" is all the geometry you ever need. That leaves room for real tactics: pushing enemies into walls and each other, knocking them off the edge into the Hollow, stepping off the tile a giant is about to smash, putting one enemy between you and another's arrows.

The world is a ring of floating islands held together by living stone bridges, the Spans. They are crumbling. You walk from the outer spans to the Keystone at the center to find out why.

## Features

- Three heroes who use the line in different ways:
  - **The Warden** moves enemies: push, pull, swap, and slam them into walls, into each other, and into the Hollow.
  - **The Duelist** moves himself: a 2-tile free step, vaults, dashes, and Momentum that his finishing moves spend.
  - **The Emberwitch** changes the tiles: lobs firebombs, sets the span alight, and burns enemies down from range.
- 112 cards, 39 relics, 12 tonics, 36 enemy types including 10 elites and 3 bosses (one with two phases), 43 battle layouts and 17 events.
- A three-act journey on a branching map: battles, elites, mysteries, camps, peddlers, caches and bosses.
- An exact forecast: every turn the game tells you how much damage you will take if you end your turn now, and every target choice says what will happen before you commit.
- Depths 1 to 10 for extra challenge, plus a Gentle mode. Seeded journeys you can share.
- The Chronicle: twelve pages of story found across journeys. Compendium, records and run history.
- Saves after every action.

## Accessibility

- Every tile, card and choice is a single swipe stop with a complete spoken description.
- After each action, focus moves to a news line that says what happened, then the next swipe lands in your hand.
- Headings for News, Hand, The span, You, and Piles, for quick rotor navigation.
- No timers, no reflexes. Sound effects are optional and never carry information on their own.
- Large touch targets, a large text option, and a dark high-contrast look.

## For developers

Plain HTML, CSS and JavaScript with no build step. Open `index.html` through any web server.

- `js/core.js`: shared helpers and seeded random numbers
- `js/combat.js`: the battle engine (the line, movement, impact, falls, enemy plans, forecasts)
- `js/data-cards.js`, `js/data-enemies.js`, `js/data-world.js`: cards, enemies and battles, relics, tonics, events, story
- `js/run.js`: the journey (map, rewards, peddler, camp, events, saving, progress)
- `js/ui.js`, `js/audio.js`, `style.css`: the screens and sounds
- `tools/sim.js`: a bot that plays whole journeys headless to find bugs and check balance. Run `node tools/sim.js 20` for 20 journeys per hero.
- `tools/coverage.js`: plays every card on every target, every tonic, every enemy move in every battle, and every event choice. Run `node tools/coverage.js`.

See `DESIGN.md` for the full design.
