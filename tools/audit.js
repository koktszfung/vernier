/**
 * VERNIER — Puzzle Quality, Heuristic Difficulty, Pacing, Novelty & Visual-Clearance Auditor
 *
 * Runs exact BFS, full state-graph analysis, mechanic ablation, campaign pacing/novelty checks,
 * and exact rendered-polygon sweep clearance measurement across the campaign.
 *
 * Honesty note on metrics:
 *  - Graph quantities (par, |V|, exactOptimalWays, H_nb, H_act, log2Hit) are exact properties
 *    of the finite state/action transition graph when the graph is NOT truncated.
 *  - visualHeuristic(), deceptionBits, blindMin/Exp/Max, couplingScore, and the 4-pillar H-Index
 *    are UNCALIBRATED HEURISTIC PROXIES for human puzzle difficulty (not validated psychometric
 *    measurements). Collinearity among metrics is measured and printed via a Pearson r matrix.
 */
import fs from 'node:fs';
import {
  createLevelContext,
  solveBFS,
  serializeState,
  getLegalMoves,
  getAllPlayerActions,
  evaluateMove,
  rotatePointAt,
  cellKey,
  isSolved,
  isPieceSolved,
} from '../src/engine.js';

/**
 * Default visual geometry parameters (kept synchronized with src/renderer.js).
 * Coordinates are in grid-cell units (1 cell = 1.0).
 */
export const DEFAULT_VISUAL_GEOM = {
  enamel: { style: 'rounded', halfW: 0.275, cornerR: 0.272, concaveR: 0.11 },
  slate: { style: 'chamfer', halfW: 0.268, chamfer: 0.155, concaveR: 0.08 },
  wallRad: 0.28,
};

/**
 * Legacy pre-redesign geometry parameters (for before/after comparison).
 */
export const LEGACY_VISUAL_GEOM = {
  enamel: { style: 'rounded', halfW: 0.37, cornerR: 0.16, concaveR: 0.16 },
  slate: { style: 'rounded', halfW: 0.37, cornerR: 0.16, concaveR: 0.16 },
  wallRad: 0.37,
};

/**
 * Fixed reference anchors for the 4-pillar equal-weight heuristic H-Index (0–100 scale).
 * Fixed anchors keep Before and After campaigns on the exact same ruler without rescaling bias.
 */
export const HEURISTIC_ANCHORS = {
  actionSurprisal: 25.0, // bits (H_act)
  deceptionBits: 5.0,    // log2(greedyExpanded / par)
  blindExp: 12.0,        // expected worst visual-stall streak (turns)
  couplingScore: 14.0,   // combined interference + joint moves + order-lock score
};

// ---------------------------------------------------------------------------
// 1. Visual Proximity Heuristic (uncalibrated naive-player proxy)
// ---------------------------------------------------------------------------

/**
 * Exact minimum-cost bipartite Manhattan matching between two small cell lists (n <= 6).
 * Unlike centroid displacement, cell-to-cell matching never cancels out under in-place rotations.
 */
function minBipartiteManhattan(srcCells, dstCells) {
  const n = srcCells.length;
  if (n === 0) return 0;
  if (n === 1) {
    return Math.abs(srcCells[0][0] - dstCells[0][0]) + Math.abs(srcCells[0][1] - dstCells[0][1]);
  }
  const used = new Uint8Array(n);
  let best = Infinity;
  const dfs = (i, acc) => {
    if (acc >= best) return;
    if (i === n) {
      best = acc;
      return;
    }
    const [r1, c1] = srcCells[i];
    for (let j = 0; j < n; j++) {
      if (used[j]) continue;
      used[j] = 1;
      const d = Math.abs(r1 - dstCells[j][0]) + Math.abs(c1 - dstCells[j][1]);
      dfs(i + 1, acc + d);
      used[j] = 0;
    }
  };
  dfs(0, 0);
  return best;
}

/**
 * Uncalibrated naive human visual-proximity heuristic h(state):
 *  - For each unsolved target piece, computes exact minimum cell-to-cell Manhattan matching
 *    to its target recess (pinning the jewel cell to the jewel socket when present, avoiding
 *    both centroid cancellation and arbitrary jewel multipliers).
 *  - Adds +1 per target cell not yet covered by its piece, +1 if the jewel is unseated.
 *  - Adds +1 per target cell of an unsolved piece currently obstructed by a slate counterweight
 *    or another piece (captures obvious visual obstruction).
 *
 * Limitation: Intentionally blind to arc sweeps, parity constraints, ratchets, and decoupling;
 * deceptionBits and blindHorizon measure how severely naive visual progress misleads the player.
 */
export function visualHeuristic(ctx, state) {
  let h = 0;
  const occ = new Map();
  for (let pIdx = 0; pIdx < state.length; pIdx++) {
    for (const [r, c] of state[pIdx]) {
      occ.set(cellKey(r, c), pIdx);
    }
  }

  for (let i = 0; i < ctx.piecesMeta.length; i++) {
    const meta = ctx.piecesMeta[i];
    if (!meta.target) continue;
    if (isPieceSolved(ctx, state, i)) continue;

    const cells = state[i];
    const tCells = meta.target.cells;

    if (meta.target.jewelCell && meta.jewelIndex !== null) {
      const [jr, jc] = cells[meta.jewelIndex];
      const [tjr, tjc] = meta.target.jewelCell;
      h += Math.abs(jr - tjr) + Math.abs(jc - tjc);
      if (jr !== tjr || jc !== tjc) h += 1;

      const remSrc = cells.filter((_, idx) => idx !== meta.jewelIndex);
      const remDst = tCells.filter(([r, c]) => !(r === tjr && c === tjc));
      if (remSrc.length === remDst.length) {
        h += minBipartiteManhattan(remSrc, remDst);
      }
    } else {
      h += minBipartiteManhattan(cells, tCells);
    }

    for (const [r, c] of cells) {
      if (!meta.target.cellKeySet.has(cellKey(r, c))) h += 1;
    }
    for (const [tr, tc] of tCells) {
      const occupant = occ.get(cellKey(tr, tc));
      if (occupant !== undefined && occupant !== i) {
        h += 1;
      }
    }
  }
  return h;
}

// ---------------------------------------------------------------------------
// 2. Exact State-Graph & Heuristic Difficulty Analyzer
// ---------------------------------------------------------------------------

function logFactorial(n) {
  let s = 0;
  for (let i = 2; i <= n; i++) s += Math.log2(i);
  return s;
}

function log2Multinomial(counts) {
  const sum = counts.reduce((a, b) => a + b, 0);
  let bits = logFactorial(sum);
  for (const c of counts) bits -= logFactorial(c);
  return bits;
}

/**
 * Full state-graph, action-branching, blind-horizon, and coupling analysis for a level.
 * Never silently hides graph truncation or hitting-time fallback: flags `truncated` and
 * lists every affected metric in `partialMetrics`.
 */
