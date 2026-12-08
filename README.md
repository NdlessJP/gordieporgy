# Verdant Realms (`gordieporgy`)

A browser-based low-poly 3D multiplayer RPG prototype inspired by [hordes.io](https://hordes.io), built in stages with **three.js**, **Vite**, **Node.js**, and **`ws`** — with zero external art assets.

## Roadmap

- [x] **Milestone 1 — Multiplayer Movement & Modular Square-Grid World (Step 1: North Row)**
  - Expandable grid of flat **`200 × 200`** map squares (`~19s` run across, negative `(col, row)` coordinates supported) — each square defined as data in `shared/squares/<name>.js` and registered in `shared/squares/index.js`
  - **North Row (Step 1)**: **Meadow Camp** `[0,0]` (Dawnsworn, bright grass, flowers, leafy trees, tidy blue camp), **North Crossing** `[1,0]` (symmetrical dense forest clearing with wolves, hounds & elite Lv.6 **Briar Bear**), and **Cinder Camp** `[2,0]` (Duskborn, ash-grey ground, dead trees, glowing ember pits, rough dark red camp mirroring Meadow Camp)
  - Shared grid containment (`isPointInsideWorld` / `clampPositionToWorld`) enforced identically on client & server, automatic low-poly cliff walls along every outer edge with no neighbor (open between neighbors), per-square `THREE.Group` containers, exact edge-midpoint dirt paths, faint pulsing team-colored **safe-zone rings** (monsters can't enter & drop aggro; enemy players can't damage you inside your own camp's safe zone), server startup square validation, fade-in zone title banners, random team-camp spawn & nearest-camp respawn, and a dynamic player-centered square-grid minimap
  - Playable races across two opposing teams (**Dawnsworn**: Human, Elf, Dwarf vs **Duskborn**: Orc, Dark Elf, Gnome) with mirrored racial bonuses (`+5% Max HP`, `+5% Max MP`, `5% Less Damage Taken`), race-specific 8-swatch skin palettes, primitive anatomy, and team-colored floating name tags
  - Procedural low-poly adventurer avatars with character customization screen (two-column counterpart race picker, class picker with live stats & 4-ability preview, name validation, color swatches, 4 hair styles, 3 body builds stacking on race scale, Randomize, `localStorage` persistence defaulting legacy saves to Human Warrior, and live draggable 3D preview), walk/idle/jump/attack/death animations
  - Third-person camera follow with `WASD` / Arrow movement, left- or right-mouse drag orbit, scroll zoom, and `Space` jump
  - Authoritative Node.js WebSocket server running a fixed **20 Hz** tick loop with local prediction/reconciliation & remote snapshot interpolation
- [x] **Square-Grid World (3×2 Starting Area: North + South Rows)**
  - **North Row**: **Meadow Camp** `[0,0]` (Dawnsworn), **North Crossing** `[1,0]` (dense woods + elite **Briar Bear**, 40s respawn), **Cinder Camp** `[2,0]` (Duskborn)
  - **South Row (added as pure square data)**: **Lakeside Camp** `[0,1]` (Dawnsworn — pond, shoreline reeds, wooden dock), **South Crossing** `[1,1]` (dry rocks, broken central stone ruins + elite **Crag Golem**, 40s respawn), **Mire Camp** `[2,1]` (Duskborn — swampy pools & twisted trees mirroring Lakeside Camp)
- [x] **Camp Leaders & Quest System (Step 1 of 2)**
  - Stationary, non-combat **camp leaders** beside the campfire inside all 4 safe zones, built via the shared `createCharacterMesh` helper (~20% taller, flowing team-colored cape, gold title + name tag): **Captain Maren Holt** (Meadow Camp), **Trailkeeper Elowen** (Lakeside Camp), **Overseer Urzka** (Cinder Camp), and **Huntress Nyreth** (Mire Camp)
  - Floating spinning 3D colored **diamond** quest markers above each leader (gold = new quest available, green = turn-in ready, hidden otherwise), visible only for your own character's progress
  - Authoritative server quest engine (`server/quests.js`) with startup validation (`validateQuests` + NPC safe-zone validation), strict proximity (`7.0m` / `"Move closer"`), team, prerequisite, and objective checks, **shared multi-player kill credit** (every player who damages a monster receives credit), message-delivery quests (`objectives: []` + different `turnIn`), and private per-player `QUEST_STATE` updates (never inside world snapshots)
  - Lightweight in-memory **XP / Level / Gold** progression (HUD `Lv.N` badge, XP bar, gold counter, `+14 HP / +8 MP` per level)
  - HTML overlays: NPC dialog (auto-closes when walking away; opposing-team leaders give a single unfriendly line), right-side quest tracker, full quest log toggled with **`L`** (with **Abandon** to clear & retake), and quest/level-up toast banners
  - **Step 1 Chain**: Captain Maren Holt's complete 5-quest chain (`shared/quests/maren-holt.js`), including message delivery south to Trailkeeper Elowen
- [ ] **Camp Leaders & Quest System (Step 2 of 2 — Data Only)**: 5-quest chains for Trailkeeper Elowen, Overseer Urzka, and Huntress Nyreth (`shared/quests/<leader>.js` + registry imports)
- [x] **Milestone 2 — Combat Foundation & Playable Classes (Step 1 of 2)**
  - Generic data-driven server effect engine (`server/effects.js`): `damage` (single/area/chain/execute/lifesteal), `heal`, `dot`/`hot`, timed `modifier` (`damageDealt`, `damageTaken`, `moveSpeed`), `stun`, `root`, `taunt`, and instant `move` (`dash_to_target`, `blink_forward`)
  - **Step 1 Classes** (every race on both teams can play any class) with primitive 3D weapons via `createCharacterMesh(appearance, classId)`:
    - **Warrior** (*Tank · Melee · Sword & Shield*): `Heavy Slash`, `Goading Shout`, `Bull Rush`, `Stand Firm`
    - **Ranger** (*Damage · Ranged · Bow & Quiver*): `Quick Shot`, `Full Draw`, `Hobble Shot`, `Arrow Rain`
    - **Cleric** (*Healer · Ranged · Mace*): `Gleam`, `Mend`, `Lingering Grace`, `Chorus of Light`
  - Click / `Tab` / roster targeting (including clicking teammates with unified race-independent hitboxes), opposite-team PvP (with safe-zone protection), HP/MP bars with passive regen, 4-slot ability bar (`1`–`4`) with cooldown timers & hover tooltips, active effect countdown pills, primitive VFX + floating 3D combat numbers, and nearest-camp respawn
- [ ] **Playable Classes (Step 2 of 2)**: Paladin, Rogue, Mage, Shaman, Warlock (added as pure data + primitive weapons)
- [ ] **Milestone 3 — Progression** (XP & leveling, gold/item drops, inventory & equipment, JSON/SQLite character persistence)
- [ ] **Milestone 4 — Social & Extended PvP** (global chat, XP-sharing parties, sound effects)

## Folder Structure

```text
gordieporgy/
├── package.json              # Single ESM package for client, server, and shared code
├── vite.config.js            # Vite dev server (port 5173) with /ws proxy to backend
├── index.html                # HTML shell, customization overlay, unit frames, ability bar & zone banner
├── shared/
│   ├── constants.js          # Protocol, physics, SQUARE_SIZE, teams, races, classes, abilities, monsters
│   ├── world.js              # Square-grid compiler, startup validator, scatter, safe zones & containment
│   ├── movement.js           # Pure movement + circle collision + grid containment math
│   ├── squares/
│   │   ├── index.js          # Registry listing all active map squares (3×2 grid)
│   │   ├── meadow-camp.js    # [0, 0] Dawnsworn bright meadow camp (Captain Maren Holt)
│   │   ├── north-crossing.js # [1, 0] Symmetrical dense woodland + elite Briar Bear
│   │   ├── cinder-camp.js    # [2, 0] Duskborn ash & ember camp (Overseer Urzka)
│   │   ├── lakeside-camp.js  # [0, 1] Dawnsworn lakeside pond & dock camp (Trailkeeper Elowen)
│   │   ├── south-crossing.js # [1, 1] Symmetrical rocky ruins + elite Crag Golem
│   │   └── mire-camp.js      # [2, 1] Duskborn swampy mire camp (Huntress Nyreth)
│   └── quests/
│       ├── index.js          # Quest registry, marker query helpers & startup validator
│       └── maren-holt.js     # Captain Maren Holt's 5-quest starter chain (Step 1)
├── server/
│   ├── index.js              # Authoritative 20 Hz WebSocket server, safe zones, monster AI & quests
│   ├── effects.js            # Generic data-driven effect engine (damage, heal, DoT/HoT, CC, move)
│   └── quests.js             # Authoritative quest engine, shared kill credit & XP/Level/Gold
├── client/
│   ├── main.js               # Game loop, targeting, ability bar, zone banner, dynamic minimap & HUD
│   ├── network.js            # WebSocket client with relative /ws URL, ping/clock sync & reconnect
│   ├── input.js              # WASD, drag orbit, tap-click target, Tab/Esc, 1–4 ability hotkeys
│   ├── scene.js              # Per-square THREE.Group renderer, scenery primitives, safe rings & auto cliffs
│   ├── preview.js            # Live 3D draggable character customization showcase inside Meadow Camp
│   ├── character.js          # Shared createCharacterMesh(appearance, classId), weapons & animations
│   ├── monsters.js           # Procedural low-poly monster shapes & elite/normal HP plates
│   ├── vfx.js                # Primitive ability visuals & floating 3D combat text
│   └── style.css             # Translucent fantasy-RPG UI styling
└── scripts/
    └── test-multiplayer.js   # Automated unit, square-grid, mesh, effect & live WS integration tests
```

## Run Locally

Requires **Node.js 18+** (tested on Node 22).

```bash
# 1. Install dependencies
npm install

# 2. Start both the authoritative server (port 3001) and Vite client (port 5173)
npm run dev
```

Open **http://localhost:5173** in your browser. Open a **second browser tab** to `http://localhost:5173`, pick another name and tunic color, and watch both adventurers move and jump in real time.

### Production Build (single port)

```bash
npm run build
npm start
```

This serves both the built client and the `/ws` WebSocket endpoint from **http://localhost:3001**.

### Run Multiplayer Integration Tests

While the server is running:

```bash
npm run test:server
```
