/**
 * Quest Chain: Pondkeeper Brin Fennick (Lakeside Wilds — Dawnsworn)
 *
 * Shore-side side chain (Lakeside enrichment):
 *   1. Clear the pond slimes clogging the nets
 *   2. Drive off reed beetles stealing bait
 *   3. Calm the brook wisps spooking the fish
 *   4. Deliver a fresh catch to Trailkeeper Elowen (message quest)
 *
 * Rewards are slightly below the main Maren Holt chain but still exceed kill XP/gold.
 */

export default [
  {
    id: 'fenn_1_slimy_nets',
    name: 'Slimy Nets',
    giver: 'brin_fennick',
    turnIn: 'brin_fennick',
    requires: null,
    objectives: [
      {
        type: 'defeat_monster',
        monsterType: 'pond_slime',
        count: 6,
        label: 'Pond Slimes',
      },
    ],
    rewards: { xp: 260, gold: 62 },
    text: {
      offer:
        'Those pond slimes love to wrap themselves around my nets and drag them under — lost three good ones this week alone. The slimes gather northwest of the clearing, just past the reeds. Clear out 6 Pond Slimes and I will have room to cast again.',
      reminder:
        'The pond slimes bob around the reed-beds northwest of the clearing near the big pond at -42,42. Bring back 6 cleared.',
      complete:
        'Nets are breathing again, thanks to you! The water is a little clearer already. I have a bit more shore trouble if you have the time.',
    },
  },
  {
    id: 'fenn_2_bait_thieves',
    name: 'Bait Thieves',
    giver: 'brin_fennick',
    turnIn: 'brin_fennick',
    requires: 'fenn_1_slimy_nets',
    objectives: [
      {
        type: 'defeat_monster',
        monsterType: 'reed_beetle',
        count: 8,
        label: 'Reed Beetles',
      },
    ],
    rewards: { xp: 420, gold: 108 },
    text: {
      offer:
        'Next are the reed beetles — big amber beetles that snap up my bait barrels and chew through net lines. They patrol the eastern reeds beyond the dock, near the road toward Sunlit Glade. Drive off 8 Reed Beetles and my bait will last the night.',
      reminder:
        'Look east of the clearing for the amber Reed Beetles along the road edge. I need 8 dealt with.',
      complete:
        'That ought to keep my barrels shut! Even the pond seems calmer when those chitin heads are gone.',
    },
  },
  {
    id: 'fenn_3_wisp_lanterns',
    name: 'Wisp Lanterns',
    giver: 'brin_fennick',
    turnIn: 'brin_fennick',
    requires: 'fenn_2_bait_thieves',
    objectives: [
      {
        type: 'defeat_monster',
        monsterType: 'brook_wisp',
        count: 6,
        label: 'Brook Wisps',
      },
    ],
    rewards: { xp: 540, gold: 148 },
    text: {
      offer:
        'The last nuisance is the brook wisps — floating lights that spook the trout and tangle my lines with cold. They drift over the southeastern pools near the small pond. Calm 6 Brook Wisps and the evening catch will be ours.',
      reminder:
        'Seek the pale Brook Wisps drifting over the southeastern pools near the smaller pond. I need 6 quieted.',
      complete:
        'You quieted them! The water is still again, and the trout are rising. One last favor, if you will carry it.',
    },
  },
  {
    id: 'fenn_4_fresh_catch',
    name: 'A Fresh Catch for the Trail',
    giver: 'brin_fennick',
    turnIn: 'elowen',
    requires: 'fenn_3_wisp_lanterns',
    objectives: [], // Message quest: carry the catch to Trailkeeper Elowen
    rewards: { xp: 620, gold: 165 },
    text: {
      offer:
        'I packed a fresh stringer for Trailkeeper Elowen — she watches the north road and could use a warm meal. Follow the little trail north to the crossroads campfire and hand the catch to Elowen beside her fire. She will know what to do.',
      reminder:
        'Trailkeeper Elowen waits by her campfire at the northwestern crossroads, -7.8,-8.2. Deliver the fresh catch to her.',
      complete:
        'A fresh catch from Brin? You have my thanks — and his. Tell him the shoreline holds, and tell Maren in Meadow Camp we are grateful for travelers like you.',
    },
  },
];