export function analyzeDifficulty(levelDef, maxStates = 80000, hitMaxStates = 8000) {
  const ctx = createLevelContext(levelDef);
  const startKey = serializeState(ctx, ctx.initialState);

  const states = new Map();
  const adj = [];         // distinct successor state indices
  const revAdj = [];      // reverse distinct-state edges
  const actionEdges = []; // ALL player-clickable legal actions { pivotIdx, turnDir, nextIdx, movingCount }

  const addState = (key, state) => {
    const idx = states.size;
    states.set(key, { key, state, idx, solved: isSolved(ctx, state) });
    adj.push([]);
    revAdj.push([]);
    actionEdges.push([]);
    return idx;
  };

  addState(startKey, ctx.initialState);
  const queue = [startKey];
  let head = 0;
  let truncated = false;

  while (head < queue.length) {
    const k = queue[head++];
    const info = states.get(k);
    const seenOut = new Set();
    const playerActions = getAllPlayerActions(ctx, info.state);

    for (const act of playerActions) {
      const nk = serializeState(ctx, act.nextState);
      let nIdx;
      if (!states.has(nk)) {
        if (states.size >= maxStates) {
          truncated = true;
          continue;
        }
        nIdx = addState(nk, act.nextState);
        queue.push(nk);
      } else {
        nIdx = states.get(nk).idx;
      }

      actionEdges[info.idx].push({
        pivotIdx: act.pivotIdx,
        turnDir: act.turnDir,
        nextIdx: nIdx,
        movingCount: act.movingCount,
      });

      if (!seenOut.has(nk)) {
        seenOut.add(nk);
        adj[info.idx].push(nIdx);
        revAdj[nIdx].push(info.idx);
      }
    }
  }

  const N = states.size;
  const stateList = Array.from(states.values());

  // Reverse BFS from all goal states -> exact distToGoal[u]
  const distToGoal = new Int32Array(N).fill(-1);
  const bq = [];
  let bhead = 0;
  for (const s of stateList) {
    if (s.solved) {
      distToGoal[s.idx] = 0;
      bq.push(s.idx);
    }
  }
  while (bhead < bq.length) {
    const u = bq[bhead++];
    for (const prev of revAdj[u]) {
      if (distToGoal[prev] === -1) {
        distToGoal[prev] = distToGoal[u] + 1;
        bq.push(prev);
      }
    }
  }

  const par = distToGoal[0];
  if (par < 0) {
    return {
      solvable: false,
      truncated,
      stateCount: N,
      partialMetrics: truncated ? ['all'] : [],
    };
  }

  // Exact uncapped optimal-path count via DAG DP (in floating point; exact up to 2^53)
  const waysMemo = new Float64Array(N).fill(-1);
  const countOptWays = (u) => {
    if (distToGoal[u] === 0) return 1;
    if (waysMemo[u] >= 0) return waysMemo[u];
    const d = distToGoal[u];
    let w = 0;
    for (const v of adj[u]) {
      if (distToGoal[v] === d - 1) w += countOptWays(v);
    }
    waysMemo[u] = w;
    return w;
  };
  const exactOptimalWays = countOptWays(0);

  // Branching statistics: state-level vs player-action-level
  let sumStateBranch = 0;
  let sumActionBranch = 0;
  let nonGoalCount = 0;
  for (let u = 0; u < N; u++) {
    if (distToGoal[u] === 0) continue;
    nonGoalCount++;
    sumStateBranch += adj[u].length;
    sumActionBranch += actionEdges[u].length;
  }
  const avgStateBranch = nonGoalCount > 0 ? sumStateBranch / nonGoalCount : 0;
  const avgActionBranch = nonGoalCount > 0 ? sumActionBranch / nonGoalCount : 0;
  const actionRedundancy = avgStateBranch > 0 ? avgActionBranch / avgStateBranch : 1;

  // 1a. Non-backtracking state-level optimal-path surprisal H_nb (bits)
  const memoNB = new Map();
  const calcNB = (u, prev) => {
    const d = distToGoal[u];
    if (d <= 0) return 0;
    const mk = `${u}:${prev}`;
    if (memoNB.has(mk)) return memoNB.get(mk);
    const nbOuts = adj[u].filter((v) => v !== prev);
    const optOuts = nbOuts.filter((v) => distToGoal[v] === d - 1);
    const b = Math.max(1, nbOuts.length);
    const k = Math.max(1, optOuts.length);
    let sum = 0;
    for (const v of optOuts) sum += calcNB(v, u);
    const val = Math.log2(b / k) + sum / k;
    memoNB.set(mk, val);
    return val;
  };
  const nbSurprisal = calcNB(0, -1);

  // 1b. Non-backtracking player-action surprisal H_act (bits)
  // Counts every distinct clickable (pivotIdx, turnDir) control rather than collapsed states.
  const memoAct = new Map();
  const calcAct = (u, prev) => {
    const d = distToGoal[u];
    if (d <= 0) return 0;
    const mk = `${u}:${prev}`;
    if (memoAct.has(mk)) return memoAct.get(mk);
    const nbActs = actionEdges[u].filter((e) => e.nextIdx !== prev);
    const optActs = nbActs.filter((e) => distToGoal[e.nextIdx] === d - 1);
    const b = Math.max(1, nbActs.length);
    const k = Math.max(1, optActs.length);
    let sum = 0;
    for (const e of optActs) sum += calcAct(e.nextIdx, u);
    const val = Math.log2(b / k) + sum / k;
    memoAct.set(mk, val);
    return val;
  };
  const actionSurprisal = calcAct(0, -1);

  // 2. Blind Lookahead Horizon: Min, Expected, and Worst-case across optimal paths
  const hCache = new Float64Array(N);
  for (let i = 0; i < N; i++) hCache[i] = visualHeuristic(ctx, stateList[i].state);
  const startH = hCache[0];

  const memoBlind = new Map();
  const calcBlindStats = (u, bestH, curStreak, maxStreak) => {
    const d = distToGoal[u];
    if (d <= 0) return { min: maxStreak, exp: maxStreak, max: maxStreak };
    const mk = `${u}:${bestH}:${curStreak}:${maxStreak}`;
    if (memoBlind.has(mk)) return memoBlind.get(mk);

    const optOuts = adj[u].filter((v) => distToGoal[v] === d - 1);
    let minV = Infinity;
    let maxV = -Infinity;
    let sumExp = 0;

    for (const v of optOuts) {
      const hv = hCache[v];
      let nBest = bestH;
      let nStreak;
      if (hv < bestH) {
        nBest = hv;
        nStreak = 0;
      } else {
        nStreak = curStreak + 1;
      }
      const nMax = Math.max(maxStreak, nStreak);
      const sub = calcBlindStats(v, nBest, nStreak, nMax);
      if (sub.min < minV) minV = sub.min;
      if (sub.max > maxV) maxV = sub.max;
      sumExp += sub.exp;
    }

    const res = { min: minV, exp: sumExp / Math.max(1, optOuts.length), max: maxV };
    memoBlind.set(mk, res);
    return res;
  };
  const blindStats = calcBlindStats(0, startH, 0, 0);

  // 3. Anti-Greedy Heuristic Deception log2(GreedyExpanded / par)
  let greedyExpanded = 0;
  {
    const gVisited = new Set([0]);
    const pq = [{ idx: 0, h: startH, d: 0 }];
    while (pq.length > 0) {
      pq.sort((a, b) => a.h - b.h || a.d - b.d);
      const cur = pq.shift();
      greedyExpanded++;
      if (stateList[cur.idx].solved) break;
      for (const v of adj[cur.idx]) {
        if (!gVisited.has(v)) {
          gVisited.add(v);
          pq.push({ idx: v, h: hCache[v], d: cur.d + 1 });
        }
      }
    }
  }
  const deceptionBits = Math.log2(Math.max(1, greedyExpanded / Math.max(1, par)));

  // 4. Absorbing Random-Walk Hitting Entropy log2(E[T_hit]) (with dead-end reset)
  // Computed via Gauss-Seidel only when graph is untruncated and within hitMaxStates.
  const partialMetrics = [];
  if (truncated) {
    partialMetrics.push(
      'stateCount',
      'exactOptimalWays',
      'nbSurprisal',
      'actionSurprisal',
      'blind',
      'deceptionBits',
      'log2Hit',
      'coupling',
      'hIndex'
    );
  }

  let log2Hit = null;
  let hitTimeExact = false;
  if (!truncated && N <= hitMaxStates) {
    // Solve (I - P) H = 1 for non-goal states, with dead-ends/unreachable resetting to start (H[u] = 1 + H[0])
    // using sparse BiCGSTAB (converges to <1e-6 residual in tens of iterations even for large graphs).
    const applyA = (x, out) => {
      for (let u = 0; u < N; u++) {
        if (distToGoal[u] === 0) {
          out[u] = x[u];
        } else if (distToGoal[u] === -1 || adj[u].length === 0) {
          out[u] = x[u] - x[0];
        } else {
          let s = 0;
          const nb = adj[u];
          for (let j = 0; j < nb.length; j++) s += x[nb[j]];
          out[u] = x[u] - s / nb.length;
        }
      }
    };
    const dot = (a, b) => {
      let s = 0;
      for (let i = 0; i < N; i++) s += a[i] * b[i];
      return s;
    };

    const b = new Float64Array(N);
    const x = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      b[i] = distToGoal[i] === 0 ? 0 : 1;
      x[i] = distToGoal[i] === 0 ? 0 : distToGoal[i] > 0 ? distToGoal[i] * 2 : par * 3;
    }

    let converged = false;

    if (N <= 64) {
      // Exact dense Gaussian elimination with partial pivoting for small state graphs
      const M = Array.from({ length: N }, () => new Float64Array(N + 1));
      for (let u = 0; u < N; u++) {
        M[u][u] = 1;
        if (distToGoal[u] === 0) {
          M[u][N] = 0;
        } else if (distToGoal[u] === -1 || adj[u].length === 0) {
          M[u][0] -= 1;
          M[u][N] = 1;
        } else {
          const invDeg = 1 / adj[u].length;
          for (const nb of adj[u]) M[u][nb] -= invDeg;
          M[u][N] = 1;
        }
      }
      for (let col = 0; col < N; col++) {
        let piv = col;
        for (let row = col + 1; row < N; row++) {
          if (Math.abs(M[row][col]) > Math.abs(M[piv][col])) piv = row;
        }
        if (piv !== col) {
          const tmp = M[col];
          M[col] = M[piv];
          M[piv] = tmp;
        }
        const diag = M[col][col];
        if (Math.abs(diag) < 1e-14) break;
        for (let row = col + 1; row < N; row++) {
          const f = M[row][col] / diag;
          if (f === 0) continue;
          for (let k = col; k <= N; k++) M[row][k] -= f * M[col][k];
        }
      }
      for (let row = N - 1; row >= 0; row--) {
        let sum = M[row][N];
        for (let k = row + 1; k < N; k++) sum -= M[row][k] * x[k];
        x[row] = Math.abs(M[row][row]) > 1e-14 ? sum / M[row][row] : 0;
      }
      converged = true;
    }

    const r = new Float64Array(N);
    const rHat = new Float64Array(N);
    const p = new Float64Array(N);
    const v = new Float64Array(N);
    const s = new Float64Array(N);
    const t = new Float64Array(N);
    const ax = new Float64Array(N);

    if (!converged) {
      applyA(x, ax);
      for (let i = 0; i < N; i++) {
        r[i] = b[i] - ax[i];
        rHat[i] = r[i];
      }
    }

    let rho = 1;
    let alpha = 1;
    let omega = 1;

    for (let iter = 0; !converged && iter < 1200; iter++) {
      let maxR = 0;
      for (let i = 0; i < N; i++) {
        const a = Math.abs(r[i]);
        if (a > maxR) maxR = a;
      }
      if (maxR < 1e-6) {
        converged = true;
        break;
      }
      const rhoNew = dot(rHat, r);
      if (Math.abs(rhoNew) < 1e-30) break;
      const beta = iter === 0 ? 0 : (rhoNew / rho) * (alpha / omega);
      for (let i = 0; i < N; i++) {
        p[i] = r[i] + beta * (p[i] - omega * v[i]);
      }
      applyA(p, v);
      const rHatV = dot(rHat, v);
      if (Math.abs(rHatV) < 1e-30) break;
      alpha = rhoNew / rHatV;
      for (let i = 0; i < N; i++) {
        s[i] = r[i] - alpha * v[i];
      }
      let maxS = 0;
      for (let i = 0; i < N; i++) {
        const a = Math.abs(s[i]);
        if (a > maxS) maxS = a;
      }
      if (maxS < 1e-6) {
        for (let i = 0; i < N; i++) x[i] += alpha * p[i];
        converged = true;
        break;
      }
      applyA(s, t);
      const tt = dot(t, t);
      if (tt < 1e-30) break;
      omega = dot(t, s) / tt;
      for (let i = 0; i < N; i++) {
        x[i] += alpha * p[i] + omega * s[i];
        r[i] = s[i] - omega * t[i];
      }
      rho = rhoNew;
      if (Math.abs(omega) < 1e-30) break;
    }

    // Verify exact equation residual
    applyA(x, ax);
    let finalMaxRes = 0;
    for (let i = 0; i < N; i++) {
      const e = Math.abs(b[i] - ax[i]);
      if (e > finalMaxRes) finalMaxRes = e;
    }
    converged = converged && finalMaxRes < 1e-4 && Number.isFinite(x[0]) && x[0] >= 0;

    if (converged) {
      log2Hit = Math.log2(Math.max(1, x[0]));
      hitTimeExact = true;
    } else {
      log2Hit = Number.isFinite(x[0]) && x[0] > 0 ? Math.log2(Math.max(1, x[0])) : null;
      hitTimeExact = false;
      partialMetrics.push('log2Hit');
    }
  } else if (!truncated) {
    partialMetrics.push('log2Hit');
  }

  // 5. Improved Multi-Piece Coupling Model
  // Measures:
  //  (a) soloParDelta: joint par - sum(solo target-piece pars)
  //  (b) slateDelta: joint par - par without slate pieces (when slate exists)
  //  (c) orderLockBits & interleavingRatio: restriction vs independent multinomial interleavings
  //  (d) jointMovesExp / multiMoveRate: expected optimal moves rotating >=2 pieces simultaneously
  //  (e) indirectPieceCount: pieces with no cell pin of their own at start (e.g., escorted via crowns)
  let jointMovesExp = 0;
  let multiMoveRate = 0;
  {
    const memoJM = new Float64Array(N).fill(-1);
    const calcJM = (u) => {
      const d = distToGoal[u];
      if (d <= 0) return 0;
      if (memoJM[u] >= 0) return memoJM[u];
      // Group optimal edges by successor state to average uniformly over optimal transitions
      const optStates = adj[u].filter((v) => distToGoal[v] === d - 1);
      let sum = 0;
      for (const v of optStates) {
        const matchingActs = actionEdges[u].filter((e) => e.nextIdx === v);
        const isMulti = matchingActs.some((e) => e.movingCount >= 2) ? 1 : 0;
        sum += isMulti + calcJM(v);
      }
      const val = sum / Math.max(1, optStates.length);
      memoJM[u] = val;
      return val;
    };
    jointMovesExp = calcJM(0);
    multiMoveRate = par > 0 ? jointMovesExp / par : 0;
  }

  let indirectPieceCount = 0;
  {
    const cellPinKeys = new Set(
      ctx.pivots.filter((p) => p.kind === 'cell').map((p) => cellKey(p.r, p.c))
    );
    for (let i = 0; i < ctx.initialState.length; i++) {
      const hasDirectPin = ctx.initialState[i].some(([r, c]) => cellPinKeys.has(cellKey(r, c)));
      if (!hasDirectPin) indirectPieceCount++;
    }
  }

  let soloPars = null;
  let soloWays = null;
  let soloParDelta = 0;
  let slateDelta = null;
  let independentWaysLog2 = null;
  let orderLockBits = 0;
  let interleavingRatio = null;
  let couplingScore = 0;

  if (levelDef.pieces.length > 1) {
    const targetPieces = levelDef.pieces.filter((p) => p.target);
    const hasSlate = levelDef.pieces.some((p) => !p.target);
    soloPars = [];
    soloWays = [];
    let sumSolo = 0;
    let allFinite = true;

    for (const p of targetPieces) {
      const soloDef = { ...levelDef, pieces: [p] };
      const soloCtx = createLevelContext(soloDef);
      const sr = solveBFS(soloCtx, soloCtx.initialState, 50000);
      if (!sr.solvable) {
        soloPars.push(Infinity);
        soloWays.push(0);
        allFinite = false;
      } else {
        soloPars.push(sr.optimalMoves);
        sumSolo += sr.optimalMoves;
        soloWays.push(countOptimalSolutions(soloCtx, sr.optimalMoves, 1e9));
      }
    }

    soloParDelta = allFinite ? par - sumSolo : Infinity;

    if (hasSlate) {
      const noSlateDef = { ...levelDef, pieces: targetPieces };
      const rNoSlate = solveBFS(createLevelContext(noSlateDef), undefined, 50000);
      slateDelta = rNoSlate.solvable ? par - rNoSlate.optimalMoves : Infinity;
    }

    if (targetPieces.length >= 2 && allFinite) {
      const multiLog2 = log2Multinomial(soloPars);
      const soloWaysLog2 = soloWays.reduce((a, w) => a + Math.log2(Math.max(1, w)), 0);
      independentWaysLog2 = multiLog2 + soloWaysLog2;
      const actualLog2 = Math.log2(Math.max(1, exactOptimalWays));
      orderLockBits = Math.max(0, independentWaysLog2 - actualLog2);
      if (soloParDelta === 0) {
        interleavingRatio = Math.pow(2, actualLog2 - independentWaysLog2);
      }
    }

    // Heuristic coupling score combining:
    //  - Extra interference turns (soloParDelta when > 0; already covers slateDelta for 1-target+slate)
    //  - Simultaneous multi-piece move load (0.5 * expected joint moves)
    //  - Sequencing restriction (0.5 * min(orderLockBits, 12))
    //  - Indirectly controlled pieces bonus (+1.0 per pinless piece escorted by crowns)
    const extraMoves = Number.isFinite(soloParDelta) ? Math.max(0, soloParDelta) : par;
    couplingScore =
      extraMoves +
      0.5 * jointMovesExp +
      0.5 * Math.min(orderLockBits, 12) +
      indirectPieceCount * 1.0;
  }

  // 6. Uncalibrated 4-Pillar Equal-Weight Heuristic Difficulty Index (0–100 scale)
  // Does NOT double-count H_nb and log2Hit; uses action-level H_act as the single branching pillar.
  const pillars = {
    search: actionSurprisal / HEURISTIC_ANCHORS.actionSurprisal,
    deception: deceptionBits / HEURISTIC_ANCHORS.deceptionBits,
    lookahead: blindStats.exp / HEURISTIC_ANCHORS.blindExp,
    coupling: couplingScore / HEURISTIC_ANCHORS.couplingScore,
  };
  const hIndex =
    25 * (pillars.search + pillars.deception + pillars.lookahead + pillars.coupling);

  return {
    solvable: true,
    par,
    stateCount: N,
    truncated,
    hitTimeExact,
    partialMetrics,
    exactOptimalWays,
    avgStateBranch,
    avgActionBranch,
    actionRedundancy,
    nbSurprisal,
    actionSurprisal,
    blindMin: blindStats.min,
    blindExp: blindStats.exp,
    blindMax: blindStats.max,
    blindHorizon: blindStats.exp,
    deceptionBits,
    greedyExpanded,
    log2Hit,
    coordOverhead: soloParDelta,
    soloPars,
    coupling: {
      soloPars,
      soloWays,
      soloParDelta,
      slateDelta,
      independentWaysLog2,
      orderLockBits,
      interleavingRatio,
      multiMoveRate,
      jointMovesExp,
      indirectPieceCount,
      couplingScore,
    },
    pillars,
    hIndex,
    dScore: hIndex,
  };
}

