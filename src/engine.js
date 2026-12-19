/**
 * VERNIER — Core Deterministic Pivot-Linkage Engine
 * Zero external dependencies. Shared verbatim between the browser game,
 * live in-browser hint solver, Node.js level verifier, and test suite.
 */

export const COLLISION_HALF_BOX = 0.45; // Cell center / bridge sweep clearance box half-size
export const PAIR_MIN_DIST = 0.76;      // Min Euclidean distance between simultaneously rotating distinct pieces
export const SWEEP_STEPS = 16;          // Exact deterministic sub-step count along 90° arc

/**
 * Normalize a cell coordinate pair into a compact string key.
 */
export function cellKey(r, c) {
  return `${r},${c}`;
}

/**
 * Compute exact integer rotated coordinates for a 90° rotation around (px, py).
 * Screen coords: +x = +c (right), +y = +r (down).
 * turnDir = +1 => 90° CW; turnDir = -1 => 90° CCW.
 */
export function rotateCell90(r, c, px, py, turnDir) {
  const dx = c - px;
  const dy = r - py;
  const ndx = turnDir === 1 ? -dy : dy;
  const ndy = turnDir === 1 ? dx : -dx;
  return [Math.round(py + ndy), Math.round(px + ndx)];
}

/**
 * Compute continuous rotated position at fraction t in [0, 1] of a 90° turn.
 */
export function rotatePointAt(x, y, px, py, turnDir, t) {
  const theta = turnDir * (Math.PI / 2) * t;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const dx = x - px;
  const dy = y - py;
  return [px + dx * cos - dy * sin, py + dx * sin + dy * cos];
}

/**
 * Given a piece's cells, return all sample points (cell centers + orthogonal neighbor midpoints)
 * in (x=c, y=r) space.
 */
export function getPieceSamplePoints(cells) {
  const pts = [];
  for (let i = 0; i < cells.length; i++) {
    const [r1, c1] = cells[i];
    pts.push({ x: c1, y: r1, isCenter: true, cellIdx: i });
    for (let j = i + 1; j < cells.length; j++) {
      const [r2, c2] = cells[j];
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1) {
        pts.push({ x: (c1 + c2) / 2, y: (r1 + r2) / 2, isCenter: false, cellIdx: i });
      }
    }
  }
  return pts;
}

/**
 * Create a clean, immutable-friendly runtime level descriptor & initial state.
 */
export function createLevelContext(levelDef) {
  const wallSet = new Set();
  for (const [r, c] of levelDef.walls || []) {
    wallSet.add(cellKey(r, c));
  }

  const pivots = (levelDef.pivots || []).map((p, idx) => ({
    index: idx,
    kind: p.kind || 'cell', // 'cell' | 'vertex'
    r: p.r,
    c: p.c,
    px: (p.kind || 'cell') === 'vertex' ? p.c + 0.5 : p.c,
    py: (p.kind || 'cell') === 'vertex' ? p.r + 0.5 : p.r,
    dir: p.dir || 'both', // 'both' | 'cw' | 'ccw'
    linkGroup: p.linkGroup ?? null,
    linkSign: p.linkSign ?? 1,
  }));

  const piecesMeta = levelDef.pieces.map((pc, idx) => {
    const target = pc.target
      ? {
          cells: pc.target.cells.map(([r, c]) => [r, c]),
          cellKeySet: new Set(pc.target.cells.map(([r, c]) => cellKey(r, c))),
          jewelCell: pc.target.jewelCell ? [...pc.target.jewelCell] : null,
        }
      : null;
    return {
      index: idx,
      id: pc.id || `p${idx}`,
      color: pc.color || 'vermilion',
      jewelIndex: pc.jewelIndex ?? null,
      target,
      initialCells: pc.cells.map(([r, c]) => [r, c]),
    };
  });

  const initialState = piecesMeta.map((pm) => pm.initialCells.map(([r, c]) => [r, c]));

  return {
    id: levelDef.id,
    chapter: levelDef.chapter,
    indexInChapter: levelDef.indexInChapter,
    name: levelDef.name,
    subtitle: levelDef.subtitle || '',
    rows: levelDef.rows,
    cols: levelDef.cols,
    walls: levelDef.walls || [],
    wallSet,
    pivots,
    piecesMeta,
    initialState,
    par: levelDef.par ?? null,
  };
}

