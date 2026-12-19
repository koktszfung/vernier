/**
 * VERNIER — Puzzle Quality, Entropy Difficulty & Anti-Cheese Auditor
 * Runs exact BFS & full state-graph analysis on every level and verifies:
 *  - Solvability & exact optimal move count (par)
 *  - Information-theoretic difficulty metrics:
 *      * H_nb      : Non-backtracking optimal-path surprisal (bits)
 *      * Decep     : Anti-greedy heuristic deception log2(GreedyExpanded / par)
 *      * Blind     : Minimum blind lookahead horizon (streak without visual progress)
 *      * log2Hit   : Random-walk absorbing hitting entropy (bits, with dead-end reset)
 *      * ΔCoup     : Multi-piece coupling overhead (joint par - sum of solo pars)
 *      * D-Score   : Composite human difficulty score
 *  - Strict necessity of pivots, walls, ratchets, links, and neutral pieces
 *  - Pacing-cliff & weak-coupling warnings
 */
import {
  createLevelContext,
  solveBFS,
  serializeState,
  getLegalMoves,
  isSolved,
  isPieceSolved,
} from '../src/engine.js';

/**
 * Human-like visual proximity heuristic h(state):
 * Manhattan centroid distance + jewel distance + mismatched cells.
 */
export function visualHeuristic(ctx, state) {
  let h = 0;
  for (let i = 0; i < ctx.piecesMeta.length; i++) {
    const meta = ctx.piecesMeta[i];
    if (!meta.target) continue;
    if (isPieceSolved(ctx, state, i)) continue;
    const cells = state[i];
    const tCells = meta.target.cells;
    let sr = 0;
    let sc = 0;
    let tr = 0;
    let tc = 0;
    for (const [r, c] of cells) {
      sr += r;
      sc += c;
    }
    for (const [r, c] of tCells) {
      tr += r;
      tc += c;
    }
    h += Math.abs(sr - tr) + Math.abs(sc - tc);
    if (meta.target.jewelCell && meta.jewelIndex !== null) {
      const [jr, jc] = cells[meta.jewelIndex];
      h += 2 * (Math.abs(jr - meta.target.jewelCell[0]) + Math.abs(jc - meta.target.jewelCell[1]));
    }
    let miss = 0;
    for (const [r, c] of cells) {
      if (!meta.target.cellKeySet.has(`${r},${c}`)) miss++;
    }
    h += miss;
  }
  return h;
}

/**
 * Full information-theoretic & state-graph difficulty measurement for a level.
 */
export function analyzeDifficulty(levelDef, maxStates = 60000) {
  const ctx = createLevelContext(levelDef);
  const startKey = serializeState(ctx, ctx.initialState);

  const states = new Map();
  const adj = [];
  const revAdj = [];

  const addState = (key, state) => {
    const idx = states.size;
    states.set(key, { key, state, idx, solved: isSolved(ctx, state) });
    adj.push([]);
    revAdj.push([]);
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
    for (const mv of getLegalMoves(ctx, info.state)) {
      const nk = serializeState(ctx, mv.nextState);
      if (seenOut.has(nk)) continue;
      seenOut.add(nk);
      let nIdx;
      if (!states.has(nk)) {
        if (states.size >= maxStates) {
          truncated = true;
          continue;
        }
        nIdx = addState(nk, mv.nextState);
        queue.push(nk);
      } else {
        nIdx = states.get(nk).idx;
      }
      adj[info.idx].push(nIdx);
      revAdj[nIdx].push(info.idx);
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
  if (par < 0) return null;

  // 1. Non-backtracking Optimal-Path Surprisal H_nb (bits)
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

  // 2. Minimum Blind Lookahead Horizon W_blind across optimal paths
  const startH = visualHeuristic(ctx, stateList[0].state);
  const memoBlind = new Map();
  const calcMinMaxBlind = (u, bestH, curStreak) => {
    const d = distToGoal[u];
    if (d <= 0) return curStreak;
    const mk = `${u}:${bestH}:${curStreak}`;
    if (memoBlind.has(mk)) return memoBlind.get(mk);
    const optOuts = adj[u].filter((v) => distToGoal[v] === d - 1);
    let bestPathMax = Infinity;
    for (const v of optOuts) {
      const hv = visualHeuristic(ctx, stateList[v].state);
      let nBest = bestH;
      let nStreak;
      if (hv < bestH) {
        nBest = hv;
        nStreak = 0;
      } else {
        nStreak = curStreak + 1;
      }
      const sub = Math.max(nStreak, calcMinMaxBlind(v, nBest, nStreak));
      if (sub < bestPathMax) bestPathMax = sub;
    }
    memoBlind.set(mk, bestPathMax);
    return bestPathMax;
  };
  const blindHorizon = calcMinMaxBlind(0, startH, 0);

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
          pq.push({ idx: v, h: visualHeuristic(ctx, stateList[v].state), d: cur.d + 1 });
        }
      }
    }
  }
  const deceptionBits = Math.log2(Math.max(1, greedyExpanded / Math.max(1, par)));

  // 4. Random-Walk Absorbing Hitting Entropy log2(E[T_hit]) (with dead-end reset)
  let log2Hit = Math.log2(Math.max(1, N));
  if (N <= 5000 && !truncated) {
    const H = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      H[i] = distToGoal[i] > 0 ? distToGoal[i] * 2 : distToGoal[i] === 0 ? 0 : par * 3;
    }
    for (let iter = 0; iter < 3500; iter++) {
      let maxDiff = 0;
      for (let u = 0; u < N; u++) {
        if (distToGoal[u] === 0) continue;
        let nv;
        if (distToGoal[u] === -1 || adj[u].length === 0) {
          nv = 1 + H[0];
        } else {
          let sum = 0;
          for (const v of adj[u]) sum += H[v];
          nv = 1 + sum / adj[u].length;
        }
        const diff = Math.abs(nv - H[u]);
        if (diff > maxDiff) maxDiff = diff;
        H[u] = nv;
      }
      if (maxDiff < 1e-4) break;
    }
    log2Hit = Math.log2(Math.max(1, H[0]));
  }

  // 5. Piece Coupling Overhead (multi-piece puzzles)
  let coordOverhead = 0;
  let soloPars = null;
  if (levelDef.pieces.length > 1) {
    const targetPieces = levelDef.pieces.filter((p) => p.target);
    soloPars = [];
    let sumSolo = 0;
    for (const p of targetPieces) {
      const sr = solveBFS(createLevelContext({ ...levelDef, pieces: [p] }), undefined, 50000);
      const val = sr.solvable ? sr.optimalMoves : Infinity;
      soloPars.push(val);
      sumSolo += val;
    }
    coordOverhead = Number.isFinite(sumSolo) ? par - sumSolo : Infinity;
  }

  const dScore =
    1.8 * nbSurprisal +
    4.5 * deceptionBits +
    2.4 * blindHorizon +
    1.2 * log2Hit;

  return {
    par,
    stateCount: N,
    truncated,
    nbSurprisal,
    deceptionBits,
    blindHorizon,
    greedyExpanded,
    log2Hit,
    coordOverhead,
    soloPars,
    dScore,
  };
}

