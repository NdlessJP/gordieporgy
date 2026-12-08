# Verdant Realms — Playable Species Design Roster

> **Single Source of Truth in Code:** `shared/constants.js` (`RACES` & `ABILITIES`).  
> All display names, capitals, passives, mounts, lore strings, and racial active abilities are pulled dynamically from `shared/constants.js` so renaming any entry later updates the Team Selection Screen, Character Creator, ability bar, tooltips, and server validation in one place.

## Roster Overview

Verdant Realms ships with **10 playable species** grouped into **5 mirrored counterpart pairs** across two opposing player factions: **Dawnsworn** (Good Karma) and **Duskborn** (Bad Karma).

- **Height Scale:** Every playable species stands strictly between **4 ft and 9 ft** (`4'0"` – `7'10"`) so camera framing, doorway clearances, and world proportions remain cohesive.
- **Logical Hitbox & Movement:** All species share identical base movement speed (`10.5 u/s`), collision radius (`0.65`), and click target height (`2.2`) so no species gains an unfair hitbox advantage.
- **Class Availability:** **All classes are open to every species.** Currently playable classes are **Warrior**, **Ranger**, and **Cleric**; planned Step 2 classes are **Paladin**, **Rogue**, **Mage**, **Shaman**, and **Warlock**. Signature archetypes listed below represent cultural affinity tags displayed in the Character Creator.
- **Racial Kits:** Every species carries **1 live playable Active Ability** (`R` key / 5th ability bar slot, `0 MP`, `35–42s` cooldown, distinct flavor per species) and **3 Passive Traits** (**Combat** passive is live today; **Utility** and **Profession** passives are documented and displayed as planned features).

| Pair | Dawnsworn | Starting Camp → Planned Capital | Live Active (`R`) | Duskborn | Starting Camp → Planned Capital | Live Active (`R`) | Live Combat Passive |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Human** | Meadow Camp → Highlantern | Rallying Vow | **Orc** | Cinder Camp → Slagspire | Emberblood Surge | `+5% Max Health` |
| 2 | **Elf** | Lakeside Camp → Glasswater Bower | Clearwater Focus | **Dark Elf** | Mire Camp → Velvetfen | Starfall Snare | `+5% Max Mana` |
| 3 | **Dwarf** | Meadow Camp → Kilnhaven | Basalt Brace | **Gnome** | Cinder Camp → Kettleworks | Shock-Coil Ward | `5% Less Damage Taken` |
| 4 | **Fae** | Lakeside Camp → Sunbell Hollow | Gossamer Flit | **Dark Fae** | Mire Camp → Thornveil | Mothdust Shift | `+5% Max Mana` |
| 5 | **Halfling** | Meadow Camp → Kettlebrook | Hearthstep Slip | **Goblin** | Cinder Camp → Rattlecrag | Scramble & Scatter | `5% Less Damage Taken` |

---

## Quick-Rename Checklist (When You Finalize Custom Names)

Every visible string is centralized in **`shared/constants.js`**:
1. **Faction names / descriptions:** `TEAMS.dawnsworn` and `TEAMS.duskborn` (`name`, `alignment`, `shortTag`, `description`).
2. **Species names & lore:** `RACES.<id>.name`, `description`, `profile.culture`, `profile.plannedCapital`, `profile.passives[*].name`, `profile.signatureMount.name`.
3. **Racial active ability names:** `ABILITIES.<abilityId>.name`, `description`, and `effects[*].label`.
4. *(Tip)* Keep internal object keys (`human`, `orc`, `rallying_vow`, etc.) unchanged until you're ready to migrate saved `localStorage` profiles (`verdant_realms_character_v1`).

---

## Dawnsworn Species (Good Karma)

*"Guardians of the green lands. They protect travelers, keep their word, and stand together."*