/**
 * Count how many distinct optimal-length solutions exist (capped at `cap`).
 */
export function countOptimalSolutions(ctx, optimalLen, cap = 1000) {
  if (optimalLen === 0) return 1;
  const startKey = serializeState(ctx, ctx.initialState);
  const dist = new Map([[startKey, 0]]);
  const ways = new Map([[startKey, 1]]);
  const queue = [{ state: ctx.initialState, key: startKey, depth: 0 }];
  let head = 0;
  let totalGoalWays = 0;

  while (head < queue.length) {
    const curr = queue[head++];
    if (curr.depth >= optimalLen) continue;
    const currWays = ways.get(curr.key);
    const moves = getLegalMoves(ctx, curr.state);
    for (const mv of moves) {
      const nk = serializeState(ctx, mv.nextState);
      const nd = curr.depth + 1;
      if (!dist.has(nk)) {
        dist.set(nk, nd);
        ways.set(nk, Math.min(cap, currWays));
        if (nd < optimalLen && !isSolved(ctx, mv.nextState)) {
          queue.push({ state: mv.nextState, key: nk, depth: nd });
        } else if (nd === optimalLen && isSolved(ctx, mv.nextState)) {
          totalGoalWays = Math.min(cap, totalGoalWays + currWays);
        }
      } else if (dist.get(nk) === nd) {
        const nextW = Math.min(cap, ways.get(nk) + currWays);
        ways.set(nk, nextW);
        if (nd === optimalLen && isSolved(ctx, mv.nextState)) {
          totalGoalWays = Math.min(cap, totalGoalWays + currWays);
        }
      }
    }
  }
  return totalGoalWays;
}

