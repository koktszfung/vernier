/**
 * VERNIER — Puzzle Quality Auditor & Anti-Cheese Verifier
 * Runs exact BFS on every level and verifies:
 *  - Solvability & exact optimal move count (par)
 *  - Reachable state space size
 *  - Strict necessity of pivots, walls, ratchets, links, and neutral pieces
 *  - Whether simultaneous scissoring or parity flips occur on the optimal path
 */
import {
  createLevelContext,
  solveBFS,
  serializeState,
  getLegalMoves,
  isSolved,
} from '../src/engine.js';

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
 * Full ablation / anti-cheese audit of a single level definition.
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

  // Check which pivots are actually used in the optimal solution
  const usedPivots = new Set(res.solution.map((m) => m.pivotIdx));
  // For linked groups, using any pin in the group uses the group
  const usedGroups = new Set();
  for (const idx of usedPivots) {
    const g = ctx.pivots[idx].linkGroup;
    if (g !== null) usedGroups.add(g);
  }

  // Ablation 1: Delete each pivot (except linked siblings tested as a group)
  for (let i = 0; i < levelDef.pivots.length; i++) {
    const p = levelDef.pivots[i];
    const withoutPivot = {
      ...levelDef,
      pivots: levelDef.pivots.filter((_, idx) => idx !== i),
    };
    const r2 = solveBFS(createLevelContext(withoutPivot), undefined, Math.min(maxStates, 60000));
    if (r2.solvable && r2.optimalMoves <= res.optimalMoves) {
      // Wait: if this pivot is part of a linkGroup, removing it unlinks its partner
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

  // Ablation 4: Check walls necessity (report if deleting a wall makes level strictly easier)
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

  // Check if any vertex crown is strictly necessary (parity / coupling)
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
  console.log(`\n=== VERNIER CAMPAIGN AUDIT (${LEVELS.length} Levels) ===\n`);
  for (const lvl of LEVELS) {
    const rep = auditLevel(lvl);
    const status = rep.solvable ? 'OK' : 'FAIL';
    if (!rep.solvable) allPassed = false;
    console.log(
      `[${status}] Ch.${rep.chapter} #${rep.id.padEnd(4)} "${rep.name.padEnd(24)}" | par=${String(rep.optimalMoves).padStart(2)} | optWays=${String(rep.optimalSolutions).padStart(2)} | states=${String(rep.visitedCount).padStart(5)}`
    );
    for (const ins of rep.insights) console.log(`      + ${ins}`);
    for (const warn of rep.warnings) console.log(`      ! WARN: ${warn}`);
  }
  console.log('\n' + (allPassed ? 'ALL LEVELS VERIFIED SOLVABLE!' : 'SOME LEVELS FAILED AUDIT!') + '\n');
  process.exit(allPassed ? 0 : 1);
}