### 1. Human (`human` ↔ `orc`)
1. **Name & Faction Alignment:** Human — **Dawnsworn** (Good Karma).
2. **Visual Silhouette & Customization:**
   - **Height Range:** `5'4" – 6'2"` (in-game scale `1.00×` H / `1.00×` W).
   - **Silhouette:** Balanced, athletic build with upright posture and sturdy shoulders.
   - **Customization Categories (5):** Skin Tone *(8 live swatches)*, Hair Style *(4 live)*, Hair Color *(live)*, Scars & Brow Marks *(planned)*, Body Build *(3 live)*.
3. **Cultural Identity & Hub:**
   - **Culture:** Road-wardens, guild builders, and lantern-keep defenders bound by sworn civic pacts. They maintain the mile-stones, supply wagons, and signal towers linking the green borderlands.
   - **Starting Camp (Live):** **Meadow Camp** `[0, 0]` — *Captain Maren Holt*.
   - **Planned Capital:** **Highlantern** — a terraced hilltop walled town crowned by a glass beacon fueled with dawn-oil.
4. **Gameplay Kit:**
   - **Active — Rallying Vow (`rallying_vow` · `R` · `0 MP` · `40s CD` · *Live*):** Sound a steadfast oath that restores `30 HP` to you and allies within `10m` and boosts damage dealt by `+10%` for `6s`.
   - **Combat Passive — Oathbound Grit (*Live*):** `+5% Max Health`.
   - **Utility Passive — Wayfarer’s Accord (*Planned*):** `+10%` reputation and camp-leader favor gains.
   - **Profession Passive — Guildwright’s Eye (*Planned*):** `+10%` bonus skill gain in Blacksmithing and Tailoring.
5. **Available Combat Archetypes:** All classes open. **Signature affinities:** Warrior, Ranger, Cleric, Paladin, Rogue, Mage.
6. **Signature Mount (*Planned*):** **Highland Lantern-Steed** — broad-chested riding horse draped in blue borderland barding with a brass saddle-lantern hanging from the pommel.

---

### 2. Elf (`elf` ↔ `dark_elf`)
1. **Name & Faction Alignment:** Elf — **Dawnsworn** (Good Karma).
2. **Visual Silhouette & Customization:**
   - **Height Range:** `6'2" – 7'0"` (in-game scale `1.14×` H / `0.86×` W).
   - **Silhouette:** Tall, slender frame with long sweeping pointed ears and poised, measured posture.
   - **Customization Categories (5):** Complexion *(8 live swatches)*, Ear Angle & Rings *(planned)*, Hair Style *(4 live)*, Hair Color *(live)*, Body Build *(3 live)*.
3. **Cultural Identity & Hub:**
   - **Culture:** Patient lake-shore archivists and glass-weavers who anchor harmony to calm waters and dawnlight. Their ballads double as legal histories recorded on etched reeds and clear-glass panes.
   - **Starting Camp (Live):** **Lakeside Camp** `[0, 1]` — *Trailkeeper Elowen*.
   - **Planned Capital:** **Glasswater Bower** — pale timber pavilions linked by floating reed walkways over a mirror-still inland lake.
4. **Gameplay Kit:**
   - **Active — Clearwater Focus (`clearwater_focus` · `R` · `0 MP` · `38s CD` · *Live*):** Draw calm from still waters, restoring `35%` of max mana immediately and healing `24 HP` over `6s` (`8 HP` every `2s`).
   - **Combat Passive — Stillwater Reservoir (*Live*):** `+5% Max Mana`.
   - **Utility Passive — Dawnwatch Sight (*Planned*):** Expanded minimap sensing range for shrines and hidden trails.
   - **Profession Passive — Glass-Loom Savant (*Planned*):** `+10%` bonus skill gain in Enchanting and Alchemy.
5. **Available Combat Archetypes:** All classes open. **Signature affinities:** Ranger, Cleric, Mage, Paladin, Rogue.
6. **Signature Mount (*Planned*):** **Reedcrown Stag** — slender ivory-antlered lake stag trimmed with woven reeds and silver tack.

---