// ---------------------------------------------------------------------------
// 3. Rendered-Polygon Visual-Clearance Auditor
// ---------------------------------------------------------------------------

/**
 * Build the exact outer boundary polygon of a piece in grid-center coordinates
 * matching src/renderer.js (_traceUnifiedPolyominoPath for enamel or chamfered slate).
 */
export function buildPiecePolygonGrid(cells, shapeSpec, arcSegments = 6) {
  const set = new Set(cells.map(([r, c]) => cellKey(r, c)));
  const edges = [];
  for (const [r, c] of cells) {
    if (!set.has(cellKey(r - 1, c))) edges.push([[c, r], [c + 1, r]]);
    if (!set.has(cellKey(r, c + 1))) edges.push([[c + 1, r], [c + 1, r + 1]]);
    if (!set.has(cellKey(r + 1, c))) edges.push([[c + 1, r + 1], [c, r + 1]]);
    if (!set.has(cellKey(r, c - 1))) edges.push([[c, r + 1], [c, r]]);
  }
  const adj = new Map();
  for (const e of edges) {
    const k = `${e[0][0]},${e[0][1]}`;
    if (!adj.has(k)) adj.set(k, []);
    adj.get(k).push(e);
  }
  const used = new Set();
  const loops = [];
  for (const e of edges) {
    const ek = `${e[0][0]},${e[0][1]}->${e[1][0]},${e[1][1]}`;
    if (used.has(ek)) continue;
    const pts = [];
    let curr = e;
    while (curr) {
      const ck = `${curr[0][0]},${curr[0][1]}->${curr[1][0]},${curr[1][1]}`;
      if (used.has(ck)) break;
      used.add(ck);
      pts.push(curr[0]);
      const nextList = adj.get(`${curr[1][0]},${curr[1][1]}`) || [];
      curr = nextList.find((ne) => !used.has(`${ne[0][0]},${ne[0][1]}->${ne[1][0]},${ne[1][1]}`));
    }
    const simplified = [];
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[(i - 1 + pts.length) % pts.length];
      const cur = pts[i];
      const next = pts[(i + 1) % pts.length];
      if ((cur[0] - prev[0]) * (next[1] - cur[1]) - (cur[1] - prev[1]) * (next[0] - cur[0]) !== 0) {
        simplified.push(cur);
      }
    }
    if (simplified.length >= 3) loops.push(simplified);
  }

  const inset = 0.5 - shapeSpec.halfW;
  const loop = loops[0];
  const n = loop.length;
  const offsetPts = [];
  const isConvex = [];

  for (let i = 0; i < n; i++) {
    const pPrev = loop[(i - 1 + n) % n];
    const pCur = loop[i];
    const pNext = loop[(i + 1) % n];
    const d1x = Math.sign(pCur[0] - pPrev[0]);
    const d1y = Math.sign(pCur[1] - pPrev[1]);
    const d2x = Math.sign(pNext[0] - pCur[0]);
    const d2y = Math.sign(pNext[1] - pCur[1]);
    // CW loop in screen coords (+x right, +y down): convex turn has d1 x d2 > 0
    isConvex.push(d1x * d2y - d1y * d2x > 0);
    const n1x = -d1y;
    const n1y = d1x;
    const n2x = -d2y;
    const n2y = d2x;
    offsetPts.push([
      pCur[0] - 0.5 + (n1x + n2x) * inset,
      pCur[1] - 0.5 + (n1y + n2y) * inset,
    ]);
  }

  const poly = [];
  for (let i = 0; i < n; i++) {
    const prev = offsetPts[(i - 1 + n) % n];
    const cur = offsetPts[i];
    const next = offsetPts[(i + 1) % n];
    const v1x = prev[0] - cur[0];
    const v1y = prev[1] - cur[1];
    const v2x = next[0] - cur[0];
    const v2y = next[1] - cur[1];
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    const u1x = v1x / len1;
    const u1y = v1y / len1;
    const u2x = v2x / len2;
    const u2y = v2y / len2;

    if (shapeSpec.style === 'chamfer' && isConvex[i]) {
      const ch = Math.min(shapeSpec.chamfer, len1 * 0.48, len2 * 0.48);
      poly.push([cur[0] + u1x * ch, cur[1] + u1y * ch]);
      poly.push([cur[0] + u2x * ch, cur[1] + u2y * ch]);
    } else {
      const targetR = isConvex[i] ? shapeSpec.cornerR : (shapeSpec.concaveR ?? shapeSpec.cornerR);
      const r = Math.min(targetR, len1 * 0.495, len2 * 0.495);
      const t1 = [cur[0] + u1x * r, cur[1] + u1y * r];
      const t2 = [cur[0] + u2x * r, cur[1] + u2y * r];
      const center = [cur[0] + (u1x + u2x) * r, cur[1] + (u1y + u2y) * r];
      const a1 = Math.atan2(t1[1] - center[1], t1[0] - center[0]);
      const a2 = Math.atan2(t2[1] - center[1], t2[0] - center[0]);
      let da = a2 - a1;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      for (let s = 0; s <= arcSegments; s++) {
        const a = a1 + (da * s) / arcSegments;
        poly.push([center[0] + Math.cos(a) * r, center[1] + Math.sin(a) * r]);
      }
    }
  }
  return poly;
}

