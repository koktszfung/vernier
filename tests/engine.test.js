import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLevelContext,
  evaluateMove,
  rotateCell90,
  isSolved,
  solveBFS,
  getLegalMoves,
  getAllPlayerActions,
} from '../src/engine.js';

test('Cell pin 90° CW and CCW exact rotation math', () => {
  // Around (2, 2), cell (1, 2) (UP) -> CW should be (2, 3) (RIGHT)
  assert.deepEqual(rotateCell90(1, 2, 2, 2, 1), [2, 3]);
  // CW again: (2, 3) -> (3, 2) (DOWN)
  assert.deepEqual(rotateCell90(2, 3, 2, 2, 1), [3, 2]);
  // CCW from (1, 2) -> (2, 1) (LEFT)
  assert.deepEqual(rotateCell90(1, 2, 2, 2, -1), [2, 1]);
});

test('Vertex pin 90° CW and CCW exact rotation math and parity flip', () => {
  // Vertex at R=1, C=1 => center (px=1.5, py=1.5)
  // Top-left (1,1) -> CW -> Top-right (1,2) -> CW -> Bottom-right (2,2) -> CW -> Bottom-left (2,1)
  assert.deepEqual(rotateCell90(1, 1, 1.5, 1.5, 1), [1, 2]);
  assert.deepEqual(rotateCell90(1, 2, 1.5, 1.5, 1), [2, 2]);
  assert.deepEqual(rotateCell90(2, 2, 1.5, 1.5, 1), [2, 1]);
  assert.deepEqual(rotateCell90(2, 1, 1.5, 1.5, 1), [1, 1]);
  // CCW
  assert.deepEqual(rotateCell90(1, 1, 1.5, 1.5, -1), [2, 1]);
  // Parity flip check: (1+1)%2 = 0, (1+2)%2 = 1
  const [nr, nc] = rotateCell90(1, 1, 1.5, 1.5, 1);
  assert.equal((nr + nc) % 2, 1);
});

test('Sweep collision detects stopper blocking 90° arc while allowing opposite 270° path', () => {
  const ctx = createLevelContext({
    id: 'test-sweep',
    rows: 5,
    cols: 5,
    walls: [[3, 3]], // blocks SE quadrant between (2,3) and (3,2)
    pivots: [{ kind: 'cell', r: 2, c: 2 }],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 2], [2, 3]],
        target: { cells: [[2, 2], [3, 2]] },
      },
    ],
  });

  // CW goes (2,3) -> (3,2) sweeping through (3,3) -> BLOCKED!
  const cw = evaluateMove(ctx, ctx.initialState, 0, 1);
  assert.equal(cw.ok, false);
  assert.equal(cw.reason, 'wall');
  assert.deepEqual(cw.blockedAt.hitCell, [3, 3]);

  // CCW goes (2,3) -> (1,2) -> (2,1) -> (3,2) -> 3 moves!
  const sol = solveBFS(ctx);
  assert.equal(sol.solvable, true);
  assert.equal(sol.optimalMoves, 3);
  assert.deepEqual(
    sol.solution.map((s) => s.turnDir),
    [-1, -1, -1]
  );
});

test('L-piece inside 3x3 room rotates freely without clipping outer frame', () => {
  const ctx = createLevelContext({
    id: 'test-3x3',
    rows: 3,
    cols: 3,
    walls: [],
    pivots: [{ kind: 'cell', r: 1, c: 1 }],
    pieces: [
      {
        color: 'vermilion',
        cells: [[1, 1], [1, 2], [2, 2]],
        target: { cells: [[1, 1], [2, 1], [2, 0]] },
      },
    ],
  });
  const cw = evaluateMove(ctx, ctx.initialState, 0, 1);
  assert.equal(cw.ok, true);
  assert.equal(isSolved(ctx, cw.nextState), true);
});

test('Parity theorem: Cell pins alone cannot shift checkerboard parity, Vertex Crown unlocks it', () => {
  const baseDef = {
    id: 'test-parity',
    rows: 5,
    cols: 5,
    walls: [],
    pieces: [
      {
        color: 'vermilion',
        jewelIndex: 0,
        // Jewel at (1,1) -> parity 0; Target jewel at (1,2) -> parity 1!
        cells: [[1, 1], [1, 2]],
        target: { cells: [[1, 2], [1, 3]], jewelCell: [1, 2] },
      },
    ],
  };

  const onlyCellPins = createLevelContext({
    ...baseDef,
    pivots: [
      { kind: 'cell', r: 1, c: 1 },
      { kind: 'cell', r: 1, c: 2 },
      { kind: 'cell', r: 2, c: 2 },
      { kind: 'cell', r: 2, c: 1 },
    ],
  });
  assert.equal(solveBFS(onlyCellPins).solvable, false);

  const withCrown = createLevelContext({
    ...baseDef,
    pivots: [
      { kind: 'vertex', r: 1, c: 1 },
      { kind: 'cell', r: 1, c: 2 },
    ],
  });
  const sol = solveBFS(withCrown);
  assert.equal(sol.solvable, true);
});