### 3. Dwarf (`dwarf` ↔ `gnome`)
1. **Name & Faction Alignment:** Dwarf — **Dawnsworn** (Good Karma).
2. **Visual Silhouette & Customization:**
   - **Height Range:** `4'5" – 5'1"` (in-game scale `0.76×` H / `1.24×` W).
   - **Silhouette:** Compact, thick-shouldered frame built low to the ground with a full braided beard and heavy stance.
   - **Customization Categories (5):** Skin Tone *(8 live swatches)*, Beard Braid & Clasps *(planned; beard live)*, Hair Style *(4 live)*, Brow & Runic Ink *(planned)*, Body Build *(3 live)*.
3. **Cultural Identity & Hub:**
   - **Culture:** Quarry-masons, hearth-keepers, and kiln-wrights whose stone ledgers track every debt, favor, and bridge-beam to the ounce. Hospitality is sacred; shoddy masonry is an insult.
   - **Starting Camp (Live):** **Meadow Camp** `[0, 0]` — *Captain Maren Holt*.
   - **Planned Capital:** **Kilnhaven** — terraced limestone arches built directly into a warm granite escarpment heated by deep pottery and forge kilns.
4. **Gameplay Kit:**
   - **Active — Basalt Brace (`basalt_brace` · `R` · `0 MP` · `42s CD` · *Live*):** Harden your footing like quarry stone, cleansing damage-over-time and slow effects while reducing damage taken by `30%` for `6s`.
   - **Combat Passive — Bedrock Stance (*Live*):** `5% Less Damage Taken`.
   - **Utility Passive — Seam-Sense (*Planned*):** Highlights nearby ore veins and loose quarry caches on the minimap.
   - **Profession Passive — Master Kilnwright (*Planned*):** `+10%` bonus yield in Mining and Armorsmithing.
5. **Available Combat Archetypes:** All classes open. **Signature affinities:** Warrior, Cleric, Paladin, Ranger, Shaman.
6. **Signature Mount (*Planned*):** **Horncrest Crag-Ram** — broad-shouldered mountain ram fitted with hammered bronze horn-caps and leather saddlebags.

---

### 4. Fae (`fae` ↔ `dark_fae`)
1. **Name & Faction Alignment:** Fae — **Dawnsworn** (Good Karma).
2. **Visual Silhouette & Customization:**
   - **Height Range:** `4'10" – 5'7"` (in-game scale `0.88×` H / `0.80×` W).
   - **Silhouette:** Slight, luminous glade frame with delicate pointed ears and twin translucent butterfly wings swept rearward (replaces backpack).
   - **Customization Categories (5):** Glade Hue *(8 live swatches)*, Wing Vein Pattern *(planned; fluttering wings live)*, Ear Frills *(planned)*, Petal Hair Style *(4 live)*, Body Build *(3 live)*.
3. **Cultural Identity & Hub:**
   - **Culture:** Joyful dew-glade keepers who trade in seasonal songs, pollen-lanterns, and spoken promises. Every oath uttered aloud carries real weight in their sunlit courts.
   - **Starting Camp (Live):** **Lakeside Camp** `[0, 1]` — *Trailkeeper Elowen*.
   - **Planned Capital:** **Sunbell Hollow** — hanging wicker lanterns and blossom-tiled spires nestled inside a sunlit meadow amphitheater.
4. **Gameplay Kit:**
   - **Active — Gossamer Flit (`gossamer_flit` · `R` · `0 MP` · `35s CD` · *Live*):** Burst forward `9m` in a shimmer of beating wings (collision-safe) and mend yourself for `18 HP`.
   - **Combat Passive — Sunpetal Wellspring (*Live*):** `+5% Max Mana`.
   - **Utility Passive — Thistledown Glide (*Planned*):** Reduced fall damage when leaping from cliffs and ridges.
   - **Profession Passive — Pollen-Keeper (*Planned*):** `+10%` faster Herbalism gathering with a chance for extra blossoms.
5. **Available Combat Archetypes:** All classes open. **Signature affinities:** Cleric, Ranger, Mage, Shaman, Paladin.
6. **Signature Mount (*Planned*):** **Sunwing Monarch-Moth** — low-hovering giant glade butterfly with stained-glass amber wings and braided silk reins.

---