function buildWallOctagonGrid(r, c, rad) {
  const poly = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    poly.push([c + Math.cos(a) * rad, r + Math.sin(a) * rad]);
  }
  return poly;
}

function pointInPoly(pt, poly) {
  let inside = false;
  const [x, y] = pt;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function segSegIntersect(a, b, c, d) {
  const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = cross(a, b, c);
  const d2 = cross(a, b, d);
  const d3 = cross(c, d, a);
  const d4 = cross(c, d, b);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function ptSegDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function polySignedDist(p1, p2) {
  for (let i = 0; i < p1.length; i++) {
    const a = p1[i];
    const b = p1[(i + 1) % p1.length];
    for (let j = 0; j < p2.length; j++) {
      const c = p2[j];
      const d = p2[(j + 1) % p2.length];
      if (segSegIntersect(a, b, c, d)) {
        let maxPen = 0;
        for (const pt of p1) {
          if (pointInPoly(pt, p2)) {
            let md = Infinity;
            for (let k = 0; k < p2.length; k++) {
              md = Math.min(md, ptSegDist(pt, p2[k], p2[(k + 1) % p2.length]));
            }
            if (md > maxPen) maxPen = md;
          }
        }
        for (const pt of p2) {
          if (pointInPoly(pt, p1)) {
            let md = Infinity;
            for (let k = 0; k < p1.length; k++) {
              md = Math.min(md, ptSegDist(pt, p1[k], p1[(k + 1) % p1.length]));
            }
            if (md > maxPen) maxPen = md;
          }
        }
        return -Math.max(maxPen, 1e-4);
      }
    }
  }
  if (pointInPoly(p1[0], p2) || pointInPoly(p2[0], p1)) return -0.5;
  let minD = Infinity;
  for (let i = 0; i < p1.length; i++) {
    for (let j = 0; j < p2.length; j++) {
      const d1 = ptSegDist(p1[i], p2[j], p2[(j + 1) % p2.length]);
      if (d1 < minD) minD = d1;
      const d2 = ptSegDist(p2[j], p1[i], p1[(i + 1) % p1.length]);
      if (d2 < minD) minD = d2;
    }
  }
  return minD;
}

function rotatePolyGrid(poly, px, py, turnDir, t) {
  return poly.map(([x, y]) => rotatePointAt(x, y, px, py, turnDir, t));
}

function measureMoveMinClearance(ctx, state, ev, geom, steps = 24) {
  const movingSet = new Set();
  for (const rot of ev.rotations) {
    for (const pi of rot.pieceIndices) movingSet.add(pi);
  }
  const basePolys = state.map((cells, idx) => {
    const spec = ctx.piecesMeta[idx].target ? geom.enamel : geom.slate;
    return buildPiecePolygonGrid(cells, spec);
  });
  const wallPolys = ctx.walls.map(([r, c]) => buildWallOctagonGrid(r, c, geom.wallRad));

  let minD = Infinity;
  let detail = null;

  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const groupPolys = ev.rotations.map((rot) =>
      rot.pieceIndices.map((pi) => ({
        pi,
        poly: rotatePolyGrid(basePolys[pi], rot.px, rot.py, rot.turnDir, t),
      }))
    );

    for (const gp of groupPolys) {
      for (const { pi, poly } of gp) {
        for (let wi = 0; wi < wallPolys.length; wi++) {
          const d = polySignedDist(poly, wallPolys[wi]);
          if (d < minD) {
            minD = d;
            detail = { t, kind: 'wall', piece: pi, target: ctx.walls[wi], dist: d };
          }
        }
        for (let oi = 0; oi < state.length; oi++) {
          if (movingSet.has(oi)) continue;
          const d = polySignedDist(poly, basePolys[oi]);
          if (d < minD) {
            minD = d;
            detail = { t, kind: 'piece', piece: pi, target: oi, dist: d };
          }
        }
      }
    }

    for (let g1 = 0; g1 < groupPolys.length; g1++) {
      for (let g2 = g1 + 1; g2 < groupPolys.length; g2++) {
        for (const a of groupPolys[g1]) {
          for (const b of groupPolys[g2]) {
            const d = polySignedDist(a.poly, b.poly);
            if (d < minD) {
              minD = d;
              detail = { t, kind: 'pair', piece: a.pi, target: b.pi, dist: d };
            }
          }
        }
      }
    }
  }
  return { minDist: minD, detail };
}

/**
 * Audit rendered-polygon clearance across:
 *  - Every move of the optimal solution (`optimalMinClearance`)
 *  - Every legal opening move from the initial state (`openingMinClearance`)
 */
export function auditVisualClearance(levelDef, geom = DEFAULT_VISUAL_GEOM, solution = null) {
  const ctx = createLevelContext(levelDef);
  const sol = solution || solveBFS(ctx, ctx.initialState, 120000).solution;
  if (!sol) return null;

  let optMin = Infinity;
  let optWorst = null;
  let state = ctx.initialState;

  for (let i = 0; i < sol.length; i++) {
    const mv = sol[i];
    const ev = evaluateMove(ctx, state, mv.pivotIdx, mv.turnDir);
    if (!ev.ok) break;
    const m = measureMoveMinClearance(ctx, state, ev, geom, 24);
    if (m.minDist < optMin) {
      optMin = m.minDist;
      optWorst = m.detail ? { step: i + 1, pivotIdx: mv.pivotIdx, turnDir: mv.turnDir, ...m.detail } : null;
    }
    state = ev.nextState;
  }

  // Also check every legal opening move from start state (catches opening illusions like 3-4 CW!)
  let openMin = Infinity;
  let openWorst = null;
  for (const act of getAllPlayerActions(ctx, ctx.initialState)) {
    const ev = evaluateMove(ctx, ctx.initialState, act.pivotIdx, act.turnDir);
    if (!ev.ok) continue;
    const m = measureMoveMinClearance(ctx, ctx.initialState, ev, geom, 24);
    if (m.minDist < openMin) {
      openMin = m.minDist;
      openWorst = m.detail ? { step: 0, pivotIdx: act.pivotIdx, turnDir: act.turnDir, ...m.detail } : null;
    }
  }

  const worstOverall = Math.min(optMin, openMin);
  return {
    optimalMinClearance: optMin,
    optimalWorst: optWorst,
    openingMinClearance: openMin,
    openingWorst: openWorst,
    minClearance: worstOverall,
    hasOverlap: worstOverall < 0,
    isTightGraze: worstOverall >= 0 && worstOverall < 0.03,
  };
}

// ---------------------------------------------------------------------------
// 4. Mechanic Extraction, Novelty & Campaign-Level Pacing Audit
// ---------------------------------------------------------------------------

const ADVANCED_MECHANICS = [
  'jewel',
  'multi_target',
  'ratchet',
  'slate',
  'crown',
  'twin_crown',
  'link_parallel',
  'link_cross',
  'straddle_jam',
];

export function extractLevelMechanics(levelDef) {
  const mechs = new Set(['arbor']);
  if ((levelDef.walls || []).length > 0) mechs.add('wall');
  if (levelDef.pieces.some((p) => p.jewelIndex != null)) mechs.add('jewel');
  if (levelDef.pieces.filter((p) => p.target).length >= 2) mechs.add('multi_target');
  if (levelDef.pieces.some((p) => p.color === 'slate' || !p.target)) mechs.add('slate');
  if (levelDef.pivots.some((p) => p.dir && p.dir !== 'both')) mechs.add('ratchet');

  const crownCount = levelDef.pivots.filter((p) => p.kind === 'vertex').length;
  if (crownCount >= 1) mechs.add('crown');
  if (crownCount >= 2) mechs.add('twin_crown');

  const groups = new Map();
  for (const p of levelDef.pivots) {
    if (p.linkGroup != null) {
      if (!groups.has(p.linkGroup)) groups.set(p.linkGroup, []);
      groups.get(p.linkGroup).push(p);
    }
  }
  for (const pins of groups.values()) {
    if (pins.length >= 2) {
      if (pins[0].linkSign !== pins[1].linkSign) mechs.add('link_cross');
      else mechs.add('link_parallel');
    }
  }

  const ctx = createLevelContext(levelDef);
  for (let i = 0; i < ctx.pivots.length; i++) {
    if (ctx.pivots[i].linkGroup !== null) {
      const r1 = evaluateMove(ctx, ctx.initialState, i, 1);
      const r2 = evaluateMove(ctx, ctx.initialState, i, -1);
      if (r1.reason === 'jammed' || r2.reason === 'jammed') mechs.add('straddle_jam');
    }
  }
  return mechs;
}

function pearsonR(xs, ys) {
  const n = xs.length;
  if (n < 2) return 0;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < n; i++) {
    mx += xs[i];
    my += ys[i];
  }
  mx /= n;
  my /= n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  return dx > 0 && dy > 0 ? num / Math.sqrt(dx * dy) : 0;
}