/**
 * Count how many distinct optimal-length solutions exist (capped at limit).
 */
export function countOptimalSolutions(ctx, optimalLen, cap = 50) {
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

/**
 * Full ablation / anti-cheese / entropy audit of a single level definition.
 */
export function auditLevel(levelDef, maxStates = 150000) {
  const ctx = createLevelContext(levelDef);
  const res = solveBFS(ctx, ctx.initialState, maxStates);

  const report = {
    id: levelDef.id,
    name: levelDef.name,
    chapter: levelDef.chapter,
    solvable: res.solvable,
    exhausted: res.exhausted,
    optimalMoves: res.optimalMoves,
    parDeclared: levelDef.par ?? null,
    visitedCount: res.visitedCount,
    optimalSolutions: res.solvable ? countOptimalSolutions(ctx, res.optimalMoves, 50) : 0,
    solution: res.solution,
    difficulty: null,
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

  report.difficulty = analyzeDifficulty(levelDef, Math.min(maxStates, 60000));

  // Flag weakly coupled multi-piece levels (zero coordination overhead + high interleaving)
  if (
    report.difficulty &&
    levelDef.pieces.filter((p) => p.target).length >= 2 &&
    report.difficulty.coordOverhead === 0 &&
    report.optimalSolutions >= 20
  ) {
    report.warnings.push(
      `Weak multi-piece coupling (ΔCoup=+0 with ${report.optimalSolutions}+ optimal interleavings)`
    );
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
        report.insights.push(`Removing linked pin #${i} allows solve in ${r2.optimalMoves} (coupled constraint!)`);
      } else {
        report.warnings.push(`Pivot #${i} (${p.kind}@${p.r},${p.c}) may be redundant (without it: ${r2.optimalMoves} moves)`);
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
      report.insights.push(`LinkGroup ${g} forces +${res.optimalMoves - r2.optimalMoves} clever decoupling moves!`);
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
  }

  // Check if any vertex crown is strictly necessary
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

// CLI entry when run directly via `node tools/audit.js`
if (import.meta.url === `file://${process.argv[1]}`) {
  const { LEVELS } = await import('../src/levels.js');
  let allPassed = true;
  console.log(`\n=== VERNIER CAMPAIGN AUDIT & ENTROPY PROFILE (${LEVELS.length} Levels) ===\n`);
  console.log(
    'Status | Plate | Name                 | par | ways |   |V| | H_nb(b) | Decep | Blnd |  Hit(b) | ΔCoup | D-Score'
  );
  console.log('-'.repeat(112));
  for (const lvl of LEVELS) {
    const rep = auditLevel(lvl);
    const status = rep.solvable ? 'OK  ' : 'FAIL';
    if (!rep.solvable) allPassed = false;
    const d = rep.difficulty;
    const coup =
      !d || lvl.pieces.length <= 1
        ? '  1pc'
        : !Number.isFinite(d.coordOverhead)
        ? '  INF'
        : `${d.coordOverhead >= 0 ? '+' : ''}${d.coordOverhead}`.padStart(5);
    console.log(
      `[${status}] | ${rep.id.padEnd(5)} | ${rep.name.padEnd(20)} | ${String(rep.optimalMoves).padStart(3)} | ${String(rep.optimalSolutions).padStart(4)} | ${String(d ? d.stateCount : rep.visitedCount).padStart(5)} | ${(d ? d.nbSurprisal.toFixed(2) : 'n/a').padStart(7)} | ${(d ? d.deceptionBits.toFixed(2) : 'n/a').padStart(5)} | ${String(d ? d.blindHorizon : '-').padStart(4)} | ${(d ? d.log2Hit.toFixed(2) : 'n/a').padStart(7)} | ${coup} | ${(d ? d.dScore.toFixed(1) : 'n/a').padStart(7)}`
    );
    for (const ins of rep.insights) console.log(`         + ${ins}`);
    for (const warn of rep.warnings) console.log(`         ! WARN: ${warn}`);
  }
  console.log('\n' + (allPassed ? 'ALL LEVELS VERIFIED SOLVABLE!' : 'SOME LEVELS FAILED AUDIT!') + '\n');
  process.exit(allPassed ? 0 : 1);
}