### 5. Halfling (`halfling` ↔ `goblin`)
1. **Name & Faction Alignment:** Halfling — **Dawnsworn** (Good Karma).
2. **Visual Silhouette & Customization:**
   - **Height Range:** `4'0" – 4'6"` (in-game scale `0.68×` H / `0.96×` W).
   - **Silhouette:** Small, nimble, round-cheeked hearthfolk with subtly pointed ears and expressive, quick-footed posture.
   - **Customization Categories (5):** Skin Tone *(8 live swatches)*, Rosy Cheek Tint *(planned; rosy cheeks live)*, Curly Hair Style *(4 live)*, Hair Color *(live)*, Body Build *(3 live)*.
3. **Cultural Identity & Hub:**
   - **Culture:** Cheerful river-bend farmers, caravan cooks, and quick-handed burrow-wardens who prefer a warm stewpot over battle—but fight fiercely when travelers or orchards are threatened.
   - **Starting Camp (Live):** **Meadow Camp** `[0, 0]` — *Captain Maren Holt*.
   - **Planned Capital:** **Kettlebrook** — clover-roofed hillside cottages arranged around bubbling waterwheels, market bridges, and communal bakehouses.
4. **Gameplay Kit:**
   - **Active — Hearthstep Slip (`hearthstep_slip` · `R` · `0 MP` · `35s CD` · *Live*):** Slip cleanly free of all roots and slows, gaining `+35%` movement speed for `4.5s`.
   - **Combat Passive — Small Target, Stout Heart (*Live*):** `5% Less Damage Taken`.
   - **Utility Passive — Hearthside Stamina (*Planned*):** `+20%` longer duration on camp food and hearth rest buffs.
   - **Profession Passive — Kettle-Master (*Planned*):** `+10%` bonus skill gain in Cooking and Fishing.
5. **Available Combat Archetypes:** All classes open. **Signature affinities:** Ranger, Warrior, Cleric, Rogue, Paladin.
6. **Signature Mount (*Planned*):** **Pebblebrook Crest-Hound** — woolly, floppy-eared herding mastiff wearing woven saddle-panniers and a cheerful brass bell.

---

## Duskborn Species (Bad Karma)

*"Outcasts of the ash and mire. They take what they need, trust no one, and fear nothing."*

### 6. Orc (`orc` ↔ `human`)
1. **Name & Faction Alignment:** Orc — **Duskborn** (Bad Karma).
2. **Visual Silhouette & Customization:**
   - **Height Range:** `6'8" – 7'10"` (in-game scale `1.10×` H / `1.22×` W).
   - **Silhouette:** Towering, broad-shouldered frame with heavy jawline, upturned lower tusks, and tapered ears.
   - **Customization Categories (5):** Hide Tone *(8 live swatches)*, Tusk Shape *(planned; tusks live)*, Hair & War-Braids *(4 live)*, Ash Paint & Scars *(planned)*, Body Build *(3 live)*.
3. **Cultural Identity & Hub:**
   - **Culture:** Ash-steppe forge-clans who prize self-reliance, scarred endurance, and open trials of strength. Leadership is earned in clear sight around the slag-fire, never inherited by title.
   - **Starting Camp (Live):** **Cinder Camp** `[2, 0]` — *Overseer Urzka*.
   - **Planned Capital:** **Slagspire** — black basalt bastions bolted with riveted iron ribs rising around a glowing volcanic vent.
4. **Gameplay Kit:**
   - **Active — Emberblood Surge (`emberblood_surge` · `R` · `0 MP` · `40s CD` · *Live*):** Stoker-fire races through your veins, granting `+22%` damage dealt and `+15%` movement speed for `7s`.
   - **Combat Passive — Cinderhide Vigor (*Live*):** `+5% Max Health`.
   - **Utility Passive — Iron Lung (*Planned*):** `15%` shorter stun and knockdown duration outdoors.
   - **Profession Passive — Bellows-Born (*Planned*):** `+10%` bonus yield in Smelting and Weaponsmithing.