/**
 * Full ablation / anti-cheese / difficulty / clearance audit of a single level definition.
 */
export function auditLevel(levelDef, maxStates = 150000, geom = DEFAULT_VISUAL_GEOM) {
  const ctx = createLevelContext(levelDef);
  const res = solveBFS(ctx, ctx.initialState, maxStates);

  const report = {
    id: levelDef.id,
    name: levelDef.name,
    chapter: levelDef.chapter,
    indexInChapter: levelDef.indexInChapter,
    solvable: res.solvable,
    exhausted: res.exhausted,
    optimalMoves: res.optimalMoves,
    parDeclared: levelDef.par ?? null,
    visitedCount: res.visitedCount,
    optimalSolutions: res.solvable ? countOptimalSolutions(ctx, res.optimalMoves, 1000) : 0,
    solution: res.solution,
    difficulty: null,
    clearance: null,
    mechanics: [...extractLevelMechanics(levelDef)],
    warnings: [],
    insights: [],
  };

  if (!res.solvable) {
    report.warnings.push(res.exhausted ? 'SEARCH EXHAUSTED' : 'UNSOLVABLE!');
    return report;
  }

  if (levelDef.par != null && levelDef.par !== res.optimalMoves) {
    report.warnings.push(`Declared par=${levelDef.par} != optimal=${res.optimalMoves}`);
  }

  report.difficulty = analyzeDifficulty(levelDef, Math.min(maxStates, 80000));
  report.clearance = auditVisualClearance(levelDef, geom, res.solution);

  if (report.difficulty?.truncated) {
    report.warnings.push(
      `State graph TRUNCATED at ${report.difficulty.stateCount} states — partial metrics: ${report.difficulty.partialMetrics.join(', ')}`
    );
  } else if (report.difficulty && !report.difficulty.hitTimeExact) {
    report.warnings.push(
      `Hitting-time entropy log2Hit not exact (|V|=${report.difficulty.stateCount} or non-converged)`
    );
  }

  if (report.clearance?.hasOverlap) {
    const w =
      report.clearance.optimalMinClearance <= report.clearance.openingMinClearance
        ? report.clearance.optimalWorst
        : report.clearance.openingWorst;
    report.warnings.push(
      `Visual polygon OVERLAP (${report.clearance.minClearance.toFixed(4)} cells at step ${w?.step}, t=${w?.t?.toFixed(2)}, ${w?.kind})`
    );
  } else if (report.clearance?.isTightGraze) {
    report.insights.push(
      `Tight visual graze: min clearance = +${report.clearance.minClearance.toFixed(4)} cells`
    );
  }

  // Principled weak-coupling check:
  // Multi-target level with zero detour overhead, zero joint multi-piece moves,
  // and >= 35% of independent multinomial interleavings still valid optimal solutions.
  const targetCount = levelDef.pieces.filter((p) => p.target).length;
  const coup = report.difficulty?.coupling;
  if (
    coup &&
    targetCount >= 2 &&
    coup.soloParDelta <= 0 &&
    coup.multiMoveRate === 0 &&
    coup.interleavingRatio !== null &&
    coup.interleavingRatio >= 0.35
  ) {
    report.warnings.push(
      `Weak multi-piece coupling (soloDelta=${coup.soloParDelta}, 0% joint moves, ${(coup.interleavingRatio * 100).toFixed(0)}% of independent interleavings remain optimal)`
    );
  }

  // Ablation 0: Slate piece necessity
  if (levelDef.pieces.some((p) => !p.target)) {
    const noSlate = { ...levelDef, pieces: levelDef.pieces.filter((p) => p.target) };
    const rNoSlate = solveBFS(createLevelContext(noSlate), undefined, Math.min(maxStates, 60000));
    if (rNoSlate.solvable && rNoSlate.optimalMoves === res.optimalMoves) {
      report.warnings.push(
        `Slate counterweight does not increase optimal length (${res.optimalMoves} with or without slate)`
      );
    } else if (rNoSlate.solvable) {
      report.insights.push(
        `Slate counterweight adds +${res.optimalMoves - rNoSlate.optimalMoves} turns`
      );
    }
  }

  // Ablation 1: Delete each pivot
  for (let i = 0; i < levelDef.pivots.length; i++) {
    const p = levelDef.pivots[i];
    const withoutPivot = {
      ...levelDef,
      pivots: levelDef.pivots.filter((_, idx) => idx !== i),
    };
    const r2 = solveBFS(createLevelContext(withoutPivot), undefined, Math.min(maxStates, 60000));
    if (r2.solvable && r2.optimalMoves <= res.optimalMoves) {
      if (p.linkGroup != null) {
        report.insights.push(
          `Removing linked pin #${i} allows solve in ${r2.optimalMoves} (coupled constraint!)`
        );
      } else {
        report.warnings.push(
          `Pivot #${i} (${p.kind}@${p.r},${p.c}) may be redundant (without it: ${r2.optimalMoves} moves)`
        );
      }
    }
  }

  // Ablation 2: Relax ratchets to 'both'
  for (let i = 0; i < levelDef.pivots.length; i++) {
    const p = levelDef.pivots[i];
    if (p.dir && p.dir !== 'both') {
      const relaxed = {
        ...levelDef,
        pivots: levelDef.pivots.map((q, idx) => (idx === i ? { ...q, dir: 'both' } : q)),
      };
      const r2 = solveBFS(createLevelContext(relaxed), undefined, Math.min(maxStates, 60000));
      if (r2.solvable && r2.optimalMoves < res.optimalMoves) {
        report.insights.push(`Ratchet #${i} (${p.dir}) adds +${res.optimalMoves - r2.optimalMoves} depth!`);
      } else if (r2.solvable && r2.optimalMoves === res.optimalMoves) {
        report.warnings.push(`Ratchet #${i} (${p.dir}) does not change optimal length (${res.optimalMoves})`);
      }
    }
  }

  // Ablation 3: Unlink each linkGroup
  const linkGroups = [...new Set(levelDef.pivots.map((p) => p.linkGroup).filter((g) => g != null))];
  for (const g of linkGroups) {
    const unlinked = {
      ...levelDef,
      pivots: levelDef.pivots.map((p) => (p.linkGroup === g ? { ...p, linkGroup: null } : p)),
    };
    const r2 = solveBFS(createLevelContext(unlinked), undefined, Math.min(maxStates, 60000));
    if (!r2.solvable) {
      report.insights.push(`LinkGroup ${g} enables IMPOSSIBLE-WITHOUT-LINK simultaneous scissor!!`);
    } else if (r2.optimalMoves < res.optimalMoves) {
      report.insights.push(`LinkGroup ${g} forces +${res.optimalMoves - r2.optimalMoves} decoupling moves!`);
    } else if (r2.optimalMoves > res.optimalMoves) {
      report.insights.push(`LinkGroup ${g} saves ${r2.optimalMoves - res.optimalMoves} moves via synchronized sweep!`);
    } else {
      report.warnings.push(`LinkGroup ${g} has same optimal moves when unlinked (${res.optimalMoves})`);
    }
  }

  // Ablation 4: Check walls necessity
  let loadBearingWalls = 0;
  for (let i = 0; i < (levelDef.walls || []).length; i++) {
    const withoutWall = {
      ...levelDef,
      walls: levelDef.walls.filter((_, idx) => idx !== i),
    };
    const r2 = solveBFS(createLevelContext(withoutWall), undefined, Math.min(maxStates, 40000));
    if (r2.solvable && r2.optimalMoves < res.optimalMoves) {
      loadBearingWalls++;
    }
  }
  if ((levelDef.walls || []).length > 0) {
    report.insights.push(`Walls: ${loadBearingWalls}/${levelDef.walls.length} strictly block shorter shortcuts`);
    if (loadBearingWalls < levelDef.walls.length) {
      report.warnings.push(
        `${levelDef.walls.length - loadBearingWalls} wall(s) do not strictly shorten optimal par when removed`
      );
    }
  }

  // Ablation 5: Check if any vertex crown is strictly necessary
  const hasVertex = levelDef.pivots.some((p) => p.kind === 'vertex');
  if (hasVertex) {
    const noVertex = {
      ...levelDef,
      pivots: levelDef.pivots.filter((p) => p.kind !== 'vertex'),
    };
    const r2 = solveBFS(createLevelContext(noVertex), undefined, Math.min(maxStates, 40000));
    if (!r2.solvable) {
      report.insights.push(`Vertex Crown is STRICTLY REQUIRED (unsolvable without it!)`);
    } else if (r2.optimalMoves > res.optimalMoves) {
      report.insights.push(`Vertex Crown unlocks shorter path (${res.optimalMoves} vs ${r2.optimalMoves})`);
    }
  }

  return report;
}

