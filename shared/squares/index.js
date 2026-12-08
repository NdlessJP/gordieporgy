/**
 * Map Square Registry — 4 × 4 Low-Level Area (16 Squares, 800 × 800 world units)
 *
 * Adding a new square to the world only requires:
 *   1. Creating a data file in `shared/squares/<your-square>.js`
 *   2. Importing and adding it to `MAP_SQUARES` below
 *
 * 1 camp per team placed in opposite far corners (~848.5u apart), with 180° rotational
 * symmetry around the map center (col' = 3 - col, row' = 3 - row):
 *
 *   Row 0 (north): Meadow Camp [0,0]* | North Crossing [1,0] | Whispering Pines [2,0] | Cragwatch Ridge [3,0]
 *   Row 1:         Lakeside Wilds [0,1]| Sunlit Glade [1,1]   | Sunken Hollow [2,1]    | Charred Thicket [3,1]
 *   Row 2:         Cloverbrook [0,2]   | Bramble Basin [1,2]  | Ashen Scrub [2,2]      | Mire Wilds [3,2]
 *   Row 3 (south): Mossy Bluffs [0,3]  | Duskwood Fringe [1,3]| South Crossing [2,3]   | Cinder Camp [3,3]*
 *
 *   (* = starting team camp with safe zone: Meadow Camp = Dawnsworn, Cinder Camp = Duskborn)
 */

// Row 0 (North)
import meadowCamp from './meadow-camp.js';
import northCrossing from './north-crossing.js';
import whisperingPines from './whispering-pines.js';
import cragwatchRidge from './cragwatch-ridge.js';

// Row 1
import lakesideWilds from './lakeside-wilds.js';
import sunlitGlade from './sunlit-glade.js';
import sunkenHollow from './sunken-hollow.js';
import charredThicket from './charred-thicket.js';

// Row 2
import cloverbrook from './cloverbrook.js';
import brambleBasin from './bramble-basin.js';
import ashenScrub from './ashen-scrub.js';
import mireWilds from './mire-wilds.js';

// Row 3 (South)
import mossyBluffs from './mossy-bluffs.js';
import duskwoodFringe from './duskwood-fringe.js';
import southCrossing from './south-crossing.js';
import cinderCamp from './cinder-camp.js';

export const MAP_SQUARES = [
  // Row 0
  meadowCamp,
  northCrossing,
  whisperingPines,
  cragwatchRidge,
  // Row 1
  lakesideWilds,
  sunlitGlade,
  sunkenHollow,
  charredThicket,
  // Row 2
  cloverbrook,
  brambleBasin,
  ashenScrub,
  mireWilds,
  // Row 3
  mossyBluffs,
  duskwoodFringe,
  southCrossing,
  cinderCamp,
];