5. **Available Combat Archetypes:** All classes open. **Signature affinities:** Warrior, Ranger, Shaman, Rogue, Warlock.
6. **Signature Mount (*Planned*):** **Ashback Tusk-Boar** — thick-plated cinder-steppe war boar ringed in forged iron tusks and coarse leather straps.

---

### 7. Dark Elf (`dark_elf` ↔ `elf`)
1. **Name & Faction Alignment:** Dark Elf — **Duskborn** (Bad Karma).
2. **Visual Silhouette & Customization:**
   - **Height Range:** `6'2" – 7'0"` (in-game scale `1.14×` H / `0.86×` W).
   - **Silhouette:** Tall, lithe twilight figure with storm-slate to night-plum skin tones and long swept pointed ears.
   - **Customization Categories (5):** Twilight Tone *(8 live swatches)*, Ear Jewelry *(planned)*, Hair Style *(4 live)*, Star-Ink Markings *(planned)*, Body Build *(3 live)*.
3. **Cultural Identity & Hub:**
   - **Culture:** Nocturnal fen-houses steeped in star-omens, razor-sharp diplomacy, and bioluminescent alchemy. They view peace as a brief pause while ledgers are rewritten in the dark.
   - **Starting Camp (Live):** **Mire Camp** `[2, 1]` — *Huntress Nyreth*.
   - **Planned Capital:** **Velvetfen** — slate-spired lantern-towers suspended over misted cypress pools lit by pale violet fungi.
4. **Gameplay Kit:**
   - **Active — Starfall Snare (`starfall_snare` · `R` · `0 MP` · `38s CD` · `18m range` · *Live*):** Hurl a twilight shard at a hostile target, dealing `18` damage and rooting it in place for `2.5s`.
   - **Combat Passive — Nightwell Pool (*Live*):** `+5% Max Mana`.
   - **Utility Passive — Fen-Stalker’s Tread (*Planned*):** Quieter approach radius around hostile scouts at night.
   - **Profession Passive — Nightshade Distiller (*Planned*):** `+10%` bonus potency or extra charges when brewing tonics and poisons.
5. **Available Combat Archetypes:** All classes open. **Signature affinities:** Ranger, Cleric, Rogue, Mage, Warlock.
6. **Signature Mount (*Planned*):** **Velvet-Mane Fenstalker** — sleek nocturnal panther with plumed ears, violet-dusted coat, and silent padded paws.

---

### 8. Gnome (`gnome` ↔ `dwarf`)
1. **Name & Faction Alignment:** Gnome — **Duskborn** (Bad Karma).
2. **Visual Silhouette & Customization:**
   - **Height Range:** `4'0" – 4'5"` (in-game scale `0.64×` H / `0.85×` W).
   - **Silhouette:** Compact, energetic trickster frame with large expressive head, wide sweeping pointed ears, and lichen-slate skin tones.
   - **Customization Categories (5):** Skin Tone *(8 live swatches)*, Ear Size & Clips *(planned; big ears live)*, Hair Style *(4 live)*, Goggles & Soot Marks *(planned)*, Body Build *(3 live)*.
3. **Cultural Identity & Hub:**
   - **Culture:** Rogue boiler-tinkers and pressure-valve inventors exiled to the ash ridges for reckless experiments. To them, safety regulations are just clues pointing toward the most interesting results.
   - **Starting Camp (Live):** **Cinder Camp** `[2, 0]` — *Overseer Urzka*.
   - **Planned Capital:** **Kettleworks** — clattering tiers of copper pipes, steam chimneys, and wire-pulley gondolas bolted across a dry gorge.
4. **Gameplay Kit:**
   - **Active — Shock-Coil Ward (`shock_coil_ward` · `R` · `0 MP` · `42s CD` · *Live*):** Discharge a crackling coil pulse within `7m`, dealing `20` damage and slowing nearby enemies by `40%` for `4s` while granting yourself `15%` reduced damage taken for `5s`.
   - **Combat Passive — Insulated Plating (*Live*):** `5% Less Damage Taken`.
   - **Utility Passive — Quick-Patch Kit (*Planned*):** Lower equipment repair costs and faster camp gizmo interactions.
   - **Profession Passive — Brass-Spark Tinker (*Planned*):** `+10%` bonus skill gain in Engineering and Jewelcutting.