/**
 * Campaign-level audit across all 30 levels:
 *  - Per-level solvability, difficulty, ablation, and visual-clearance reports
 *  - Mechanic novelty & pairwise-combination progression checks
 *  - Intra-chapter and cross-chapter pacing-cliff / dip detection
 *  - Metric collinearity (Pearson r) matrix
 */
export function auditCampaign(levels, { maxStates = 150000, geom = DEFAULT_VISUAL_GEOM } = {}) {
  const reports = levels.map((lvl) => auditLevel(lvl, maxStates, geom));
  const pacingWarnings = [];
  const noveltyWarnings = [];
  const noveltyTimeline = [];

  // 1. Mechanic novelty & pairwise-combination progression
  const seenMechs = new Set();
  const seenPairs = new Set();
  let firstSlateIdx = -1;
  let firstCrownIdx = -1;
  let firstSlateCrownIdx = -1;

  for (let i = 0; i < levels.length; i++) {
    const lvl = levels[i];
    const mechs = new Set(reports[i].mechanics);
    const newMechs = [...mechs].filter((m) => !seenMechs.has(m));
    const adv = [...mechs].filter((m) => ADVANCED_MECHANICS.includes(m)).sort();
    const newPairs = [];
    for (let a = 0; a < adv.length; a++) {
      for (let b = a + 1; b < adv.length; b++) {
        // Skip trivial subset pair crown+twin_crown
        if (adv[a] === 'crown' && adv[b] === 'twin_crown') continue;
        const pair = `${adv[a]}+${adv[b]}`;
        if (!seenPairs.has(pair)) newPairs.push(pair);
      }
    }

    if (newMechs.includes('slate')) {
      firstSlateIdx = i;
      const otherNew = newMechs.filter((m) => m !== 'slate');
      const extraAdv = [...mechs].filter((m) => ['ratchet', 'crown', 'link_parallel', 'link_cross'].includes(m));
      if (otherNew.length > 0 || extraAdv.length > 0) {
        noveltyWarnings.push(
          `${lvl.id} (${lvl.name}): First slate level combines slate with [${[...otherNew, ...extraAdv].join(', ')}] instead of isolating slate`
        );
      }
    }
    if (newMechs.includes('crown')) firstCrownIdx = i;
    if (mechs.has('slate') && mechs.has('crown') && firstSlateCrownIdx === -1) {
      firstSlateCrownIdx = i;
      if (firstSlateIdx === -1 || firstSlateIdx === i || firstCrownIdx === -1 || firstCrownIdx === i) {
        noveltyWarnings.push(
          `${lvl.id} (${lvl.name}): Combines slate + crown before both were taught separately`
        );
      }
      if (lvl.indexInChapter === 6) {
        noveltyWarnings.push(
          `${lvl.id} (${lvl.name}): First slate + crown combination appears in a chapter finale without an earlier teaching plate`
        );
      }
      if (mechs.has('twin_crown')) {
        noveltyWarnings.push(
          `${lvl.id} (${lvl.name}): First slate + crown level jumps straight to twin crowns without a single-crown teaching level`
        );
      }
    }

    // Chapter finale check: flag new mechanics or new core pairwise combinations introduced first in a finale
    if (lvl.indexInChapter === 6 && (newMechs.length > 0 || newPairs.length > 0)) {
      noveltyWarnings.push(
        `${lvl.id} (${lvl.name}): Chapter finale introduces untaught novelty — new:[${newMechs.join(', ')}] pairs:[${newPairs.join(', ')}]`
      );
    }

    for (const m of newMechs) seenMechs.add(m);
    for (const p of newPairs) seenPairs.add(p);

    noveltyTimeline.push({
      id: lvl.id,
      name: lvl.name,
      newMechs,
      newPairs,
      noveltyCount: newMechs.length + newPairs.length,
    });
  }

  // 2. Campaign pacing-cliff & dip analysis
  const chapterStats = [];
  const chapters = [...new Set(levels.map((l) => l.chapter))].sort((a, b) => a - b);

  for (const ch of chapters) {
    const idxs = [];
    for (let i = 0; i < levels.length; i++) if (levels[i].chapter === ch) idxs.push(i);
    const scores = idxs.map((i) => reports[i].difficulty?.hIndex ?? 0);
    const sorted = [...scores].sort((a, b) => a - b);
    const median =
      sorted.length % 2 === 1
        ? sorted[(sorted.length - 1) / 2]
        : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
    chapterStats.push({
      chapter: ch,
      min: Math.min(...scores),
      median,
      max: Math.max(...scores),
      finale: scores[scores.length - 1],
      scores,
    });

    // Consecutive intra-chapter deltas
    for (let k = 0; k < idxs.length - 1; k++) {
      const i1 = idxs[k];
      const i2 = idxs[k + 1];
      const s1 = reports[i1].difficulty?.hIndex ?? 0;
      const s2 = reports[i2].difficulty?.hIndex ?? 0;
      const delta = s2 - s1;
      const cliffLimit = ch === 5 && k === idxs.length - 2 ? 26 : 18;
      if (delta > cliffLimit) {
        const nov = noveltyTimeline[i2].noveltyCount;
        pacingWarnings.push(
          `CLIFF ${levels[i1].id} -> ${levels[i2].id}: H-Index jumps +${delta.toFixed(1)} (${s1.toFixed(1)} -> ${s2.toFixed(1)})${nov > 0 ? ` with ${nov} novelty item(s)` : ''}`
        );
      }
      if (delta < -6.0) {
        pacingWarnings.push(
          `DIP   ${levels[i1].id} -> ${levels[i2].id}: H-Index drops ${delta.toFixed(1)} (${s1.toFixed(1)} -> ${s2.toFixed(1)}) inside Chapter ${ch}`
        );
      }
    }
  }

  // Cross-chapter comparison: earlier chapter finale should not exceed next chapter's finale
  for (let c = 0; c < chapterStats.length - 1; c++) {
    const cur = chapterStats[c];
    const next = chapterStats[c + 1];
    if (cur.finale > next.finale + 2.0) {
      pacingWarnings.push(
        `CROSS-CHAPTER: Chapter ${cur.chapter} finale (${cur.finale.toFixed(1)}) is harder than Chapter ${next.chapter} finale (${next.finale.toFixed(1)})`
      );
    }
    if (cur.finale > next.median + 16.0) {
      pacingWarnings.push(
        `CROSS-CHAPTER: Chapter ${cur.chapter} finale (${cur.finale.toFixed(1)}) towers over Chapter ${next.chapter} median (${next.median.toFixed(1)})`
      );
    }
  }

  // 3. Collinearity report (Pearson r matrix across solvable levels with exact log2Hit)
  const valid = reports.filter((r) => r.solvable && r.difficulty && r.difficulty.log2Hit != null);
  const metricVectors = {
    par: valid.map((r) => r.difficulty.par),
    H_nb: valid.map((r) => r.difficulty.nbSurprisal),
    H_act: valid.map((r) => r.difficulty.actionSurprisal),
    Decep: valid.map((r) => r.difficulty.deceptionBits),
    BlindE: valid.map((r) => r.difficulty.blindExp),
    Hit: valid.map((r) => r.difficulty.log2Hit),
    Coup: valid.map((r) => r.difficulty.coupling.couplingScore),
  };
  const metricKeys = Object.keys(metricVectors);
  const correlations = {};
  for (const k1 of metricKeys) {
    correlations[k1] = {};
    for (const k2 of metricKeys) {
      correlations[k1][k2] = pearsonR(metricVectors[k1], metricVectors[k2]);
    }
  }

  // 4. Visual-clearance worst grazes across campaign
  const clearanceRanking = reports
    .filter((r) => r.clearance && Number.isFinite(r.clearance.minClearance))
    .map((r) => ({
      id: r.id,
      name: r.name,
      minClearance: r.clearance.minClearance,
      optimalMinClearance: r.clearance.optimalMinClearance,
      openingMinClearance: r.clearance.openingMinClearance,
      hasOverlap: r.clearance.hasOverlap,
      worst:
        r.clearance.optimalMinClearance <= r.clearance.openingMinClearance
          ? r.clearance.optimalWorst
          : r.clearance.openingWorst,
    }))
    .sort((a, b) => a.minClearance - b.minClearance);

  return {
    reports,
    noveltyTimeline,
    noveltyWarnings,
    chapterStats,
    pacingWarnings,
    correlations,
    clearanceRanking,
    allSolvable: reports.every((r) => r.solvable),
  };
}