/**
 * Clone a piece-positions state: array of piece cells [[[r, c], ...], ...]
 */
export function cloneState(state) {
  return state.map((cells) => cells.map(([r, c]) => [r, c]));
}

/**
 * Canonical compact state key for BFS deduplication.
 * Preserves jewel cell position when a piece has a jewel; otherwise sorts cell coords
 * so symmetric orientations of unjeweled symmetric pieces deduplicate cleanly!
 */
export function serializeState(ctx, state) {
  const parts = new Array(state.length);
  for (let i = 0; i < state.length; i++) {
    const cells = state[i];
    const meta = ctx.piecesMeta[i];
    const sorted = cells
      .map(([r, c]) => r * 32 + c)
      .sort((a, b) => a - b)
      .join('.');
    if (meta.jewelIndex !== null) {
      const [jr, jc] = cells[meta.jewelIndex];
      parts[i] = `${sorted}@${jr * 32 + jc}`;
    } else {
      parts[i] = sorted;
    }
  }
  return parts.join('|');
}

/**
 * Check if a specific piece currently satisfies its target.
 */
export function isPieceSolved(ctx, state, pieceIdx) {
  const meta = ctx.piecesMeta[pieceIdx];
  if (!meta.target) return true;
  const cells = state[pieceIdx];
  if (cells.length !== meta.target.cells.length) return false;
  for (let i = 0; i < cells.length; i++) {
    if (!meta.target.cellKeySet.has(cellKey(cells[i][0], cells[i][1]))) {
      return false;
    }
  }
  if (meta.target.jewelCell) {
    if (meta.jewelIndex === null) return false;
    const [jr, jc] = cells[meta.jewelIndex];
    if (jr !== meta.target.jewelCell[0] || jc !== meta.target.jewelCell[1]) {
      return false;
    }
  }
  return true;
}

/**
 * Check if the entire level is solved.
 */
export function isSolved(ctx, state) {
  for (let i = 0; i < ctx.piecesMeta.length; i++) {
    if (!isPieceSolved(ctx, state, i)) return false;
  }
  return true;
}

/**
 * Build a fast map from "r,c" -> pieceIndex for current state.
 */
export function buildOccupancyMap(state) {
  const map = new Map();
  for (let pIdx = 0; pIdx < state.length; pIdx++) {
    const cells = state[pIdx];
    for (let i = 0; i < cells.length; i++) {
      map.set(cellKey(cells[i][0], cells[i][1]), pIdx);
    }
  }
  return map;
}

/**
 * Find which pieces are engaged by a single pivot (without considering links).
 */
export function getDirectEngagedPieces(pivot, occMap) {
  if (pivot.kind === 'cell') {
    const pIdx = occMap.get(cellKey(pivot.r, pivot.c));
    return pIdx !== undefined ? [pIdx] : [];
  }
  // vertex pivot at (r + 0.5, c + 0.5) touches 4 surrounding cells
  const set = new Set();
  const corners = [
    [pivot.r, pivot.c],
    [pivot.r, pivot.c + 1],
    [pivot.r + 1, pivot.c],
    [pivot.r + 1, pivot.c + 1],
  ];
  for (const [cr, cc] of corners) {
    const pIdx = occMap.get(cellKey(cr, cc));
    if (pIdx !== undefined) set.add(pIdx);
  }
  return [...set].sort((a, b) => a - b);
}

/**
 * Check whether a pivot is currently engaged (would attempt to move at least one piece).
 */
export function isPivotEngaged(ctx, state, pivotIdx, occMap = null) {
  const occ = occMap || buildOccupancyMap(state);
  const pivot = ctx.pivots[pivotIdx];
  if (pivot.kind === 'vertex' || pivot.linkGroup === null) {
    return getDirectEngagedPieces(pivot, occ).length > 0;
  }
  for (const q of ctx.pivots) {
    if (q.linkGroup === pivot.linkGroup) {
      if (getDirectEngagedPieces(q, occ).length > 0) return true;
    }
  }
  return false;
}

/**
 * Evaluate attempting to turn `pivotIdx` in direction `turnDir` (+1 CW, -1 CCW).
 *
 * Returns:
 * {
 *   ok: boolean,
 *   reason: 'ok' | 'empty' | 'ratchet' | 'jammed' | 'bounds' | 'wall' | 'piece' | 'pair_collision',
 *   nextState?: state,
 *   rotations: [{ pivotIdx, px, py, turnDir, pieceIndices }],
 *   blockedAt?: { t, x, y, hitCell?: [r, c], jammedPivots?: number[] }
 * }
 */