test('Vertex Crown couples two touching pieces rigidly together', () => {
  const ctx = createLevelContext({
    id: 'test-couple',
    rows: 4,
    cols: 4,
    walls: [],
    pivots: [{ kind: 'vertex', r: 1, c: 1 }],
    pieces: [
      {
        color: 'vermilion',
        cells: [[1, 1]],
        target: { cells: [[1, 2]] },
      },
      {
        color: 'cobalt',
        cells: [[2, 2]],
        target: { cells: [[2, 1]] },
      },
    ],
  });
  const cw = evaluateMove(ctx, ctx.initialState, 0, 1);
  assert.equal(cw.ok, true);
  assert.equal(isSolved(ctx, cw.nextState), true);
});

test('Linked pins rotate two pieces simultaneously and jam when straddled by one piece', () => {
  const ctx = createLevelContext({
    id: 'test-linked',
    rows: 5,
    cols: 5,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 2, c: 3, linkGroup: 1, linkSign: -1 }, // counter-rotating!
    ],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 1], [1, 1]],
        target: { cells: [[2, 1], [2, 2]] }, // CW
      },
      {
        color: 'cobalt',
        cells: [[2, 3], [1, 3]],
        target: { cells: [[2, 3], [2, 2]] }, // wait - would collide! Test separate targets:
      },
    ],
  });

  // Turning pivot 0 CW makes vermilion go right to (2,2) and cobalt go CCW left to (2,2) -> pair_collision!
  const collide = evaluateMove(ctx, ctx.initialState, 0, 1);
  assert.equal(collide.ok, false);
  assert.equal(collide.reason, 'pair_collision');

  // Turning pivot 0 CCW makes vermilion go left to (2,0) and cobalt go CW right to (2,4) -> OK!
  const clear = evaluateMove(ctx, ctx.initialState, 0, -1);
  assert.equal(clear.ok, true);

  // Jam check when a single piece covers both linked pins
  const jamCtx = createLevelContext({
    id: 'test-jam',
    rows: 5,
    cols: 5,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 2, c: 2, linkGroup: 1, linkSign: 1 },
    ],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 1], [2, 2]],
        target: { cells: [[1, 1], [2, 1]] },
      },
    ],
  });
  const jam = evaluateMove(jamCtx, jamCtx.initialState, 0, 1);
  assert.equal(jam.ok, false);
  assert.equal(jam.reason, 'jammed');
});

test('Ratchet pin enforces strict one-way rotation', () => {
  const ctx = createLevelContext({
    id: 'test-ratchet',
    rows: 5,
    cols: 5,
    walls: [],
    pivots: [{ kind: 'cell', r: 2, c: 2, dir: 'cw' }],
    pieces: [
      {
        color: 'vermilion',
        cells: [[2, 2], [1, 2]],
        target: { cells: [[2, 2], [2, 1]] }, // 1 CCW, or 3 CW!
      },
    ],
  });
  assert.equal(evaluateMove(ctx, ctx.initialState, 0, -1).ok, false);
  const sol = solveBFS(ctx);
  assert.equal(sol.solvable, true);
  assert.equal(sol.optimalMoves, 3);
});

test('Full 30-level VERNIER campaign solves in exact declared par via step-by-step playback', async () => {
  const { LEVELS } = await import('../src/levels.js');
  assert.equal(LEVELS.length, 30);

  for (const lvl of LEVELS) {
    const ctx = createLevelContext(lvl);
    const res = solveBFS(ctx, ctx.initialState, 120000);
    assert.equal(res.solvable, true, `Level ${lvl.id} must be solvable`);
    assert.equal(
      res.optimalMoves,
      lvl.par,
      `Level ${lvl.id} optimalMoves (${res.optimalMoves}) must match declared par (${lvl.par})`
    );
    // Replay every move through evaluateMove
    let state = ctx.initialState;
    for (const step of res.solution) {
      const ev = evaluateMove(ctx, state, step.pivotIdx, step.turnDir);
      assert.equal(ev.ok, true, `Level ${lvl.id} replay step failed: ${ev.reason}`);
      state = ev.nextState;
    }
    assert.equal(isSolved(ctx, state), true, `Level ${lvl.id} must end in solved state`);
  }
});

