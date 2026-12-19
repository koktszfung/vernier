/**
 * VERNIER — Complete 30-Level Handcrafted Campaign (5 Chapters × 6 Levels)
 * Every single level is verified by exact BFS and ablation-audited for:
 *  - Exact minimum-move solution (par)
 *  - Zero redundant pivots
 *  - Load-bearing chapter mechanics (sweeps, ratchets, parity crowns, coupled links, intermesh scissors)
 */

export const CHAPTERS = [
  {
    id: 1,
    roman: 'I',
    name: 'The Arbor',
    tagline: 'Pins, circular sweeps, keystones, and mechanical burrs.',
  },
  {
    id: 2,
    roman: 'II',
    name: 'The Escapement',
    tagline: 'One-way ratchet gears and neutral slate counterweights.',
  },
  {
    id: 3,
    roman: 'III',
    name: 'The Crown',
    tagline: 'Corner couplers that cross parity and turn pieces as one.',
  },
  {
    id: 4,
    roman: 'IV',
    name: 'The Linkage',
    tagline: 'Parallel belts, counter-gears, straddle jams, and mid-air scissors.',
  },
  {
    id: 5,
    roman: 'V',
    name: 'Grand Complication',
    tagline: 'Every horological movement united in six masterworks.',
  },
];

export const LEVELS = [
  // =========================================================================
  // CHAPTER I — THE ARBOR
  // =========================================================================
  {
    id: '1-1',
    chapter: 1,
    indexInChapter: 1,
    name: 'First Turn',
    subtitle: 'Turn the brass pin to swing the arm into its recess.',
    par: 1,
    rows: 5,
    cols: 5,
    walls: [],
    pivots: [{ kind: 'cell', r: 2, c: 2 }],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 2], [2, 3], [2, 4]],
        target: { cells: [[2, 2], [3, 2], [4, 2]] },
      },
    ],
  },

  {
    id: '1-2',
    chapter: 1,
    indexInChapter: 2,
    name: 'The Detour',
    subtitle: 'Every arm sweeps a true circular arc — stoppers guard the quadrant.',
    par: 3,
    rows: 5,
    cols: 5,
    walls: [[3, 3]],
    pivots: [{ kind: 'cell', r: 2, c: 2 }],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 2], [2, 3], [2, 4]],
        target: { cells: [[2, 2], [3, 2], [4, 2]] },
      },
    ],
  },

  {
    id: '1-3',
    chapter: 1,
    indexInChapter: 3,
    name: 'Cartwheel',
    subtitle: 'Step from one pin to the next to walk across the plate.',
    par: 4,
    rows: 5,
    cols: 7,
    walls: [[1, 3]],
    pivots: [
      { kind: 'cell', r: 2, c: 2 },
      { kind: 'cell', r: 2, c: 4 },
    ],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 2], [1, 2], [0, 2]],
        target: { cells: [[2, 4], [3, 4], [4, 4]] },
      },
    ],
  },

  {
    id: '1-4',
    chapter: 1,
    indexInChapter: 4,
    name: 'Keystone',
    subtitle: 'Match the gold star jewel to its engraved socket.',
    par: 4,
    rows: 5,
    cols: 5,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1 },
      { kind: 'cell', r: 3, c: 1 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2], [2, 3]],
        target: { cells: [[2, 1], [2, 2], [2, 3]], jewelCell: [2, 3] },
      },
    ],
  },

  {
    id: '1-5',
    chapter: 1,
    indexInChapter: 5,
    name: 'Two Hands',
    subtitle: 'Clear one arm aside so the other can complete its sweep.',
    par: 8,
    rows: 5,
    cols: 6,
    walls: [[4, 3]],
    pivots: [
      { kind: 'cell', r: 2, c: 1 },
      { kind: 'cell', r: 2, c: 2 },
      { kind: 'cell', r: 2, c: 4 },
    ],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 1], [1, 1], [1, 2]],
        target: { cells: [[3, 0], [2, 0], [2, 1]] },
      },
      {
        color: 'cobalt',
        cells: [[2, 2], [2, 3], [2, 4]],
        target: { cells: [[2, 2], [2, 3], [2, 4]] },
      },
    ],
  },

  {
    id: '1-6',
    chapter: 1,
    indexInChapter: 6,
    name: 'The Exchange',
    subtitle: 'Trade places across the five-pin cross.',
    par: 14,
    rows: 5,
    cols: 5,
    walls: [[0, 2], [4, 2]],
    pivots: [
      { kind: 'cell', r: 2, c: 1 },
      { kind: 'cell', r: 2, c: 2 },
      { kind: 'cell', r: 2, c: 3 },
      { kind: 'cell', r: 1, c: 2 },
      { kind: 'cell', r: 3, c: 2 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [1, 1]],
        target: { cells: [[2, 3], [1, 3]], jewelCell: [2, 3] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[2, 3], [1, 3]],
        target: { cells: [[2, 1], [1, 1]], jewelCell: [2, 1] },
      },
    ],
  },

  // =========================================================================
  // CHAPTER II — THE ESCAPEMENT
  // =========================================================================
  {
    id: '2-1',
    chapter: 2,
    indexInChapter: 1,
    name: 'One Way',
    subtitle: 'Serrated ratchet pins turn in their engraved direction only.',
    par: 3,
    rows: 5,
    cols: 5,
    walls: [],
    pivots: [{ kind: 'cell', r: 2, c: 2, dir: 'cw' }],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 2], [1, 2], [0, 2]],
        target: { cells: [[2, 2], [2, 1], [2, 0]] },
      },
    ],
  },

  {
    id: '2-2',
    chapter: 2,
    indexInChapter: 2,
    name: 'The Valve',
    subtitle: 'Step onto the ratchet knowing you cannot wind back.',
    par: 4,
    rows: 5,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, dir: 'both' },
      { kind: 'cell', r: 2, c: 3, dir: 'cw' },
    ],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 1], [1, 1], [0, 1]],
        target: { cells: [[4, 3], [3, 3], [2, 3]] },
      },
    ],
  },

  {
    id: '2-3',
    chapter: 2,
    indexInChapter: 3,
    name: 'Counter-Tick',
    subtitle: 'Three clockwise ticks, then three counter-clockwise.',
    par: 6,
    rows: 5,
    cols: 7,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 2, dir: 'cw' },
      { kind: 'cell', r: 2, c: 4, dir: 'ccw' },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 2], [3, 2], [4, 2]],
        target: { cells: [[0, 4], [1, 4], [2, 4]], jewelCell: [0, 4] },
      },
    ],
  },

  {
    id: '2-4',
    chapter: 2,
    indexInChapter: 4,
    name: 'Polar Ratchet',
    subtitle: 'Invert the keystone without reversing the arbor.',
    par: 6,
    rows: 5,
    cols: 7,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 2, dir: 'cw' },
      { kind: 'cell', r: 3, c: 2, dir: 'both' },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 2], [2, 3], [2, 4]],
        target: { cells: [[2, 4], [2, 3], [2, 2]], jewelCell: [2, 4] },
      },
    ],
  },

  {
    id: '2-5',
    chapter: 2,
    indexInChapter: 5,
    name: 'Slate Tumbler',
    subtitle: 'Slate pieces have no recess — move them aside to open the path.',
    par: 9,
    rows: 5,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, dir: 'cw' },
      { kind: 'cell', r: 2, c: 2, dir: 'both' },
      { kind: 'cell', r: 2, c: 3, dir: 'both' },
      { kind: 'cell', r: 3, c: 3, dir: 'cw' },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [3, 1]],
        target: { cells: [[2, 3], [2, 4]], jewelCell: [2, 3] },
      },
      {
        color: 'slate',
        cells: [[2, 3], [3, 3], [2, 2]],
        target: null,
      },
    ],
  },

  {
    id: '2-6',
    chapter: 2,
    indexInChapter: 6,
    name: 'Perpetual Motion',
    subtitle: 'Two hands threaded between opposing escapements.',
    par: 10,
    rows: 5,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, dir: 'cw' },
      { kind: 'cell', r: 2, c: 2, dir: 'both' },
      { kind: 'cell', r: 2, c: 3, dir: 'both' },
      { kind: 'cell', r: 2, c: 4, dir: 'ccw' },
      { kind: 'cell', r: 1, c: 2, dir: 'both' },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [1, 1]],
        target: { cells: [[2, 1], [2, 0]], jewelCell: [2, 1] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[2, 4], [3, 4]],
        target: { cells: [[1, 3], [1, 2]], jewelCell: [1, 3] },
      },
    ],
  },

  // =========================================================================
  // CHAPTER III — THE CROWN
  // =========================================================================
  {
    id: '3-1',
    chapter: 3,
    indexInChapter: 1,
    name: 'Off By One',
    subtitle: 'Corner crowns turn every touching piece and cross the checkerboard.',
    par: 2,
    rows: 5,
    cols: 5,
    walls: [],
    pivots: [
      { kind: 'vertex', r: 1, c: 1 },
      { kind: 'cell', r: 2, c: 2 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[1, 1], [1, 2]],
        target: { cells: [[2, 3], [2, 2]], jewelCell: [2, 3] },
      },
    ],
  },

  {
    id: '3-2',
    chapter: 3,
    indexInChapter: 2,
    name: 'Tandem',
    subtitle: 'Every piece kissing a crown locks together and swings as one.',
    par: 5,
    rows: 5,
    cols: 5,
    walls: [],
    pivots: [
      { kind: 'vertex', r: 1, c: 1 },
      { kind: 'cell', r: 2, c: 3 },
    ],
    pieces: [
      {
        color: 'vermilion',
        cells: [[1, 1], [2, 1]],
        target: { cells: [[2, 1], [2, 2]] },
      },
      {
        color: 'cobalt',
        cells: [[2, 2], [2, 3]],
        target: { cells: [[1, 1], [1, 0]] },
      },
    ],
  },

  {
    id: '3-3',
    chapter: 3,
    indexInChapter: 3,
    name: 'Uncouple',
    subtitle: 'Peel one piece off the crown before swinging the other.',
    par: 5,
    rows: 6,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 3, c: 1 },
      { kind: 'vertex', r: 2, c: 2 },
      { kind: 'cell', r: 3, c: 4 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[3, 1], [3, 2]],
        target: { cells: [[3, 1], [3, 0]], jewelCell: [3, 1] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[3, 3], [3, 4], [2, 4]],
        target: { cells: [[1, 1], [2, 1], [2, 2]], jewelCell: [1, 1] },
      },
    ],
  },

  {
    id: '3-4',
    chapter: 3,
    indexInChapter: 4,
    name: 'The Hitchhiker',
    subtitle: 'The lone cobalt tile has no pin — escort it across twin crowns.',
    par: 11,
    rows: 5,
    cols: 6,
    walls: [[0, 3], [4, 2]],
    pivots: [
      { kind: 'cell', r: 2, c: 1 },
      { kind: 'vertex', r: 1, c: 2 },
      { kind: 'vertex', r: 2, c: 3 },
      { kind: 'cell', r: 2, c: 4 },
    ],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 1], [2, 2], [1, 2]],
        target: { cells: [[1, 2], [0, 2], [0, 1]] },
      },
      {
        color: 'cobalt',
        cells: [[1, 3]],
        target: { cells: [[2, 3]] },
      },
    ],
  },

  {
    id: '3-5',
    chapter: 3,
    indexInChapter: 5,
    name: 'Parity Exchange',
    subtitle: 'Swap across opposite squares of the watch plate.',
    par: 11,
    rows: 5,
    cols: 6,
    walls: [[0, 2], [4, 3]],
    pivots: [
      { kind: 'cell', r: 2, c: 1 },
      { kind: 'vertex', r: 1, c: 2 },
      { kind: 'vertex', r: 2, c: 2 },
      { kind: 'cell', r: 2, c: 4 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2]],
        target: { cells: [[3, 4], [2, 4]], jewelCell: [3, 4] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[2, 4], [2, 3]],
        target: { cells: [[3, 1], [2, 1]], jewelCell: [3, 1] },
      },
    ],
  },

  {
    id: '3-6',
    chapter: 3,
    indexInChapter: 6,
    name: 'The Sovereign',
    subtitle: 'Twin crowns and a slate tumbler guard the central seat.',
    par: 11,
    rows: 6,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1 },
      { kind: 'vertex', r: 2, c: 2 },
      { kind: 'vertex', r: 3, c: 3 },
      { kind: 'cell', r: 3, c: 4 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2]],
        target: { cells: [[2, 2], [3, 2]], jewelCell: [2, 2] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[3, 4], [3, 3]],
        target: { cells: [[2, 3], [3, 3]], jewelCell: [2, 3] },
      },
      {
        color: 'slate',
        cells: [[2, 3], [1, 3]],
        target: null,
      },
    ],
  },

  // =========================================================================
  // CHAPTER IV — THE LINKAGE
  // =========================================================================
  {
    id: '4-1',
    chapter: 4,
    indexInChapter: 1,
    name: 'Synchrony',
    subtitle: 'Gold rails (=) turn both linked pins together — step off to spin free.',
    par: 5,
    rows: 5,
    cols: 6,
    walls: [[1, 2]],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 2, c: 4, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 3, c: 4 },
    ],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 1], [1, 1]],
        target: { cells: [[2, 1], [2, 2]] },
      },
      {
        color: 'cobalt',
        cells: [[2, 4], [3, 4]],
        target: { cells: [[2, 4], [3, 4]] },
      },
    ],
  },

  {
    id: '4-2',
    chapter: 4,
    indexInChapter: 2,
    name: 'Counter-Gear',
    subtitle: 'Copper cross-links (×) spin their twin in the opposite direction.',
    par: 6,
    rows: 5,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 2, c: 4, linkGroup: 1, linkSign: -1 },
      { kind: 'cell', r: 3, c: 4 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2]],
        target: { cells: [[2, 1], [2, 2]], jewelCell: [2, 1] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[2, 4], [3, 4]],
        target: { cells: [[2, 4], [1, 4]], jewelCell: [2, 4] },
      },
    ],
  },

  {
    id: '4-3',
    chapter: 4,
    indexInChapter: 3,
    name: 'The Intermesh',
    subtitle: 'Neither arm can clear the other alone — turn them as one.',
    par: 4,
    rows: 6,
    cols: 6,
    walls: [[1, 2]],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 2, c: 4, linkGroup: 1, linkSign: -1 },
      { kind: 'cell', r: 4, c: 1 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2], [2, 3]],
        target: { cells: [[2, 1], [3, 1], [4, 1]], jewelCell: [2, 1] },
      },
      {
        color: 'cobalt',
        cells: [[2, 4], [3, 4], [1, 4], [3, 3]],
        target: { cells: [[2, 4], [1, 4], [3, 4], [1, 5]] },
      },
    ],
  },

  {
    id: '4-4',
    chapter: 4,
    indexInChapter: 4,
    name: 'Unjam',
    subtitle: 'A single piece straddling both linked pins locks them solid.',
    par: 5,
    rows: 6,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 2, c: 3, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 1, c: 2 },
      { kind: 'cell', r: 3, c: 3 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2], [2, 3], [1, 2]],
        target: { cells: [[0, 1], [1, 1], [2, 1], [1, 2]], jewelCell: [0, 1] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[3, 3], [3, 4]],
        target: { cells: [[2, 2], [2, 3]], jewelCell: [2, 2] },
      },
    ],
  },

  {
    id: '4-5',
    chapter: 4,
    indexInChapter: 5,
    name: 'Ghost Spin',
    subtitle: 'Time your decoupling so each empty turn sets up the next.',
    par: 6,
    rows: 6,
    cols: 6,
    walls: [[1, 3]],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 2, c: 4, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 3, c: 4 },
      { kind: 'cell', r: 3, c: 1 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [3, 1], [3, 2]],
        target: { cells: [[1, 0], [2, 0], [2, 1]], jewelCell: [1, 0] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[2, 4], [3, 4]],
        target: { cells: [[2, 4], [1, 4]], jewelCell: [2, 4] },
      },
    ],
  },

  {
    id: '4-6',
    chapter: 4,
    indexInChapter: 6,
    name: 'Twin Escapement',
    subtitle: 'Scissor through the center, then hand cobalt to the outer pin.',
    par: 7,
    rows: 6,
    cols: 7,
    walls: [[1, 2], [4, 4]],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 2, c: 4, linkGroup: 1, linkSign: -1 },
      { kind: 'cell', r: 4, c: 1 },
      { kind: 'cell', r: 2, c: 5 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2], [2, 3]],
        target: { cells: [[2, 1], [2, 2], [2, 3]], jewelCell: [2, 1] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[2, 4], [3, 4], [1, 4], [3, 3]],
        target: { cells: [[1, 5], [0, 5], [2, 5], [0, 6]], jewelCell: [1, 5] },
      },
    ],
  },

  // =========================================================================
  // CHAPTER V — GRAND COMPLICATION
  // =========================================================================
  {
    id: '5-1',
    chapter: 5,
    indexInChapter: 1,
    name: 'Crown & Link',
    subtitle: 'Bridge parity with the crown while respecting the linked rails.',
    par: 10,
    rows: 6,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 3, c: 4, linkGroup: 1, linkSign: 1 },
      { kind: 'vertex', r: 2, c: 2 },
      { kind: 'cell', r: 2, c: 4 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2]],
        target: { cells: [[2, 3], [2, 4]], jewelCell: [2, 3] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[3, 4], [2, 4]],
        target: { cells: [[3, 4], [4, 4]], jewelCell: [3, 4] },
      },
    ],
  },

  {
    id: '5-2',
    chapter: 5,
    indexInChapter: 2,
    name: 'Mirror Caliper',
    subtitle: 'Counter-gears and opposing ratchets lock both keystones.',
    par: 9,
    rows: 6,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 3, c: 4, linkGroup: 1, linkSign: -1 },
      { kind: 'cell', r: 3, c: 1, dir: 'cw' },
      { kind: 'cell', r: 2, c: 4, dir: 'ccw' },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2]],
        target: { cells: [[3, 0], [3, 1]], jewelCell: [3, 0] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[3, 4], [3, 3]],
        target: { cells: [[2, 3], [2, 4]], jewelCell: [2, 3] },
      },
    ],
  },

  {
    id: '5-3',
    chapter: 5,
    indexInChapter: 3,
    name: 'Threefold',
    subtitle: 'Three enameled hands, one crown, two ratchets — a single exact path.',
    par: 10,
    rows: 6,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 1, c: 2, dir: 'cw' },
      { kind: 'vertex', r: 2, c: 2 },
      { kind: 'cell', r: 4, c: 3, dir: 'ccw' },
      { kind: 'cell', r: 2, c: 4 },
    ],
    pieces: [
      {
        color: 'vermilion',
        cells: [[1, 2], [2, 2]],
        target: { cells: [[4, 3], [4, 2]] },
      },
      {
        color: 'cobalt',
        cells: [[4, 3], [3, 3]],
        target: { cells: [[1, 2], [1, 3]] },
      },
      {
        color: 'verdigris',
        cells: [[2, 4], [2, 3]],
        target: { cells: [[3, 1], [3, 2]] },
      },
    ],
  },

  {
    id: '5-4',
    chapter: 5,
    indexInChapter: 4,
    name: 'The Tumbler',
    subtitle: 'Guide vermilion past a heavy slate counterweight and twin ratchets.',
    par: 12,
    rows: 6,
    cols: 6,
    walls: [[1, 4]],
    pivots: [
      { kind: 'cell', r: 2, c: 1, dir: 'cw' },
      { kind: 'vertex', r: 2, c: 2 },
      { kind: 'cell', r: 3, c: 4, dir: 'ccw' },
      { kind: 'cell', r: 3, c: 2 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2]],
        target: { cells: [[3, 4], [2, 4]], jewelCell: [3, 4] },
      },
      {
        color: 'slate',
        cells: [[3, 4], [3, 3], [2, 3]],
        target: null,
      },
    ],
  },

  {
    id: '5-5',
    chapter: 5,
    indexInChapter: 5,
    name: 'The Horologist',
    subtitle: 'Cross-link, crown, ratchet, and slate counterweight in concert.',
    par: 13,
    rows: 6,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 3, c: 4, linkGroup: 1, linkSign: -1 },
      { kind: 'vertex', r: 2, c: 2 },
      { kind: 'cell', r: 1, c: 1, dir: 'cw' },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [1, 1]],
        target: { cells: [[3, 4], [4, 4]], jewelCell: [3, 4] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[3, 4], [3, 3]],
        target: { cells: [[2, 1], [3, 1]], jewelCell: [2, 1] },
      },
      {
        color: 'slate',
        cells: [[2, 3], [2, 2]],
        target: null,
      },
    ],
  },

  {
    id: '5-6',
    chapter: 5,
    indexInChapter: 6,
    name: 'Vernier',
    subtitle: 'The grand complication — every discipline turned to its exact detent.',
    par: 18,
    rows: 6,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 1, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 4, c: 4, linkGroup: 1, linkSign: -1 },
      { kind: 'vertex', r: 2, c: 2 },
      { kind: 'cell', r: 2, c: 1, dir: 'cw' },
      { kind: 'cell', r: 3, c: 4, dir: 'ccw' },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[1, 1], [2, 1], [2, 2]],
        target: { cells: [[2, 2], [2, 1], [3, 1]], jewelCell: [2, 2] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[4, 4], [3, 4], [3, 3]],
        target: { cells: [[5, 5], [4, 5], [4, 4]], jewelCell: [5, 5] },
      },
      {
        color: 'verdigris',
        cells: [[2, 3], [1, 3]],
        target: { cells: [[1, 1], [1, 2]] },
      },
    ],
  },
];