export function evaluateMove(ctx, state, pivotIdx, turnDir) {
  const pivot = ctx.pivots[pivotIdx];
  if (!pivot) return { ok: false, reason: 'invalid', rotations: [] };

  // 1. Ratchet check on clicked pivot
  if (pivot.dir === 'cw' && turnDir !== 1) {
    return { ok: false, reason: 'ratchet', rotations: [] };
  }
  if (pivot.dir === 'ccw' && turnDir !== -1) {
    return { ok: false, reason: 'ratchet', rotations: [] };
  }

  const occ = buildOccupancyMap(state);
  const rotations = []; // { pivotIdx, px, py, turnDir, pieceIndices }
  const movingPieceSet = new Set();
  const pieceToPivot = new Map();

  if (pivot.kind === 'vertex' || pivot.linkGroup === null) {
    const engaged = getDirectEngagedPieces(pivot, occ);
    if (engaged.length === 0) {
      return { ok: false, reason: 'empty', rotations: [] };
    }
    rotations.push({
      pivotIdx: pivot.index,
      px: pivot.px,
      py: pivot.py,
      turnDir,
      pieceIndices: engaged,
    });
    for (const pIdx of engaged) {
      movingPieceSet.add(pIdx);
      pieceToPivot.set(pIdx, pivot.index);
    }
  } else {
    // Linked group of cell pins
    const groupPins = ctx.pivots.filter((q) => q.linkGroup === pivot.linkGroup);
    for (const q of groupPins) {
      const qDir = turnDir * (q.linkSign * pivot.linkSign);
      if ((q.dir === 'cw' && qDir !== 1) || (q.dir === 'ccw' && qDir !== -1)) {
        return { ok: false, reason: 'ratchet', rotations: [] };
      }
      const engaged = getDirectEngagedPieces(q, occ);
      for (const pIdx of engaged) {
        if (movingPieceSet.has(pIdx)) {
          // Same piece straddles two linked pins -> mechanically jammed!
          return {
            ok: false,
            reason: 'jammed',
            rotations,
            blockedAt: {
              t: 0.12,
              x: q.px,
              y: q.py,
              jammedPivots: [pieceToPivot.get(pIdx), q.index],
            },
          };
        }
        movingPieceSet.add(pIdx);
        pieceToPivot.set(pIdx, q.index);
      }
      if (engaged.length > 0) {
        rotations.push({
          pivotIdx: q.index,
          px: q.px,
          py: q.py,
          turnDir: qDir,
          pieceIndices: engaged,
        });
      }
    }
    if (rotations.length === 0) {
      return { ok: false, reason: 'empty', rotations: [] };
    }
  }

  // Gather all stationary obstacles (walls + stationary piece cells)
  const stationaryObstacles = [];
  for (const [wr, wc] of ctx.walls) {
    stationaryObstacles.push({ r: wr, c: wc, type: 'wall' });
  }
  const stationaryCellSet = new Set();
  for (let pIdx = 0; pIdx < state.length; pIdx++) {
    if (movingPieceSet.has(pIdx)) continue;
    for (const [sr, sc] of state[pIdx]) {
      stationaryObstacles.push({ r: sr, c: sc, type: 'piece', pieceIdx: pIdx });
      stationaryCellSet.add(cellKey(sr, sc));
    }
  }

  // Precompute sample points for each rotating group
  const rotSamples = rotations.map((rot) => ({
    rot,
    pieces: rot.pieceIndices.map((pIdx) => ({
      pIdx,
      pts: getPieceSamplePoints(state[pIdx]),
      centers: state[pIdx].map(([r, c]) => ({ x: c, y: r })),
    })),
  }));

  // 2. Continuous sweep collision check (t = 1..SWEEP_STEPS - 1)
  // Check in chronological order of t so blockedAt returns the FIRST real contact angle!
  const minX = -0.48;
  const maxX = ctx.cols - 0.52;
  const minY = -0.48;
  const maxY = ctx.rows - 0.52;

  for (let step = 1; step <= SWEEP_STEPS; step++) {
    const t = step / SWEEP_STEPS;
    const isFinal = step === SWEEP_STEPS;

    // Track transformed centers per rotation group for inter-group collision checks
    const groupCentersAtT = rotSamples.length > 1 ? [] : null;

    for (let g = 0; g < rotSamples.length; g++) {
      const { rot, pieces } = rotSamples[g];
      const gCenters = groupCentersAtT ? [] : null;

      for (const pc of pieces) {
        for (const pt of pc.pts) {
          const [rx, ry] = rotatePointAt(pt.x, pt.y, rot.px, rot.py, rot.turnDir, t);

          if (pt.isCenter && gCenters) {
            gCenters.push({ x: rx, y: ry, pIdx: pc.pIdx });
          }

          // Frame bounds check
          if (pt.isCenter) {
            if (isFinal) {
              const nr = Math.round(ry);
              const nc = Math.round(rx);
              if (nr < 0 || nr >= ctx.rows || nc < 0 || nc >= ctx.cols) {
                return {
                  ok: false,
                  reason: 'bounds',
                  rotations,
                  blockedAt: { t, x: rx, y: ry, hitCell: [nr, nc] },
                };
              }
            } else if (rx < minX || rx > maxX || ry < minY || ry > maxY) {
              return {
                ok: false,
                reason: 'bounds',
                rotations,
                blockedAt: { t, x: rx, y: ry },
              };
            }
          }

          // Stationary obstacle check (walls & non-moving pieces)
          for (let oi = 0; oi < stationaryObstacles.length; oi++) {
            const obs = stationaryObstacles[oi];
            if (
              Math.abs(rx - obs.c) < COLLISION_HALF_BOX &&
              Math.abs(ry - obs.r) < COLLISION_HALF_BOX
            ) {
              return {
                ok: false,
                reason: obs.type,
                rotations,
                blockedAt: { t, x: rx, y: ry, hitCell: [obs.r, obs.c] },
              };
            }
          }
        }
      }

      if (groupCentersAtT) groupCentersAtT.push(gCenters);
    }

    // Moving-vs-moving check across DIFFERENT rotation groups (linked pins turning 2+ pieces)
    if (groupCentersAtT && groupCentersAtT.length > 1) {
      const minDistSq = PAIR_MIN_DIST * PAIR_MIN_DIST;
      for (let g1 = 0; g1 < groupCentersAtT.length; g1++) {
        const list1 = groupCentersAtT[g1];
        for (let g2 = g1 + 1; g2 < groupCentersAtT.length; g2++) {
          const list2 = groupCentersAtT[g2];
          for (let a = 0; a < list1.length; a++) {
            for (let b = 0; b < list2.length; b++) {
              const dx = list1[a].x - list2[b].x;
              const dy = list1[a].y - list2[b].y;
              if (dx * dx + dy * dy < minDistSq) {
                return {
                  ok: false,
                  reason: 'pair_collision',
                  rotations,
                  blockedAt: {
                    t,
                    x: (list1[a].x + list2[b].x) / 2,
                    y: (list1[a].y + list2[b].y) / 2,
                  },
                };
              }
            }
          }
        }
      }
    }
  }

  // 3. Build exact integer nextState and final exact cell overlap assertion
  const nextState = cloneState(state);
  const destCells = new Set(stationaryCellSet);

  for (const rot of rotations) {
    for (const pIdx of rot.pieceIndices) {
      const rotated = state[pIdx].map(([r, c]) =>
        rotateCell90(r, c, rot.px, rot.py, rot.turnDir)
      );
      for (const [nr, nc] of rotated) {
        if (nr < 0 || nr >= ctx.rows || nc < 0 || nc >= ctx.cols) {
          return { ok: false, reason: 'bounds', rotations, blockedAt: { t: 1, x: nc, y: nr } };
        }
        const k = cellKey(nr, nc);
        if (ctx.wallSet.has(k)) {
          return {
            ok: false,
            reason: 'wall',
            rotations,
            blockedAt: { t: 1, x: nc, y: nr, hitCell: [nr, nc] },
          };
        }
        if (destCells.has(k)) {
          return {
            ok: false,
            reason: 'pair_collision',
            rotations,
            blockedAt: { t: 1, x: nc, y: nr, hitCell: [nr, nc] },
          };
        }
        destCells.add(k);
      }
      nextState[pIdx] = rotated;
    }
  }

  return {
    ok: true,
    reason: 'ok',
    nextState,
    rotations,
  };
}

