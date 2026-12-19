/**
 * VERNIER — Complete 30-Level Handcrafted Campaign (5 Chapters × 6 Levels)
 * Every plate is verified by exact BFS, state/action-graph difficulty auditing,
 * mechanic ablation, novelty/pacing checks, and rendered-polygon clearance analysis:
 *  - Exact minimum-move solution (par)
 *  - Zero redundant pivots, ratchets, links, walls, or slate counterweights
 *  - Isolated Slate introduction (2-2) and small Slate + Single Crown bridge (3-2)
 *  - Zero untaught mechanic combinations introduced for the first time in a chapter finale
 *  - Smooth chapter-by-chapter difficulty pacing with zero cliffs or sharp dips
 */

export const CHAPTERS = [
  { id: 1, roman: 'I', name: 'The Arbor' },
  { id: 2, roman: 'II', name: 'The Escapement' },
  { id: 3, roman: 'III', name: 'The Crown' },
  { id: 4, roman: 'IV', name: 'The Linkage' },
  { id: 5, roman: 'V', name: 'Grand Complication' },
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
    subtitle: 'Arms pivot 90° around brass pins into matching recessed cavities.',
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
    subtitle: 'Rotating arms sweep a full circular arc — stoppers guard the quadrant.',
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
    subtitle: 'Hand the arm from one pin to the next.',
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
    subtitle: 'The gold star jewel must land directly inside its engraved star socket.',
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
    name: 'Side-Step',
    subtitle: 'Swing cobalt aside to clear vermilion’s arc, then return cobalt to its recess.',
    par: 4,
    rows: 5,
    cols: 5,
    walls: [[1, 0]],
    pivots: [
      { kind: 'cell', r: 2, c: 1 },
      { kind: 'cell', r: 2, c: 3 },
    ],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 1], [1, 1]],
        target: { cells: [[2, 1], [3, 1]] },
      },
      {
        color: 'cobalt',
        cells: [[2, 3], [2, 2]],
        target: { cells: [[2, 3], [2, 2]] },
      },
    ],
  },

  {
    id: '1-6',
    chapter: 1,
    indexInChapter: 6,
    name: 'Two Hands',
    subtitle: 'Clear cobalt out of the way, sweep vermilion past, and seat both arms home.',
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

  // =========================================================================
  // CHAPTER II — THE ESCAPEMENT
  // =========================================================================
  {
    id: '2-1',
    chapter: 2,
    indexInChapter: 1,
    name: 'One Way',
    subtitle: 'Serrated ratchets turn in their engraved direction only.',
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
    name: 'Counterweight',
    subtitle: 'Matte slate counterweights have no recess — swing slate aside and leave it anywhere.',
    par: 3,
    rows: 5,
    cols: 5,
    walls: [[1, 0]],
    pivots: [
      { kind: 'cell', r: 2, c: 1 },
      { kind: 'cell', r: 2, c: 3 },
    ],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 1], [1, 1]],
        target: { cells: [[2, 1], [3, 1]] },
      },
      {
        color: 'slate',
        cells: [[2, 3], [2, 2]],
        target: null,
      },
    ],
  },

  {
    id: '2-3',
    chapter: 2,
    indexInChapter: 3,
    name: 'Counter-Tick',
    subtitle: 'Use the free side pin to flip polarity between opposing CW and CCW ratchets.',
    par: 9,
    rows: 5,
    cols: 7,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 2, dir: 'cw' },
      { kind: 'cell', r: 2, c: 4, dir: 'ccw' },
      { kind: 'cell', r: 3, c: 2, dir: 'both' },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 2], [2, 3], [2, 4]],
        target: { cells: [[2, 4], [1, 4], [0, 4]], jewelCell: [2, 4] },
      },
    ],
  },

  {
    id: '2-4',
    chapter: 2,
    indexInChapter: 4,
    name: 'Slate Tumbler',
    subtitle: 'Clear the slate counterweight off the ratchet lane so vermilion’s star can seat.',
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
    id: '2-5',
    chapter: 2,
    indexInChapter: 5,
    name: 'Twin Pawl',
    subtitle: 'Coordinate both jeweled arms through the upper alcove between opposing ratchets.',
    par: 10,
    rows: 5,
    cols: 5,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, dir: 'cw' },
      { kind: 'cell', r: 2, c: 2, dir: 'both' },
      { kind: 'cell', r: 2, c: 3, dir: 'ccw' },
      { kind: 'cell', r: 1, c: 2, dir: 'both' },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2]],
        target: { cells: [[1, 2], [1, 3]], jewelCell: [1, 2] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[2, 3], [1, 3]],
        target: { cells: [[2, 3], [3, 3]], jewelCell: [2, 3] },
      },
    ],
  },

  {
    id: '2-6',
    chapter: 2,
    indexInChapter: 6,
    name: 'Perpetual Motion',
    subtitle: 'Tuck one arm into an alcove so both can swap through the opposing ratchets.',
    par: 11,
    rows: 5,
    cols: 5,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, dir: 'cw' },
      { kind: 'cell', r: 2, c: 2, dir: 'both' },
      { kind: 'cell', r: 2, c: 3, dir: 'ccw' },
      { kind: 'cell', r: 1, c: 2, dir: 'both' },
      { kind: 'cell', r: 3, c: 2, dir: 'both' },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2]],
        target: { cells: [[1, 2], [1, 3]], jewelCell: [1, 2] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[2, 3], [1, 3]],
        target: { cells: [[2, 1], [2, 2]], jewelCell: [2, 1] },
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
    subtitle: 'Corner crowns shift arms across checkerboard parity.',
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
    name: 'Ballast Crown',
    subtitle: 'Turn the crown to clear the slate counterweight, then cross parity — slate can rest anywhere.',
    par: 4,
    rows: 5,
    cols: 5,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1 },
      { kind: 'vertex', r: 1, c: 2 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [1, 1]],
        target: { cells: [[3, 3], [2, 3]], jewelCell: [3, 3] },
      },
      {
        color: 'slate',
        cells: [[1, 2], [2, 2]],
        target: null,
      },
    ],
  },

  {
    id: '3-3',
    chapter: 3,
    indexInChapter: 3,
    name: 'Tandem',
    subtitle: 'Every arm touching a crown locks and rotates as one — step off to uncouple.',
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
    id: '3-4',
    chapter: 3,
    indexInChapter: 4,
    name: 'The Hitchhiker',
    subtitle: 'Pass the lone cobalt disc between both crowns while steering vermilion.',
    par: 8,
    rows: 5,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1 },
      { kind: 'vertex', r: 1, c: 2 },
      { kind: 'vertex', r: 2, c: 3 },
    ],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 1], [2, 2], [1, 2]],
        target: { cells: [[3, 0], [3, 1], [2, 1]] },
      },
      {
        color: 'cobalt',
        cells: [[1, 3]],
        target: { cells: [[2, 4]] },
      },
    ],
  },

  {
    id: '3-5',
    chapter: 3,
    indexInChapter: 5,
    name: 'Counterpoise',
    subtitle: 'Peel slate off the twin crowns so vermilion and cobalt can trade across parity.',
    par: 8,
    rows: 5,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1 },
      { kind: 'vertex', r: 1, c: 2 },
      { kind: 'vertex', r: 2, c: 3 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2]],
        target: { cells: [[1, 2], [1, 1]], jewelCell: [1, 2] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[2, 4], [3, 4]],
        target: { cells: [[2, 1], [3, 1]], jewelCell: [2, 1] },
      },
      {
        color: 'slate',
        cells: [[1, 3], [2, 3]],
        target: null,
      },
    ],
  },

  {
    id: '3-6',
    chapter: 3,
    indexInChapter: 6,
    name: 'The Sovereign',
    subtitle: 'Peel the slate counterweight aside while trading both jeweled arms across twin crowns.',
    par: 10,
    rows: 6,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1 },
      { kind: 'vertex', r: 2, c: 2 },
      { kind: 'vertex', r: 3, c: 3 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2]],
        target: { cells: [[4, 2], [3, 2]], jewelCell: [4, 2] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[3, 4], [3, 3]],
        target: { cells: [[2, 1], [3, 1]], jewelCell: [2, 1] },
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
    subtitle: 'Gold rails (=) turn both linked pins together — step cobalt off to let vermilion spin free.',
    par: 3,
    rows: 5,
    cols: 6,
    walls: [],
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
    name: 'Unjam',
    subtitle: 'One arm straddling both linked pins locks them solid — pivot off the rail first.',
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
    id: '4-3',
    chapter: 4,
    indexInChapter: 3,
    name: 'Twin Escapement',
    subtitle: 'Copper cross-links (×) spin opposite — scissor through the center, then hand cobalt out.',
    par: 7,
    rows: 6,
    cols: 7,
    walls: [[1, 2]],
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
        target: { cells: [[3, 5], [4, 5], [2, 5], [4, 4]], jewelCell: [3, 5] },
      },
    ],
  },

  {
    id: '4-4',
    chapter: 4,
    indexInChapter: 4,
    name: 'Ghost Spin',
    subtitle: 'Step off the parallel rail (=) to stage cobalt across the central pins.',
    par: 9,
    rows: 6,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 3, c: 4, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 2, c: 2 },
      { kind: 'cell', r: 3, c: 3 },
      { kind: 'cell', r: 3, c: 1 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [1, 1], [2, 2]],
        target: { cells: [[1, 2], [1, 3], [2, 2]], jewelCell: [1, 2] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[3, 4], [4, 4], [3, 3]],
        target: { cells: [[3, 0], [3, 1], [4, 0]], jewelCell: [3, 0] },
      },
    ],
  },

  {
    id: '4-5',
    chapter: 4,
    indexInChapter: 5,
    name: 'Counter-Gear',
    subtitle: 'Step off the copper cross-link (×) to re-index both L-arms before the final turn.',
    par: 8,
    rows: 6,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 2, c: 4, linkGroup: 1, linkSign: -1 },
      { kind: 'cell', r: 3, c: 1 },
      { kind: 'cell', r: 3, c: 4 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [1, 1], [1, 2]],
        target: { cells: [[1, 2], [2, 2], [2, 1]], jewelCell: [1, 2] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[2, 4], [3, 4], [3, 3]],
        target: { cells: [[2, 4], [2, 3], [1, 3]], jewelCell: [2, 4] },
      },
    ],
  },

  {
    id: '4-6',
    chapter: 4,
    indexInChapter: 6,
    name: 'Grand Linkage',
    subtitle: 'Trade both jeweled arms across the central pins while counter-steering the cross-link.',
    par: 12,
    rows: 6,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 3, c: 4, linkGroup: 1, linkSign: -1 },
      { kind: 'cell', r: 2, c: 2 },
      { kind: 'cell', r: 3, c: 3 },
      { kind: 'cell', r: 3, c: 1 },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [1, 1], [2, 2]],
        target: { cells: [[2, 3], [2, 2], [1, 3]], jewelCell: [2, 3] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[3, 4], [4, 4], [3, 3]],
        target: { cells: [[4, 1], [3, 1], [4, 2]], jewelCell: [4, 1] },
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
    name: 'Mirror Caliper',
    subtitle: 'Use the opposing ratchets to slip off the cross-link and re-index.',
    par: 9,
    rows: 6,
    cols: 6,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 3, c: 3, linkGroup: 1, linkSign: -1 },
      { kind: 'cell', r: 3, c: 1, dir: 'cw' },
      { kind: 'cell', r: 2, c: 3, dir: 'ccw' },
    ],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        cells: [[2, 1], [2, 2], [3, 1]],
        target: { cells: [[3, 2], [3, 1], [2, 2]], jewelCell: [3, 2] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[3, 3], [3, 2], [2, 3]],
        target: { cells: [[3, 3], [3, 4], [4, 3]], jewelCell: [3, 3] },
      },
    ],
  },

  {
    id: '5-2',
    chapter: 5,
    indexInChapter: 2,
    name: 'Threefold',
    subtitle: 'Sequence all three arms through the single central crown.',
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
    id: '5-3',
    chapter: 5,
    indexInChapter: 3,
    name: 'The Tumbler',
    subtitle: 'Clear the slate counterweight before threading the twin ratchets and crown.',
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
    id: '5-4',
    chapter: 5,
    indexInChapter: 4,
    name: 'Crown & Link',
    subtitle: 'Cross parity on the crown while respecting the linked parallel rails.',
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
    id: '5-5',
    chapter: 5,
    indexInChapter: 5,
    name: 'The Horologist',
    subtitle: 'Coordinate cross-link, crown, ratchet, and slate counterweight.',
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
    subtitle: 'Every mechanism in concert — unwind the ratchets and cross-link around the central crown.',
    par: 14,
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
        target: { cells: [[3, 2], [4, 2], [4, 3]], jewelCell: [3, 2] },
      },
      {
        color: 'cobalt',
        jewelIndex: 0,
        cells: [[4, 4], [3, 4], [3, 3]],
        target: { cells: [[2, 3], [2, 4], [1, 4]], jewelCell: [2, 3] },
      },
      {
        color: 'verdigris',
        cells: [[2, 3], [1, 3]],
        target: { cells: [[1, 1], [2, 1]] },
      },
    ],
  },
];
