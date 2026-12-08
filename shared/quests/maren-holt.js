/**
 * Quest Chain: Captain Maren Holt (Meadow Camp — Dawnsworn)
 *
 * Full 5-quest chain (Step 1):
 *   1. Defeat 6 Meadow Slimes (Meadow Camp)
 *   2. Defeat 8 Thorn Beetles (Meadow Camp)
 *   3. Deliver a message to Trailkeeper Elowen (Lakeside Wilds)
 *   4. Defeat 10 Bramble Wolves (North Crossing)
 *   5. Defeat the Briar Bear (center of North Crossing)
 *
 * Rewards grow at every step and exceed the XP/gold earned from the defeated monsters.
 */

export default [
  {
    id: 'maren_1_meadow_edge',
    name: 'Clearing the Meadow Edge',
    giver: 'maren_holt',
    turnIn: 'maren_holt',
    requires: null,
    objectives: [
      {
        type: 'defeat_monster',
        monsterType: 'meadow_slime',
        count: 6,
        label: 'Meadow Slimes',
      },
    ],
    rewards: { xp: 240, gold: 60 },
    text: {
      offer:
        'Welcome to Meadow Camp, recruit! Before I send you down the frontier road, I need the grass near our tents kept clear. Head northwest just past the blue safe-zone ring and defeat 6 Meadow Slimes before they chew through our supply crates.',
      reminder:
        'Those Meadow Slimes gather in the grass northwest of camp, just outside our blue safe-zone ring. Return to me once you have cleared 6 of them.',
      complete:
        'Clean work and steady footing! The quartermaster can finally sleep without finding green goo on the flour sacks. Take this coin and catch your breath — I have harder work ahead.',
    },
  },
  {
    id: 'maren_2_thorn_shells',
    name: 'Hard Shells in the Grass',
    giver: 'maren_holt',
    turnIn: 'maren_holt',
    requires: 'maren_1_meadow_edge',
    objectives: [
      {
        type: 'defeat_monster',
        monsterType: 'thorn_beetle',
        count: 8,
        label: 'Thorn Beetles',
      },
    ],
    rewards: { xp: 450, gold: 115 },
    text: {
      offer:
        'Good news travels slowly, trouble travels fast. A clutch of Thorn Beetles has been digging burrows northeast of the camp, right along the approach toward the forest path. Circle out past the safe zone to the northeast and defeat 8 Thorn Beetles.',
      reminder:
        'Look northeast of Meadow Camp for the amber-backed Thorn Beetles. Bring word back to me when 8 have been driven off.',
      complete:
        'Well done! Their shells are thick enough to chip a careless blade, yet you handled them without fuss. Our scouts can use the eastern trail safely again.',
    },
  },
  {
    id: 'maren_3_shore_dispatch',
    name: 'Word for the Shore',
    giver: 'maren_holt',
    turnIn: 'elowen',
    requires: 'maren_2_thorn_shells',
    objectives: [], // Message quest: no combat objectives, different turn-in NPC
    rewards: { xp: 520, gold: 140 },
    text: {
      offer:
        'Now that the meadow perimeter is holding, Trailkeeper Elowen needs our patrol ledger before nightfall. Follow the dirt road straight south across the border into Lakeside Wilds and hand this sealed dispatch to Elowen beside her trail campfire — stay alert, there is no safe zone there. Return to me afterward if you are eager to scout the woods.',
      reminder:
        'Lakeside Wilds lies straight south of Meadow Camp along the southern dirt road. Speak with Trailkeeper Elowen beside her trail campfire to deliver the dispatch.',
      complete:
        'Ah, Maren always keeps her word — and her ink dry! Thank you for making the journey down to the water, traveler. Tell the Captain our shoreline holds firm, and take these supplies for your trouble.',
    },
  },
  {
    id: 'maren_4_road_prowlers',
    name: 'Prowlers on the Road',
    giver: 'maren_holt',
    turnIn: 'maren_holt',
    requires: 'maren_3_shore_dispatch',
    objectives: [
      {
        type: 'defeat_monster',
        monsterType: 'bramble_wolf',
        count: 10,
        label: 'Bramble Wolves',
      },
    ],
    rewards: { xp: 980, gold: 260 },
    text: {
      offer:
        'Glad to have you back from the shore! Word just came in that Duskborn horns across the valley have stirred up the forest packs. Follow the dirt path east into North Crossing and defeat 10 Bramble Wolves prowling the northern woods — keep watch for enemy travelers on the road.',
      reminder:
        'Follow the dirt path east into North Crossing and search the pine woods north of the road for Bramble Wolves. Stay sharp out there.',
      complete:
        'Ten wolves thinned from the packs — our couriers will thank you for every quiet mile. Only one threat still claims the heart of North Crossing.',
    },
  },
  {
    id: 'maren_5_glade_monarch',
    name: 'The Monarch of the Glade',
    giver: 'maren_holt',
    turnIn: 'maren_holt',
    requires: 'maren_4_road_prowlers',
    objectives: [
      {
        type: 'defeat_monster',
        monsterType: 'briar_bear',
        count: 1,
        label: 'Briar Bear',
      },
    ],
    rewards: { xp: 1450, gold: 420 },
    text: {
      offer:
        'This is the stoutest task I can ask of you. An enormous Briar Bear has claimed the sunlit clearing right in the center of North Crossing, swatting aside every patrol that tries to pass. Follow the dirt path east to the clearing, bring an ally if you can, and defeat the Briar Bear.',
      reminder:
        'The Briar Bear guards the central clearing of North Crossing, straight east along the dirt road. A teammate makes the fight much safer!',
      complete:
        'You actually brought down the Briar Bear! The whole camp will speak your name tonight by the fire. Wear this reward with pride, defender of the Dawnsworn — Meadow Camp owes you a real debt.',
    },
  },
];