/**
 * List all distinct legal moves from `state`.
 * Deduplicates linked pins so BFS doesn't explore turning Pin A CW and Pin B CW as two separate actions
 * (if they have the same effect).
 */
export function getLegalMoves(ctx, state) {
  const moves = [];
  const seenLinkedActions = new Set();

  for (let i = 0; i < ctx.pivots.length; i++) {
    const p = ctx.pivots[i];
    const dirs = p.dir === 'cw' ? [1] : p.dir === 'ccw' ? [-1] : [1, -1];
    for (const d of dirs) {
      if (p.kind === 'cell' && p.linkGroup !== null) {
        // Canonical sign of group action = d * p.linkSign
        const groupKey = `${p.linkGroup}:${d * p.linkSign}`;
        if (seenLinkedActions.has(groupKey)) continue;
        seenLinkedActions.add(groupKey);
      }
      const res = evaluateMove(ctx, state, i, d);
      if (res.ok) {
        moves.push({
          pivotIdx: i,
          turnDir: d,
          nextState: res.nextState,
        });
      }
    }
  }
  return moves;
}

/**
 * List ALL legal player-facing (pivotIdx, turnDir) controls from `state`
 * WITHOUT deduplicating linked sibling pins or actions that reach identical states.
 * Used by the difficulty auditor to measure player-facing action branching and misclick risk.
 */
