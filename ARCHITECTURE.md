# Architecture

React owns navigation, presentation and a current account snapshot. The TypeScript combat engine runs without a browser or React. Vite serves the source entry and builds the standard web package. The repository's index.html loads a prebuilt classic script and CSS from play/ so GitHub Pages and extracted archives can run without Vite. scripts/standalone.mjs builds that bundle or embeds it with all media in a standalone document.

## Boundaries

| Module | Responsibility |
| --- | --- |
| src/main.tsx | Navigation stack, scaling, audio configuration and atomic local updates |
| src/game/account.ts | Hero growth, party rules, gear and inventory, summons, quests, rewards and local storage |
| src/game/schema.ts | Zod save validation, including party membership, ownership and replay command checks |
| src/game/data.ts | Seed validation and deterministic 32-bit random generator |
| src/game/battle.ts | Snapshot, targeting, skill scheduling, effects, replay commands and result |
| src/game/scene.ts | WebGL sprite pool, motion, effects, damage labels and Canvas 2D fallback |
| src/game/assets.ts | Resolve audio and art from the page directory, repository public directory or embedded data URLs |
| src/game/audio.ts | First-gesture unlock, track selection, visibility and sound effect limits |
| src/game/i18n.ts | Typed interface keys and bilingual content selection |
| src/ui | Sanctuary, atlas, roster, equipment, recruitment, battle controls and developer tools |

The game clones the last snapshot before a command. Rejected changes leave the current snapshot intact. A successful change persists one versioned document and replaces the current view. Interrupted storage writes trigger a temporary-progress warning. The loader accepts compatible version 1 saves, fills newer preferences and profile fields and checks them against version 2. The last 20 attempts, 80 draws and 60 transaction summaries are retained. Save exports contain game data only.

## Simulation

Each tick represents 50 ms. The renderer accumulates elapsed time, clamps large discontinuities and consumes whole steps. Hiding the tab pauses the encounter. Ordered commands materialize at the next tick. Mana, status lifetimes, ongoing damage, interrupted actions, pending impacts and AI decisions resolve in entity order. A wave spawns only after all enemies fall. Battle input stores a seed, the deployed team, difficulty scale, initial automation and commands. The same rules and content revision are required for exact replays.

Each unit owns its skill timers, cast and recovery. Formation entry staggers the opening. Cooldowns start on cast and count down even during recovery and wave pauses. AI selects the highest-priority eligible skill, then the lowest slot on ties. Basic attacks use slot -1. The MC can override AI with a tap. The latest tap waits up to four ticks (200 ms), and only a cast marked interruptible can be replaced. Hard crowd control and death cancel pending hits.

Subscribe with `battle.hooks.on('onHitFrame', listener)` and call the returned function to unsubscribe. The other hooks are `onSkillStart`, `onCooldownReady` and `onStateChange`. Hit offsets are ticks from start, including channel time. The action history remains available to the scene and replay viewer. Set `run.config = { wave: 'keep', wipe: 'reset' }` before constructing a battle to reset cooldowns on loss. Both policies default to keep. Saved runs include the MC slot and optional policies.

A direct hit checks invulnerability and accuracy. It chooses physical or magical attack, scales by the skill, and applies defense penetration before mitigation. The formula uses raw attack times K / (K + defense) times element, critical, exposure, boss phase and reduction multipliers. K defaults to 210. Advantage is 1.24 and a critical hit multiplies by 1.65. Periodic damage uses its configured amount and stacks. Both paths round once, absorb with shields, clamp to remaining HP, assign threat and apply permitted life steal. Death cancels pending actions and clears statuses. Revival restores a fallen unit and heals the group. Status immunity and resistance are checked on application. Reapplying an effect refreshes it up to its stack cap and never shortens it.

Each hit frame walks the skill's effect list in order. `Battle.strike` resolves the recipients and `Battle.resolve` applies one effect to one unit. Runs store a rules version, and `skillRules` supplies the matching skill table so older replays keep their timeline.

Animation consumes events after the simulation advances. DOM hit regions remain anchored to formation positions. A bounded effects list and ten reusable Pixi sprites limit work. Scene assets decode before the first tick. The same simulation runs in Node tests and in the development sandbox.

## Migration to online accounts

This build trusts the local device. Validation catches invalid structure and accidental duplicate settlements. It cannot protect a competitive economy against client edits or concurrent tabs.

1. Introduce an authenticated session and a versioned command API. Replace local mutation callbacks with intents containing an expected account revision and a unique request ID.
2. Store player heroes, inventory, parties, progress, quests and a ledger in PostgreSQL. Apply each change inside a transaction with an account row lock. Uniqueness on account plus request ID and account plus reward source prevents double grants. Return the stored result on retry.
3. Have the server select recruit outcomes, generate item IDs and affixes, calculate elapsed stamina, validate teams, and debit costs. Keep imported browser saves in a separate unranked namespace.
4. Persist a server encounter ticket with party snapshot, rules version and seed. Accept time-checked input commands and run the same pure simulation on the server. Settle once using the ticket ID. Reject submitted client balances, result flags and damage totals.
5. Add defense snapshots, matchmaking and ranked records only after replay parity and concurrency tests pass. Add role checks, audit logging and a separate authenticated admin service before exposing any editor.
