/**
 * Quest Chain: Varn Slack — Mire Fisher (Mire Wilds — Duskborn)
 *
 * Swamp-side mirror of Pondkeeper Brin's chain:
 *   1. Clear bog slimes from the nets
 *   2. Drive off mire beetles stealing bait
 *   3. Calm mire wisps spooking the catch
 *   4. Deliver a fresh catch to Huntress Nyreth
 */

export default [
  {
    id: 'varn_1_slime_nets',
    name: 'Mire Nets',
    giver: 'varn_slack',
    turnIn: 'varn_slack',
    requires: null,
    objectives: [
      {
        type: 'defeat_monster',
        monsterType: 'bog_slime',
        count: 6,
        label: 'Bog Slimes',
      },
    ],
    rewards: { xp: 260, gold: 62 },
    text: {
      offer:
        'Bog slimes keep crusting my nets with muck — three casts and they are sunk. They wallow northeast of the clearing, near the big murky pool. Clear out 6 Bog Slimes so I can keep a line wet.',
      reminder:
        'Bog slimes wallow northeast of the clearing near the big murky pool at 42,-42. I need 6 cleared.',
      complete:
        'Nets pull clean again! You have saved me a morning of scraping. If you have time, the beetles are next.',
    },
  },
  {
    id: 'varn_2_bait_thieves',
    name: 'Bait Burrowers',
    giver: 'varn_slack',
    turnIn: 'varn_slack',
    requires: 'varn_1_slime_nets',
    objectives: [
      {
        type: 'defeat_monster',
        monsterType: 'mire_beetle',
        count: 8,
        label: 'Mire Beetles',
      },
    ],
    rewards: { xp: 420, gold: 108 },
    text: {
      offer:
        'Mire beetles chew straight through my bait barrels — they love the stink of bog bait. They patrol west of the mire near the reeds. Drive off 8 Mire Beetles and I will not lose another night’s lures.',
      reminder:
        'Seek the dark Mire Beetles west of the clearing along the reed-beds. I need 8 dealt with.',
      complete:
        'Barrels are whole again! You are worth more than any scare-pole I could build.',
    },
  },
  {
    id: 'varn_3_wisp_lanterns',
    name: 'Wisp Lights',
    giver: 'varn_slack',
    turnIn: 'varn_slack',
    requires: 'varn_2_bait_thieves',
    objectives: [
      {
        type: 'defeat_monster',
        monsterType: 'mire_wisp',
        count: 6,
        label: 'Mire Wisps',
      },
    ],
    rewards: { xp: 540, gold: 148 },
    text: {
      offer:
        'The mire wisps are worst — they lure fish with cold light and tangle lines with bog chill. They drift over the southern pools near the campfire. Calm 6 Mire Wisps and the catch will come easy.',
      reminder:
        'Pale Mire Wisps drift over the southern pools near the scout campfire. Quiet 6 of them.',
      complete:
        'Waters still, lights dimmed. You have a steady hand for swamp work.',
    },
  },
  {
    id: 'varn_4_fresh_catch',
    name: 'A Catch for the Huntress',
    giver: 'varn_slack',
    turnIn: 'nyreth',
    requires: 'varn_3_wisp_lanterns',
    objectives: [],
    rewards: { xp: 620, gold: 165 },
    text: {
      offer:
        'One last run — I packed a fresh stringer for Huntress Nyreth. She keeps watch by the clearing campfire and could use a hot meal. Follow the path to the center of the mire and hand the catch to Nyreth beside her fire.',
      reminder:
        'Huntress Nyreth waits by her campfire at the center clearing, 7.8,8.2. Deliver the fresh catch to her.',
      complete:
        'A fresh catch from Varn? The mire provides yet. Tell him the fen holds, and tell Overseer Urzka in Cinder Camp we are grateful for travelers like you.',
    },
  },
];
