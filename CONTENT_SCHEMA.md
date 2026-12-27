# Content and save schema

Source seeds live in `src/game`. Array IDs are zero-based and match the row index. Keep existing IDs stable as save files refer to them directly. Run `npm test` after changes. The startup checks in `data.ts` validate core values and relationships. `schema.ts` validates stored player data independently.

| Source | Fields and behavior |
| --- | --- |
| heroes.json | 19 rows with ID, name, localized title and bio, class, faction, element, rarity, growth coefficient, bond and art. IDs 0–5 and 18 are protagonists. The order in `protagonists` in data.ts controls the character selector. |
| classes.json | Base HP, attack, defense, basic interval in seconds, ranged flag, two specialization names, three skill references and icons, passive trait. |
| skills.json | Classes select Basic, Upper and Signature skills in order. Unused skill IDs remain reserved. Each has a name pair, power relative to attack, mana cost, cooldown in seconds, an aim, optional hit count and an ordered effect list. See Skill effects. |
| skills.v1.json | Effect lists used only to replay attempts recorded before multi-effect skills. Do not edit. |
| effects.json | Status name to duration, maximum stacks, positive flag and periodic flag. Refresh extends the expiry and never shortens it. |
| enemies.json | Six normal and two boss rows, with name pair, HP, attack, defense, job, element, sprite and boss flag. A boss borrows a class kit and enters phase two below half HP. |
| stages.json | Name pair, bilingual dialogue, atlas coordinates in percent, environment key, stamina cost, power suggestion, scale, ordered enemy waves and reward table. Each wave has one to five enemy IDs. |
| equipment.json | 30 base templates. Each references a slot, set, icon, allowed jobs, primary stat and base value. An empty job list allows any class. |
| config.json | Starting wallet, stamina, level curves, progression prices, party defaults, factions, rarity and element tables, five sets, ten goods, store offers, banners, quests, daily and weekly counters, and economy values. |
| localization.json | Typed UI key mapped to an English and Thai pair. Seed names and descriptions are localized alongside the content. Names of heroes and common stat abbreviations are shared. |
| manifest.json | Versioned scene, sprite, portrait center, UI, equipment and material texture references. |

For a banner the first weight targets hero 6. Normalize by the sum of weights. The featured row overrides the random selection at each pity interval. For a stage, `drop` is an equipment probability from zero to one. Templates are sampled uniformly. The first-clear crystal amount comes from the stage. Repeat amounts come from the economy table. Story quests double as permanent milestones.

## Skill effects

`aim` picks the primary target: `foe`, `back`, `weakest`, `revive` or `self`. `hits` repeats the whole list, three ticks apart. Effects run top to bottom on each hit, so a dispel placed before a status removes immunity first.

| Field | Values |
| --- | --- |
| kind | `damage`, `heal`, `shield`, `dispel`, `revive`, `status` |
| to | `target` (from the aim), `self`, `allies`, `foes` |
| ratio | Share of the skill's power, default 1. Rises with skill rank. Required for periodic statuses, where it sets each stack's amount per second. |
| status | An effects.json key. Required for `status` and rejected elsewhere. |
| seconds | Optional duration in place of the default in effects.json. |

`dispel` removes harmful statuses from allies and helpful ones from enemies. For example, Shield Bash damages, stuns and then taunts for two seconds:

```json
"effects": [
  { "kind": "damage", "to": "target" },
  { "kind": "status", "status": "stun", "to": "target" },
  { "kind": "status", "status": "taunt", "to": "self", "seconds": 2 }
]
```

New combinations need data only. A new kind also needs a case in `Battle.resolve`. Enemies share class skills, so check balance on both sides.

## Account document

The storage key is `north.sunspire.v2`. The `Save` type describes serialized state and `playerSave` enforces it on load. New content that changes array lengths needs a migration before existing saves are read.

- `names`, `dyes`, `lead`, `preset` and `parties` track protagonist profiles and three formations. Each party has one active protagonist and four distinct owned companions.
- `heroes` maps IDs to XP, level, ascension rank, enhancement, affinity, limit breaks, awakening, specialization, three skill ranks, favorite and lock.
- `items` contains unique instance IDs, template references, rarity, refinement, owner, lock, socket and attack roll. Owner −1 denotes an unequipped item. Equipped slots must be unique per owner. Consumables and fragments stack separately by ID.
- `xp`, `stars`, `counts`, `claimed`, `pulls`, `history`, `tower`, `expedition`, `event`, `guild` and `marks` hold account progression. Timed entries use epoch milliseconds. Quest day keys use UTC.
- `battle` is the latest issued attempt. `paid` is the latest settled attempt, including defeat. `records` stores replay inputs and outcomes. `transactions` contains timestamps, actions and resulting wallet totals.
- Each recorded run has a `rules` version. A missing value means version 1. Raise `currentRules` in data.ts when combat changes would alter stored replays, and keep the data the older version needs.
- `settings` holds language, two volumes, reduced effects, screen shake, default automation and speed. Preference changes persist with the rest of the account.

## Extending content

Replace a texture by updating its manifest path. For a new companion add its template, preserve the order of existing enemy art, update sprite mapping and both banner weight lists, extend player fragment arrays in migration and add tests. The current release assumes ten stages in parts of the interface. Combine existing effects in skills.json for new skills. Unique mechanics require a simulation handler and localized effect labels. The development seed editor validates one table at a time and exports its JSON for review. It never writes into the repository.