test('getAllPlayerActions preserves distinct linked controls while getLegalMoves deduplicates transitions', () => {
  const ctx = createLevelContext({
    id: 'test-actions',
    rows: 5,
    cols: 5,
    walls: [],
    pivots: [
      { kind: 'cell', r: 2, c: 1, linkGroup: 1, linkSign: 1 },
      { kind: 'cell', r: 2, c: 3, linkGroup: 1, linkSign: 1 },
    ],
    pieces: [
      { color: 'vermilion', cells: [[2, 1], [1, 1]], target: { cells: [[2, 1], [2, 2]] } },
      { color: 'cobalt', cells: [[2, 3], [1, 3]], target: { cells: [[2, 3], [2, 4]] } },
    ],
  });
  const moves = getLegalMoves(ctx, ctx.initialState);
  const actions = getAllPlayerActions(ctx, ctx.initialState);
  // Both CW and CCW are legal on both linked pins: 2 deduplicated transitions, 4 distinct player controls
  assert.equal(moves.length, 2);
  assert.equal(actions.length, 4);
});

test('Renderer PIECE_GEOM stays strictly synchronized with audit DEFAULT_VISUAL_GEOM', async () => {
  const { PIECE_GEOM } = await import('../src/renderer.js');
  const { DEFAULT_VISUAL_GEOM } = await import('../tools/audit.js');
  assert.deepEqual(PIECE_GEOM.enamel, DEFAULT_VISUAL_GEOM.enamel);
  assert.deepEqual(PIECE_GEOM.slate, DEFAULT_VISUAL_GEOM.slate);
  assert.equal(PIECE_GEOM.wallRad, DEFAULT_VISUAL_GEOM.wallRad);
});

test('Visual-clearance audit confirms zero rendered-polygon overlaps across all 30 levels', async () => {
  const { LEVELS } = await import('../src/levels.js');
  const { auditVisualClearance, DEFAULT_VISUAL_GEOM } = await import('../tools/audit.js');

  for (const lvl of LEVELS) {
    const vc = auditVisualClearance(lvl, DEFAULT_VISUAL_GEOM);
    assert.equal(vc.hasOverlap, false, `${lvl.id} has visual overlap: ${JSON.stringify(vc)}`);
    assert.ok(
      vc.minClearance > 0.03,
      `${lvl.id} tightest clearance (${vc.minClearance.toFixed(4)}) must exceed 0.03 cells`
    );
  }

  // Specifically verify 3-4 The Hitchhiker opening CW clearance (was -0.0698 overlap in legacy geometry)
  const lvl34 = LEVELS.find((l) => l.id === '3-4');
  assert.ok(lvl34);
  const vc34 = auditVisualClearance(lvl34, DEFAULT_VISUAL_GEOM);
  assert.ok(
    vc34.minClearance >= 0.25,
    `3-4 clearance (${vc34.minClearance.toFixed(4)}) must be visibly wide (>= 0.25 cells)`
  );
});