5. **Available Combat Archetypes:** All classes open. **Signature affinities:** Warrior, Ranger, Mage, Rogue, Warlock.
6. **Signature Mount (*Planned*):** **Brassboiler Strider** — two-legged clockwork-and-steam walker vented with twin whistling copper stacks.

---

### 9. Dark Fae (`dark_fae` ↔ `fae`)
1. **Name & Faction Alignment:** Dark Fae — **Duskborn** (Bad Karma).
2. **Visual Silhouette & Customization:**
   - **Height Range:** `4'10" – 5'7"` (in-game scale `0.88×` H / `0.80×` W).
   - **Silhouette:** Elusive twilight sprite frame with tapered ears and jagged dusk-violet moth wings swept rearward (replaces backpack).
   - **Customization Categories (5):** Dusk Hue *(8 live swatches)*, Jagged Wing Trim *(planned; fluttering moth wings live)*, Antlered Ear Pins *(planned)*, Hair Style *(4 live)*, Body Build *(3 live)*.
3. **Cultural Identity & Hub:**
   - **Culture:** Wry bramble-courts that enforce crooked bargains, guard moon-bogs, and mock sunlit etiquette. Their humor is sharp, their patience is long, and every favor has fine print.
   - **Starting Camp (Live):** **Mire Camp** `[2, 1]` — *Huntress Nyreth*.
   - **Planned Capital:** **Thornveil** — woven briar-domes hanging above black bogwater, marked by bobbing cold-fire moths.
4. **Gameplay Kit:**
   - **Active — Mothdust Shift (`mothdust_shift` · `R` · `0 MP` · `35s CD` · *Live*):** Scatter briar mothdust around your position (`6.5m`), dealing `24` damage over `6s` (`8` every `2s`) to nearby enemies, then blink forward `7.5m` (collision-safe).
   - **Combat Passive — Briar-Sap Reserve (*Live*):** `+5% Max Mana`.
   - **Utility Passive — Dusk-Flutter (*Planned*):** Reduced fall damage and softer landing sound in shadowed zones.
   - **Profession Passive — Spore-Harvester (*Planned*):** `+10%` bonus yield gathering fungi, moss, and reagent roots.
5. **Available Combat Archetypes:** All classes open. **Signature affinities:** Cleric, Ranger, Warlock, Rogue, Mage.
6. **Signature Mount (*Planned*):** **Nightwing Briar-Moth** — giant dusky atlas moth with tattered violet-veined wings that hovers low over mire pools.

---

### 10. Goblin (`goblin` ↔ `halfling`)
1. **Name & Faction Alignment:** Goblin — **Duskborn** (Bad Karma).
2. **Visual Silhouette & Customization:**
   - **Height Range:** `4'0" – 4'6"` (in-game scale `0.68×` H / `0.88×` W).
   - **Silhouette:** Scrappy, wiry raider build with sweeping horizontal ears, angled brows, hooked nose, sly grin, and chartreuse-to-ochre hide tones.
   - **Customization Categories (5):** Moss-Hide Tone *(8 live swatches)*, Ear Notch & Rings *(planned; sweeping ears live)*, Hair Style *(4 live)*, Nose & Grin Paint *(planned; goblin face live)*, Body Build *(3 live)*.
3. **Cultural Identity & Hub:**
   - **Culture:** Shrewd canyon scavengers, bargain-brokers, and rope-bridge raiders who turn abandoned salvage into thriving bazaars. Every coin tells a story—usually one someone else forgot to guard.
   - **Starting Camp (Live):** **Cinder Camp** `[2, 0]` — *Overseer Urzka*.
   - **Planned Capital:** **Rattlecrag** — rickety tin-and-timber bazaar ledges connected by swinging rope bridges and pulley crates inside a red-dust ravine.
