import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLevelContext,
  evaluateMove,
  rotateCell90,
  isSolved,
  solveBFS,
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

test('Wing handles stay strictly within cell tile bounds and clear of neighboring pivots across all 30 levels', async () => {
  const { LEVELS } = await import('../src/levels.js');
  const { VernierRenderer } = await import('../src/renderer.js');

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
      if (p.dir !== 'both') continue;
      const wings = renderer.getWingCenters(p, ctx);
      const [cx, cy] = renderer.gridToScreen(p.px, p.py);

      if (p.kind === 'cell') {
        // Wing buttons must never spill outside their own tile (±0.5 * cellSize)
        for (const w of [wings.ccw, wings.cw]) {
          assert.ok(
            Math.abs(w.x - cx) + w.r <= cs * 0.505,
            `${lvl.id} cell pivot #${p.index} wing X spills past tile boundary`
          );
          assert.ok(
            Math.abs(w.y - cy) + w.r <= cs * 0.505,
            `${lvl.id} cell pivot #${p.index} wing Y spills past tile boundary`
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
    }
  }
});

test('Information-theoretic difficulty analyzer computes consistent metrics', async () => {
  const { LEVELS } = await import('../src/levels.js');
  const { analyzeDifficulty } = await import('../tools/audit.js');

  const first = analyzeDifficulty(LEVELS[0]);
  const finale = analyzeDifficulty(LEVELS[LEVELS.length - 1]);
  assert.ok(first && finale);
  assert.equal(first.par, LEVELS[0].par);
  assert.equal(finale.par, LEVELS[LEVELS.length - 1].par);
  assert.ok(finale.dScore > first.dScore * 5, 'Grand finale must score significantly harder than 1-1');
  assert.ok(finale.nbSurprisal > first.nbSurprisal, 'Finale must have higher decision surprisal than 1-1');
});