test('Wing handles stay strictly within cell bounds, avoid neighbors, and hit-test cleanly across all 30 levels', async () => {
  const { LEVELS } = await import('../src/levels.js');
  const { VernierRenderer } = await import('../src/renderer.js');
  const { isPivotEngaged } = await import('../src/engine.js');

  const fakeCanvas = {
    width: 0,
    height: 0,
    style: {},
    getContext: () => ({ setTransform() {} }),
  };
  globalThis.window = globalThis.window || { devicePixelRatio: 1 };
  const renderer = new VernierRenderer(fakeCanvas);

  for (const lvl of LEVELS) {
    const ctx = createLevelContext(lvl);
    renderer.resize(ctx, 560, 520);
    const cs = renderer.layout.cellSize;

    for (const p of ctx.pivots) {
      const [cx, cy] = renderer.gridToScreen(p.px, p.py);
      // Pivot center must always hit itself when no other pivot is active
      const selfHit = renderer.hitTest(ctx, ctx.initialState, cx, cy, null);
      assert.deepEqual(selfHit, { type: 'pivot', pivotIdx: p.index }, `${lvl.id} pivot #${p.index} center hit`);

      if (p.dir !== 'both') continue;
      const wings = renderer.getWingCenters(p, ctx, ctx.initialState);

      // CCW and CW wings must never overlap each other
      const wingSep = Math.hypot(wings.cw.x - wings.ccw.x, wings.cw.y - wings.ccw.y);
      assert.ok(
        wingSep >= wings.cw.r + wings.ccw.r + 1.5,
        `${lvl.id} pivot #${p.index} CCW/CW wings overlap (sep=${wingSep.toFixed(1)})`
      );

      if (p.kind === 'cell') {
        // Wing buttons must stay compactly inside their own tile (±0.46 * cellSize)
        for (const w of [wings.ccw, wings.cw]) {
          assert.ok(
            Math.abs(w.x - cx) + w.r <= cs * 0.465,
            `${lvl.id} cell pivot #${p.index} wing X spills past inner tile zone`
          );
          assert.ok(
            Math.abs(w.y - cy) + w.r <= cs * 0.465,
            `${lvl.id} cell pivot #${p.index} wing Y spills past inner tile zone`
          );
        }
      }

      // Wing buttons must never overlap the core of any neighboring pivot
      for (const q of ctx.pivots) {
        if (q.index === p.index) continue;
        const [qx, qy] = renderer.gridToScreen(q.px, q.py);
        for (const w of [wings.ccw, wings.cw]) {
          const dist = Math.hypot(w.x - qx, w.y - qy);
          assert.ok(
            dist >= w.r + cs * 0.14,
            `${lvl.id} pivot #${p.index} wing overlaps neighbor #${q.index} (dist=${dist.toFixed(1)})`
          );
        }
      }

      // Engaged bidirectional pivots must cleanly hit both wing centers when active
      if (isPivotEngaged(ctx, ctx.initialState, p.index)) {
        const hitCCW = renderer.hitTest(ctx, ctx.initialState, wings.ccw.x, wings.ccw.y, p.index);
        const hitCW = renderer.hitTest(ctx, ctx.initialState, wings.cw.x, wings.cw.y, p.index);
        assert.deepEqual(
          hitCCW,
          { type: 'wing', pivotIdx: p.index, turnDir: -1 },
          `${lvl.id} pivot #${p.index} CCW wing hitTest mismatch`
        );
        assert.deepEqual(
          hitCW,
          { type: 'wing', pivotIdx: p.index, turnDir: 1 },
          `${lvl.id} pivot #${p.index} CW wing hitTest mismatch`
        );
      }
    }
  }
});

test('Difficulty analyzer flags graph truncation explicitly and computes consistent heuristic metrics', async () => {
  const { LEVELS } = await import('../src/levels.js');
  const { analyzeDifficulty } = await import('../tools/audit.js');

  const first = analyzeDifficulty(LEVELS[0]);
  const finale = analyzeDifficulty(LEVELS[LEVELS.length - 1]);
  assert.ok(first && finale);
  assert.equal(first.par, LEVELS[0].par);
  assert.equal(finale.par, LEVELS[LEVELS.length - 1].par);
  assert.equal(first.truncated, false);
  assert.equal(finale.truncated, false);
  assert.equal(finale.hitTimeExact, true);
  assert.ok(finale.hIndex > first.hIndex * 5, 'Grand finale must score significantly harder than 1-1');
  assert.ok(finale.actionSurprisal > first.actionSurprisal, 'Finale must have higher action surprisal than 1-1');
  assert.ok(finale.blindMin <= finale.blindExp && finale.blindExp <= finale.blindMax, 'Blind horizon ordering invariant');

  // Artificially tiny cap must flag truncated=true and populate partialMetrics
  const truncated = analyzeDifficulty(LEVELS[LEVELS.length - 1], 25);
  assert.equal(truncated.truncated, true);
  assert.ok(truncated.partialMetrics.length > 0, 'Truncated analysis must mark affected metrics as partial');
});

test('Full campaign audit passes with zero pacing, novelty, or level-quality warnings', async () => {
  const { LEVELS } = await import('../src/levels.js');
  const { auditCampaign } = await import('../tools/audit.js');

  const camp = auditCampaign(LEVELS);
  assert.equal(camp.allSolvable, true, 'All 30 levels must be solvable');
  assert.equal(camp.noveltyWarnings.length, 0, `Novelty warnings: ${camp.noveltyWarnings.join('; ')}`);
  assert.equal(camp.pacingWarnings.length, 0, `Pacing warnings: ${camp.pacingWarnings.join('; ')}`);
  for (const r of camp.reports) {
    assert.equal(r.difficulty?.truncated, false, `Level ${r.id} graph must not be truncated`);
    assert.equal(r.warnings.length, 0, `Level ${r.id} warnings: ${r.warnings.join('; ')}`);
  }
});