export function getAllPlayerActions(ctx, state) {
  const actions = [];
  for (let i = 0; i < ctx.pivots.length; i++) {
    const p = ctx.pivots[i];
    const dirs = p.dir === 'cw' ? [1] : p.dir === 'ccw' ? [-1] : [1, -1];
    for (const d of dirs) {
      const res = evaluateMove(ctx, state, i, d);
      if (res.ok) {
        let movingCount = 0;
        for (const rot of res.rotations) movingCount += rot.pieceIndices.length;
        actions.push({
          pivotIdx: i,
          turnDir: d,
          nextState: res.nextState,
          movingCount,
          rotations: res.rotations,
        });
      }
    }
  }
  return actions;
}

/**
 * Exact Breadth-First Search Solver.
 * Guarantees shortest optimal solution (minimum number of turns).
 *
 * Returns:
 * {
 *   solvable: boolean,
 *   optimalMoves: number | null,
 *   solution: [{ pivotIdx, turnDir }] | null,
 *   visitedCount: number,
 *   exhausted: boolean,
 *   goalStatesCount?: number
 * }
 */
export function solveBFS(ctx, startState = ctx.initialState, maxStates = 120000) {
  if (isSolved(ctx, startState)) {
    return {
      solvable: true,
      optimalMoves: 0,
      solution: [],
      visitedCount: 1,
      exhausted: false,
    };
  }

  const startKey = serializeState(ctx, startState);
  const visited = new Map();
  visited.set(startKey, { parent: null, move: null });

  const queue = [{ state: startState, key: startKey, depth: 0 }];
  let head = 0;

  while (head < queue.length) {
    const curr = queue[head++];
    if (visited.size > maxStates) {
      return {
        solvable: false,
        optimalMoves: null,
        solution: null,
        visitedCount: visited.size,
        exhausted: true,
      };
    }

    const moves = getLegalMoves(ctx, curr.state);
    for (let m = 0; m < moves.length; m++) {
      const mv = moves[m];
      const nextKey = serializeState(ctx, mv.nextState);
      if (visited.has(nextKey)) continue;

      visited.set(nextKey, {
        parent: curr.key,
        move: { pivotIdx: mv.pivotIdx, turnDir: mv.turnDir },
      });

      if (isSolved(ctx, mv.nextState)) {
        // Reconstruct path
        const path = [];
        let trace = nextKey;
        while (trace !== startKey) {
          const entry = visited.get(trace);
          path.push(entry.move);
          trace = entry.parent;
        }
        path.reverse();
        return {
          solvable: true,
          optimalMoves: path.length,
          solution: path,
          visitedCount: visited.size,
          exhausted: false,
        };
      }

      queue.push({ state: mv.nextState, key: nextKey, depth: curr.depth + 1 });
    }
  }

  return {
    solvable: false,
    optimalMoves: null,
    solution: null,
    visitedCount: visited.size,
    exhausted: false,
  };
}
