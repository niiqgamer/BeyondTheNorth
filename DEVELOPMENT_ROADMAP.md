# Delivery and next milestones

The current build is the first local playable release. It combines the following slices in one application. The tests cover the campaign loop and save round trip. Local data is suitable for solo play.

| Phase | Delivered here | Remaining work |
| --- | --- | --- |
| 1 · Foundation | TypeScript, React, Vite, PixiJS rendering, canvas fallback, local saves, illustrated sanctuary, bilingual UI, versioned asset manifest | Broader device profiling, streaming atlas pipeline and optional PWA |
| 2 · Combat | Seeded real-time battles, targeting, a normal attack and three active skills per class, passives, effects, auto controls, speed, pause, retreat and replay | Independent limb rigs, additional action and status interactions, damage sharing, more distinctive hero kits |
| 3 · Progression | Six protagonists, twelve companions, party presets, class branches, gifts, skills, ascension, awakening, limit breaks, 30 gear templates, five sets, ten materials and two banners | Reserve substitutions, expanded talent trees, individual relationship chapters, costume inventory, enchantment and item-level gating |
| 4 · Adventure | Two illustrated battlefields, ten stages, two bosses, four difficulty settings, repeat farming, quests, two resource dungeons, tower and timed scouting | Branching routes, secret encounters, seasonal campaign chapters, labyrinth and additional dungeons |
| 5 · Presentation | Full-body and attack illustrations, portraits, animated effects, original music and effects, Thai text and font support | Fully articulated animation, complete multi-plane scenery, more location themes, voice recording and bespoke boss scores |
| 6 · Online | Local guild progression and documented server migration design | Authentication, authoritative persistence, player guilds, arena, shared raids, world bosses, rankings and server administration |

The first online milestone should demonstrate a single authenticated PvE settlement with a server-issued seed, replay verification and a uniqueness constraint on the encounter ID. Exercise duplicate requests, concurrent sessions, dropped connections and mismatched client revisions before adding competitive rewards. Do not migrate local inventory or client-reported scores directly into ranked play.

## Release checks

Run the unit suite and TypeScript build, then both the regular and standalone browser tests. Check that fresh players can start immediately, that failed purchases preserve balances, that changing language survives reload and that a replay cannot issue equipment. Re-run the seeded campaign test after balance changes. Profile frame times on real desktop and mobile GPUs before making a 60 FPS claim.