4. **Gameplay Kit:**
   - **Active — Scramble & Scatter (`scramble_and_scatter` · `R` · `0 MP` · `35s CD` · *Live*):** Toss a noisy scrap burst that slows enemies within `6m` by `35%` for `3s`, while you bolt away at `+30%` movement speed for `4s`.
   - **Combat Passive — Duck & Weave (*Live*):** `5% Less Damage Taken`.
   - **Utility Passive — Sly Appraiser (*Planned*):** `+5%` extra gold when selling salvage to camp merchants.
   - **Profession Passive — Scrap-Sifter (*Planned*):** `+10%` bonus components salvaged when breaking down gear.
5. **Available Combat Archetypes:** All classes open. **Signature affinities:** Rogue, Ranger, Warrior, Warlock, Shaman.
6. **Signature Mount (*Planned*):** **Crag-Runner Rock-Hyena** — wiry, grin-jawed canyon scavenger-hound rigged with rope harnesses and clinking brass lanterns.

---

## Trademark & IP Overlap Review (Pre-Launch Guide)

All custom mechanics, capitals, mounts, cultures, passive names, and active abilities in this roster are **100% original descriptive inventions** using zero proprietary proper nouns. Before any commercial launch, run a standard trademark clearance search (e.g., USPTO / EUIPO / CIPO) on the items below, or swap in one of the original rename ideas directly inside `shared/constants.js`:

| Current Term | Risk Level | Notes | Safe Original Alternatives |
| --- | --- | --- | --- |
| **Verdant Realms** *(title)* | Moderate (Title) | Plain English words, though generic fantasy titles frequently collide in game trademark registries (Class 9 / Class 41). | *Lantern & Mire*, *Bramblebound*, *Sunbell Frontier*, *Greenmarch Online* |
| **Dawnsworn / Duskborn** *(factions)* | Low–Moderate | Descriptive compound words commonly coined by indie studios; worth a quick registry check if trademarking faction logos. | *Sunward Compact* / *Ashbound Pact*, *Lanternkeep* / *Cinderveil*, *Daywatch* / *Nightmarch* |
| **Halfling** *(species)* | Low (Generic Term) | Historically grounded in Scottish/Scots word *halflin* and widely used across public-domain fantasy, though heavily associated with commercial tabletop genres. | *Kettlefolk*, *Hearthling*, *Cloverkin*, *Brookfolk* |
| **Orc** *(species)* | Low (Generic Term) | Derived from Old English *orcneas* / Latin *orcus* and universally treated as a generic fantasy archetype; avoid copying specific commercial sub-clan names. | *Slagkin*, *Ashborn*, *Cinderfolk*, *Tuskguard* |
| **Human, Elf, Dark Elf, Dwarf, Gnome, Fae, Dark Fae, Goblin** | Very Low (Folklore) | Public-domain European & Nordic folklore roots (*álfar*, *dökkálfar*, *dvergar*, *gnomus*, *fae*, *gobelin*). | *Wayfarer*, *Reed-Elf / Fen-Elf*, *Kilnfolk*, *Sparkkin*, *Sunfae / Briarfae*, *Rattlekin* |
| **Planned Capitals** *(Highlantern, Slagspire, Glasswater Bower, Velvetfen, Kilnhaven, Kettleworks, Sunbell Hollow, Thornveil, Kettlebrook, Rattlecrag)* | Low | Original two-word descriptive compounds tied to Verdant Realms' own biome art; check exact matches if registering game-world place names. | Swap individual compound stems in `shared/constants.js` (`profile.plannedCapital`). |
| **Class Archetypes** *(Warrior, Ranger, Cleric, Paladin, Rogue, Mage, Shaman, Warlock)* | Very Low (Generic) | Universal dictionary / historical role nouns shared across hundreds of fantasy games. | *Vanguard*, *Bowman*, *Mender*, *Oathbearer*, *Cutpurse*, *Weaver*, *Ash-Caller*, *Hexer* |
| **Active & Passive Names** | Very Low | All 10 active abilities and 30 passives are newly written, transformative mechanics using plain English compound imagery. | Editable one-line labels in `shared/constants.js` (`ABILITIES` and `RACES.<id>.profile.passives`). |