// ---------------------------------------------------------------------------
// CLI Runner (`node tools/audit.js [--legacy-geom] [--json path.json]`)
// ---------------------------------------------------------------------------

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const useLegacyGeom = args.includes('--legacy-geom');
  const jsonIdx = args.indexOf('--json');
  const jsonOut = jsonIdx >= 0 ? args[jsonIdx + 1] : null;
  const geom = useLegacyGeom ? LEGACY_VISUAL_GEOM : DEFAULT_VISUAL_GEOM;

  const { LEVELS } = await import('../src/levels.js');
  const campaign = auditCampaign(LEVELS, { geom });

  console.log(
    `\n=== VERNIER CAMPAIGN AUDIT (${LEVELS.length} Plates · ${useLegacyGeom ? 'LEGACY' : 'CURRENT'} Visual Geometry) ===`
  );
  console.log(
    'Note: H-Index is an UNCALIBRATED 4-pillar equal-weight heuristic (25% H_act + 25% Decep + 25% BlindExp + 25% Coup).\n'
  );
  console.log(
    'Stat | Plate | Name               | par | ways |   |V| | H_nb  | H_act | Decep | Blnd(m/e/M) | Hit(b) | Coup | Clear  | H-Idx'
  );
  console.log('-'.repeat(124));

  for (let i = 0; i < campaign.reports.length; i++) {
    const rep = campaign.reports[i];
    const d = rep.difficulty;
    const c = rep.clearance;
    const status = rep.solvable ? 'OK  ' : 'FAIL';
    const truncMark = d?.truncated ? '*' : ' ';
    const hitStr =
      d?.log2Hit != null ? `${d.log2Hit.toFixed(2)}${d.hitTimeExact ? '' : '*'}` : 'part*';
    const blindStr = d
      ? `${d.blindMin}/${d.blindExp.toFixed(1)}/${d.blindMax}`
      : '-';
    const clearStr =
      c && Number.isFinite(c.minClearance)
        ? `${c.minClearance >= 0 ? '+' : ''}${c.minClearance.toFixed(3)}`
        : '   inf';
    const waysStr = d
      ? d.exactOptimalWays >= 1000
        ? `${Math.round(d.exactOptimalWays / 100) / 10}k`
        : String(Math.round(d.exactOptimalWays))
      : String(rep.optimalSolutions);

    console.log(
      `[${status}]| ${rep.id.padEnd(5)} | ${rep.name.padEnd(18)} | ${String(rep.optimalMoves).padStart(3)} | ${waysStr.padStart(4)} | ${String(d ? d.stateCount : rep.visitedCount).padStart(5)}${truncMark}| ${(d ? d.nbSurprisal.toFixed(2) : 'n/a').padStart(5)} | ${(d ? d.actionSurprisal.toFixed(2) : 'n/a').padStart(5)} | ${(d ? d.deceptionBits.toFixed(2) : 'n/a').padStart(5)} | ${blindStr.padStart(11)} | ${hitStr.padStart(6)} | ${(d ? d.coupling.couplingScore.toFixed(1) : 'n/a').padStart(4)} | ${clearStr.padStart(6)} | ${(d ? d.hIndex.toFixed(1) : 'n/a').padStart(5)}`
    );
    for (const warn of rep.warnings) console.log(`       ! WARN: ${warn}`);
  }

  console.log('\n--- CHAPTER PACING SUMMARY ---');
  for (const cs of campaign.chapterStats) {
    console.log(
      `  Chapter ${cs.chapter}: min=${cs.min.toFixed(1)}  med=${cs.median.toFixed(1)}  finale=${cs.finale.toFixed(1)}  curve=[${cs.scores.map((x) => x.toFixed(1)).join(' -> ')}]`
    );
  }
  if (campaign.pacingWarnings.length === 0) {
    console.log('  Pacing checks: PASS (no cliffs, dips, or cross-chapter inversions)');
  } else {
    for (const pw of campaign.pacingWarnings) console.log(`  ! PACING: ${pw}`);
  }

  console.log('\n--- MECHANIC NOVELTY & COMBINATION AUDIT ---');
  for (const nt of campaign.noveltyTimeline) {
    if (nt.noveltyCount > 0) {
      const parts = [];
      if (nt.newMechs.length) parts.push(`NEW:[${nt.newMechs.join(', ')}]`);
      if (nt.newPairs.length) parts.push(`PAIRS:[${nt.newPairs.join(', ')}]`);
      console.log(`  ${nt.id} ${nt.name.padEnd(18)} -> ${parts.join('  ')}`);
    }
  }
  if (campaign.noveltyWarnings.length === 0) {
    console.log('  Novelty checks: PASS (isolated slate, taught combinations, zero finale novelty)');
  } else {
    for (const nw of campaign.noveltyWarnings) console.log(`  ! NOVELTY: ${nw}`);
  }

  console.log('\n--- VISUAL-CLEARANCE AUDIT (Tightest 10 Sweeps across Optimal + Opening Moves) ---');
  for (const cr of campaign.clearanceRanking.slice(0, 10)) {
    const tag = cr.hasOverlap ? 'OVERLAP!' : cr.minClearance < 0.03 ? 'GRAZE   ' : 'CLEAR   ';
    const w = cr.worst;
    const where = w
      ? `step ${w.step === 0 ? 'open' : w.step} t=${w.t.toFixed(2)} ${w.kind} p${w.piece} vs ${JSON.stringify(w.target)}`
      : '';
    console.log(
      `  [${tag}] ${cr.id} ${cr.name.padEnd(18)} min=${(cr.minClearance >= 0 ? '+' : '') + cr.minClearance.toFixed(4)}  (${where})`
    );
  }

  console.log('\n--- METRIC COLLINEARITY MATRIX (Pearson r across 30 plates) ---');
  const keys = Object.keys(campaign.correlations);
  console.log('        ' + keys.map((k) => k.padStart(7)).join(''));
  for (const k1 of keys) {
    console.log(
      k1.padEnd(8) + keys.map((k2) => campaign.correlations[k1][k2].toFixed(2).padStart(7)).join('')
    );
  }

  if (jsonOut) {
    fs.writeFileSync(jsonOut, JSON.stringify(campaign, null, 2), 'utf8');
    console.log(`\nWrote audit JSON snapshot to ${jsonOut}`);
  }

  console.log('\n' + (campaign.allSolvable ? 'ALL LEVELS VERIFIED SOLVABLE!' : 'SOME LEVELS FAILED AUDIT!') + '\n');
  process.exit(campaign.allSolvable ? 0 : 1);
}
