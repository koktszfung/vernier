/**
 * VERNIER — Horological Atelier Canvas Renderer & Hit-Testing Engine
 * Pure HTML5 2D Canvas with DPR crispness, smooth mechanical detent animations,
 * draftsman's compass sweep previews, and interactive split wing-handles.
 */
import {
  cellKey,
  rotatePointAt,
  buildOccupancyMap,
  isPieceSolved,
  isPivotEngaged,
  evaluateMove,
} from './engine.js';

export const PIECE_GEOM = {
  enamel: { style: 'rounded', halfW: 0.275, cornerR: 0.272, concaveR: 0.11 },
  slate: { style: 'chamfer', halfW: 0.268, chamfer: 0.155, concaveR: 0.08 },
  recess: { style: 'rounded', halfW: 0.318, cornerR: 0.314, concaveR: 0.12 },
  wallRad: 0.28,
};

export const PALETTES = {
  light: {
    caseOuter: '#3B2F26',
    caseBevel: '#5C4938',
    caseBrass: '#C8A45D',
    plateBg: '#F3EDE2',
    plateChecker: '#EAE2D3',
    plateInnerShadow: 'rgba(59, 47, 38, 0.14)',
    plateTick: 'rgba(92, 73, 56, 0.22)',
    plateLine: 'rgba(92, 73, 56, 0.07)',
    wallBase: '#282320',
    wallTop: '#3E3733',
    wallRim: '#B5924E',
    brassLight: '#E8CC88',
    brassMid: '#C59E52',
    brassDark: '#7D5E26',
    copperLight: '#E59A73',
    copperMid: '#B8643E',
    copperDark: '#6E351B',
    steelLight: '#8FA7BF',
    steelMid: '#4A6682',
    steelDark: '#26384B',
    textDark: '#2A221B',
    textLight: '#F8F4EC',
    previewOk: 'rgba(176, 126, 36, 0.72)',
    previewOkFill: 'rgba(200, 164, 93, 0.19)',
    previewOkSweep: 'rgba(196, 152, 68, 0.065)',
    previewBad: 'rgba(196, 56, 44, 0.88)',
    previewBadFill: 'rgba(196, 56, 44, 0.16)',
    previewBadSweep: 'rgba(196, 56, 44, 0.07)',
    hintGlow: '#D99B26',
    wingBg: '#FAF6EE',
    wingBgHover: '#FFFBF2',
    wingBorder: '#A9843E',
    wingText: '#3A2C1E',
    recessShadow: 'rgba(42, 31, 20, 0.26)',
    recessBevelHi: 'rgba(255, 252, 244, 0.72)',
    jewelWellBg: 'rgba(72, 54, 24, 0.22)',
    pieces: {
      vermilion: { fill: '#C44532', hi: '#DC624E', lo: '#8F2D1F', rim: '#E5C47A', recess: 'rgba(196, 69, 50, 0.14)', recessStroke: 'rgba(168, 62, 42, 0.72)', recessAccent: '#B5422E' },
      cobalt: { fill: '#2B5B84', hi: '#4177A5', lo: '#1C3E5C', rim: '#D7E2EC', recess: 'rgba(43, 91, 132, 0.14)', recessStroke: 'rgba(43, 88, 128, 0.74)', recessAccent: '#2C5C84' },
      verdigris: { fill: '#277060', hi: '#3B8F7C', lo: '#194D42', rim: '#D7C48E', recess: 'rgba(39, 112, 96, 0.14)', recessStroke: 'rgba(36, 102, 88, 0.74)', recessAccent: '#246B5B' },
      slate: { fill: '#4E535C', hi: '#5D636E', lo: '#383C44', rim: '#2A2D34', innerRim: '#787F8C', hatch: 'rgba(255, 255, 255, 0.08)', glyph: 'rgba(220, 226, 236, 0.52)', recess: 'rgba(91, 97, 108, 0.12)', recessStroke: 'rgba(91, 97, 108, 0.4)' },
    },
  },
  dark: {
    caseOuter: '#14171D',
    caseBevel: '#272C36',
    caseBrass: '#C8A45D',
    plateBg: '#1E232C',
    plateChecker: '#252C38',
    plateInnerShadow: 'rgba(0, 0, 0, 0.42)',
    plateTick: 'rgba(214, 195, 155, 0.22)',
    plateLine: 'rgba(214, 195, 155, 0.06)',
    wallBase: '#0E1116',
    wallTop: '#2D3340',
    wallRim: '#B5924E',
    brassLight: '#F0D694',
    brassMid: '#C8A152',
    brassDark: '#75561E',
    copperLight: '#ECA27C',
    copperMid: '#C46D45',
    copperDark: '#6B3319',
    steelLight: '#9AB8D4',
    steelMid: '#56799C',
    steelDark: '#273A4E',
    textDark: '#1A1E26',
    textLight: '#F4EFE4',
    previewOk: 'rgba(232, 194, 112, 0.80)',
    previewOkFill: 'rgba(232, 194, 112, 0.17)',
    previewOkSweep: 'rgba(232, 194, 112, 0.065)',
    previewBad: 'rgba(235, 92, 76, 0.90)',
    previewBadFill: 'rgba(235, 92, 76, 0.17)',
    previewBadSweep: 'rgba(235, 92, 76, 0.075)',
    hintGlow: '#F2BC4B',
    wingBg: '#2A313E',
    wingBgHover: '#374050',
    wingBorder: '#D4B064',
    wingText: '#F5EFE2',
    recessShadow: 'rgba(0, 0, 0, 0.50)',
    recessBevelHi: 'rgba(232, 204, 136, 0.22)',
    jewelWellBg: 'rgba(12, 10, 6, 0.45)',
    pieces: {
      vermilion: { fill: '#C94C38', hi: '#E46A56', lo: '#8E2E1F', rim: '#ECD08A', recess: 'rgba(228, 106, 86, 0.17)', recessStroke: 'rgba(232, 122, 98, 0.78)', recessAccent: '#E46A56' },
      cobalt: { fill: '#356D9C', hi: '#4E8BBD', lo: '#204769', rim: '#DCE8F5', recess: 'rgba(78, 139, 189, 0.17)', recessStroke: 'rgba(104, 162, 212, 0.78)', recessAccent: '#5D9BCE' },
      verdigris: { fill: '#2D826F', hi: '#44A38E', lo: '#1B5749', rim: '#E2D098', recess: 'rgba(68, 163, 142, 0.17)', recessStroke: 'rgba(84, 184, 162, 0.78)', recessAccent: '#48A994' },
      slate: { fill: '#484E59', hi: '#59606D', lo: '#31363F', rim: '#1F232A', innerRim: '#7A8394', hatch: 'rgba(255, 255, 255, 0.07)', glyph: 'rgba(210, 218, 232, 0.48)', recess: 'rgba(140, 150, 168, 0.14)', recessStroke: 'rgba(140, 150, 168, 0.4)' },
    },
  },
};

export class VernierRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx2d = canvas.getContext('2d');
    this.theme = 'light';
    this.layout = {
      width: 500,
      height: 500,
      cellSize: 64,
      originX: 40,
      originY: 40,
      platePad: 22,
    };
  }

  setTheme(theme) {
    this.theme = theme === 'dark' ? 'dark' : 'light';
  }

  getPalette() {
    return PALETTES[this.theme];
  }

  /**
   * Compute responsive layout metrics for a given level inside container dimensions.
   */
  resize(levelCtx, containerWidth, containerHeight) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const maxW = Math.max(280, Math.min(containerWidth, 680));
    const maxH = Math.max(280, Math.min(containerHeight, 620));

    const frameMargin = 28;
    const availW = maxW - frameMargin * 2;
    const availH = maxH - frameMargin * 2;
    const cellSize = Math.floor(Math.min(availW / levelCtx.cols, availH / levelCtx.rows, 82));

    const plateW = cellSize * levelCtx.cols;
    const plateH = cellSize * levelCtx.rows;
    const platePad = Math.max(16, Math.round(cellSize * 0.32));
    const width = plateW + platePad * 2 + 16;
    const height = plateH + platePad * 2 + 16;

    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.layout = {
      width,
      height,
      cellSize,
      originX: (width - plateW) / 2,
      originY: (height - plateH) / 2,
      plateW,
      plateH,
      platePad,
    };
  }

  gridToScreen(gx, gy) {
    return [
      this.layout.originX + (gx + 0.5) * this.layout.cellSize,
      this.layout.originY + (gy + 0.5) * this.layout.cellSize,
    ];
  }

  /**
   * Get screen coordinates of the left (CCW) and right (CW) wing handles for a pivot.
   * Compactly tucked strictly inside the cell's inner zone (±0.43 * cellSize) for cell pins
   * and into clear channels for vertex crowns, actively avoiding neighboring pivots and arm branches.
   */
  getWingCenters(pivot, levelCtx = null, state = null) {
    const cs = this.layout.cellSize;
    const [cx, cy] = this.gridToScreen(pivot.px, pivot.py);
    const otherPivots = levelCtx
      ? levelCtx.pivots.filter((q) => q.index !== pivot.index).map((q) => this.gridToScreen(q.px, q.py))
      : [];

    // Occupied piece cells on the board (used as soft tie-breaker to avoid sitting on arm necks)
    const occCells = [];
    if (state) {
      for (let pi = 0; pi < state.length; pi++) {
        for (const [r, c] of state[pi]) {
          if (pivot.kind === 'cell' && r === pivot.r && c === pivot.c) continue;
          occCells.push(this.gridToScreen(c, r));
        }
      }
    }

    const scoreCandidate = (cand, rad, pivotClearTarget) => {
      if (
        cand.leftX < rad + 3 ||
        cand.rightX > this.layout.width - rad - 3 ||
        cand.y < rad + 3 ||
        cand.y > this.layout.height - rad - 3
      ) {
        return -1e6;
      }
      let minPivotD = Infinity;
      for (const [ox, oy] of otherPivots) {
        const dL = Math.hypot(cand.leftX - ox, cand.y - oy);
        const dR = Math.hypot(cand.rightX - ox, cand.y - oy);
        if (dL < minPivotD) minPivotD = dL;
        if (dR < minPivotD) minPivotD = dR;
      }
      // Hard penalty if too close to any neighboring pivot core
      const pivotScore =
        minPivotD === Infinity
          ? pivotClearTarget * 2
          : minPivotD < pivotClearTarget
          ? minPivotD - 100
          : Math.min(minPivotD, pivotClearTarget * 1.4);

      // Soft preference for open plate space away from adjacent arm cells
      let minArmD = Infinity;
      for (const [ax, ay] of occCells) {
        const dL = Math.hypot(cand.leftX - ax, cand.y - ay);
        const dR = Math.hypot(cand.rightX - ax, cand.y - ay);
        if (dL < minArmD) minArmD = dL;
        if (dR < minArmD) minArmD = dR;
      }
      const armBonus = minArmD === Infinity ? 0 : Math.min(minArmD, cs * 0.85) * 0.28;
      return pivotScore + armBonus;
    };

    if (pivot.kind === 'vertex') {
      const rad = Math.max(9.5, Math.min(12.5, cs * 0.158));
      const hDx = Math.max(rad + 4.5, cs * 0.255);
      const vDx = Math.max(rad + 3, cs * 0.22);
      const vDy = cs * 0.225;
      const candidates = [
        { leftX: cx - hDx, rightX: cx + hDx, y: cy },
        { leftX: cx - vDx, rightX: cx + vDx, y: cy - vDy },
        { leftX: cx - vDx, rightX: cx + vDx, y: cy + vDy },
      ];
      let chosen = candidates[0];
      let bestScore = scoreCandidate(chosen, rad, rad + cs * 0.22);
      for (let i = 1; i < candidates.length; i++) {
        const s = scoreCandidate(candidates[i], rad, rad + cs * 0.22);
        if (s > bestScore + 2) {
          bestScore = s;
          chosen = candidates[i];
        }
      }
      return {
        ccw: { x: chosen.leftX, y: chosen.y, r: rad },
        cw: { x: chosen.rightX, y: chosen.y, r: rad },
      };
    }

    // Cell pins: compact wings staying strictly inside ±0.435 * cs (never bleeding into neighbor tiles)
    const rad = Math.max(9.5, Math.min(13, cs * 0.162));
    const maxCenterOff = Math.max(rad + 2, cs * 0.435 - rad);
    const archDx = Math.min(maxCenterOff, Math.max(rad + 2.5, cs * 0.215));
    const archDy = Math.min(maxCenterOff, cs * 0.225);
    const horizDx = Math.min(maxCenterOff, Math.max(rad + 3, cs * 0.245));

    const candidates = [
      { leftX: cx - archDx, rightX: cx + archDx, y: cy - archDy },
      { leftX: cx - archDx, rightX: cx + archDx, y: cy + archDy },
      { leftX: cx - horizDx, rightX: cx + horizDx, y: cy },
    ];

    let chosen = candidates[0];
    let bestScore = scoreCandidate(chosen, rad, rad + cs * 0.23);
    for (let i = 1; i < candidates.length; i++) {
      const s = scoreCandidate(candidates[i], rad, rad + cs * 0.23);
      if (s > bestScore + 1.5) {
        bestScore = s;
        chosen = candidates[i];
      }
    }

    return {
      ccw: { x: chosen.leftX, y: chosen.y, r: rad },
      cw: { x: chosen.rightX, y: chosen.y, r: rad },
    };
  }

  /**
   * Hit-test pointer coordinates (in CSS pixels relative to canvas).
   * Guarantees crisp tile isolation so adjacent pins and wing controls never conflict.
   * Returns:
   *  - { type: 'wing', pivotIdx, turnDir }
   *  - { type: 'pivot', pivotIdx }
   *  - null
   */
  hitTest(levelCtx, state, x, y, activePivotIdx) {
    const occ = buildOccupancyMap(state);
    const cs = this.layout.cellSize;

    // 1. Direct core hit on a DIFFERENT pivot always takes priority so switching pins is effortless
    const otherCoreR = Math.max(12, cs * 0.215);
    let nearestOtherDist = Infinity;
    let nearestOtherIdx = null;
    for (const p of levelCtx.pivots) {
      if (p.index === activePivotIdx) continue;
      const [px, py] = this.gridToScreen(p.px, p.py);
      const d = Math.hypot(x - px, y - py);
      if (d < nearestOtherDist) {
        nearestOtherDist = d;
        nearestOtherIdx = p.index;
      }
    }
    if (nearestOtherIdx !== null && nearestOtherDist <= otherCoreR) {
      return { type: 'pivot', pivotIdx: nearestOtherIdx };
    }

    // 2. Wing handles of the currently active bidirectional pivot (tight hit radius, never closer to another pin)
    if (activePivotIdx !== null && activePivotIdx !== undefined) {
      const p = levelCtx.pivots[activePivotIdx];
      if (p && p.dir === 'both' && isPivotEngaged(levelCtx, state, activePivotIdx, occ)) {
        const wings = this.getWingCenters(p, levelCtx, state);
        const dCCW = Math.hypot(x - wings.ccw.x, y - wings.ccw.y);
        const dCW = Math.hypot(x - wings.cw.x, y - wings.cw.y);
        const hitPad = 2.0;
        if (dCCW <= wings.ccw.r + hitPad && dCCW <= dCW && dCCW < nearestOtherDist) {
          return { type: 'wing', pivotIdx: activePivotIdx, turnDir: -1 };
        }
        if (dCW <= wings.cw.r + hitPad && dCW < nearestOtherDist) {
          return { type: 'wing', pivotIdx: activePivotIdx, turnDir: 1 };
        }
      }
    }

    // 3. Vertex crowns (checked before cell squares since crowns sit on cell corners)
    const vertexHitR = Math.max(14, cs * 0.255);
    let bestVertex = null;
    let bestVertexDist = vertexHitR;
    for (const p of levelCtx.pivots) {
      if (p.kind !== 'vertex') continue;
      const [px, py] = this.gridToScreen(p.px, p.py);
      const d = Math.hypot(x - px, y - py);
      if (d <= bestVertexDist) {
        bestVertexDist = d;
        bestVertex = { type: 'pivot', pivotIdx: p.index };
      }
    }
    if (bestVertex) return bestVertex;

    // 4. Cell pins — active strictly within their own inner cell footprint (±0.44 * cellSize)
    const tileHalf = cs * 0.44;
    for (const p of levelCtx.pivots) {
      if (p.kind !== 'cell') continue;
      const [px, py] = this.gridToScreen(p.px, p.py);
      if (Math.abs(x - px) <= tileHalf && Math.abs(y - py) <= tileHalf) {
        return { type: 'pivot', pivotIdx: p.index };
      }
    }

    return null;
  }

  /**
   * Main frame render.
   * viewState = {
   *   levelCtx, state, anim, hoveredPivot, selectedPivot, previewDir,
   *   hintMove, solveCelebration, introHighlight, time
   * }
   */
  render(viewState) {
    const {
      levelCtx,
      state,
      anim,
      hoveredPivot,
      selectedPivot,
      previewDir,
      hintMove,
      solveCelebration,
      introHighlight,
      time,
    } = viewState;
    const g = this.ctx2d;
    const pal = this.getPalette();
    const { width, height, cellSize, originX, originY, plateW, plateH, platePad } = this.layout;

    g.clearRect(0, 0, width, height);

    // 1. Watch Case Frame & Recessed Plate
    this._drawCaseAndPlate(g, pal, levelCtx, originX, originY, plateW, plateH, platePad, cellSize);

    // 2. Linked Pin Conduits (engraved into plate)
    const activePivot = hoveredPivot ?? selectedPivot;
    const activeGroup =
      activePivot != null && levelCtx.pivots[activePivot]
        ? levelCtx.pivots[activePivot].linkGroup
        : null;
    this._drawLinkedConduits(g, pal, levelCtx, activeGroup, anim, time);

    // 3. Target Recesses
    this._drawTargets(g, pal, levelCtx, state, cellSize, time);

    // 4. Stoppers (Walls)
    this._drawWalls(g, pal, levelCtx, cellSize);

    // 5. Pieces (stationary first, then actively animating pieces on top with lifted shadow)
    const rotatingMap = new Map(); // pieceIdx -> { px, py, angle }
    if (anim) {
      for (const rot of anim.rotations) {
        const angle = rot.turnDir * (Math.PI / 2) * anim.easedProgress;
        for (const pIdx of rot.pieceIndices) {
          rotatingMap.set(pIdx, { px: rot.px, py: rot.py, angle });
        }
      }
    }

    const occ = buildOccupancyMap(state);

    // Stationary pieces
    for (let i = 0; i < state.length; i++) {
      if (rotatingMap.has(i)) continue;
      const solved = levelCtx.piecesMeta[i].target && isPieceSolved(levelCtx, state, i);
      this._drawPiece(g, pal, levelCtx.piecesMeta[i], state[i], cellSize, null, solved, false, levelCtx.pivots);
    }

    // Rotating pieces (drawn lifted)
    for (let i = 0; i < state.length; i++) {
      const rotInfo = rotatingMap.get(i);
      if (!rotInfo) continue;
      this._drawPiece(g, pal, levelCtx.piecesMeta[i], state[i], cellSize, rotInfo, false, true, levelCtx.pivots);
    }

    // 5b. Subtle peek-through target star socket collar when covered by an unsolved piece
    this._drawCoveredTargetStars(g, pal, levelCtx, state, occ, cellSize, time);

    // 6. Isolated Single-Direction Swept-Footprint & Compass Preview
    // Only draws when a single explicit direction is focused (specific CW/CCW wing, one-way ratchet, keyboard, or hint).
    if (!anim && activePivot != null) {
      const pv = levelCtx.pivots[activePivot];
      if (pv && isPivotEngaged(levelCtx, state, activePivot, occ)) {
        const dir = pv.dir === 'cw' ? 1 : pv.dir === 'ccw' ? -1 : previewDir;
        if (dir === 1 || dir === -1) {
          this._drawCompassPreview(g, pal, levelCtx, state, activePivot, dir, cellSize);
        }
      }
    }

    // 6b. Overhead luminous linkage bridge arc when hovering/selecting/turning a linked group
    if (activeGroup !== null || (anim && anim.rotations.some((r) => levelCtx.pivots[r.pivotIdx].linkGroup !== null))) {
      const gid =
        activeGroup !== null
          ? activeGroup
          : levelCtx.pivots[anim.rotations.find((r) => levelCtx.pivots[r.pivotIdx].linkGroup !== null).pivotIdx].linkGroup;
      this._drawActiveLinkArc(g, pal, levelCtx, gid, time);
    }

    // 7. Pivots hardware (on top of pieces so pins emerge cleanly through bushings)
    this._drawPivots(g, pal, levelCtx, state, occ, activePivot, anim, hintMove, introHighlight, time);

    // 8. Blocked Collision Spark (during recoil animation)
    if (anim && anim.type === 'blocked' && anim.blockedAt) {
      this._drawBlockedSpark(g, pal, anim, cellSize);
    }

    // 9. Wing Handles (↺ and ↻) for active engaged bidirectional pivot
    if (!anim && activePivot != null) {
      const pv = levelCtx.pivots[activePivot];
      if (pv && pv.dir === 'both' && isPivotEngaged(levelCtx, state, activePivot, occ)) {
        this._drawWingHandles(g, pal, pv, levelCtx, state, previewDir, hintMove);
      }
    }

    // 10. Solve Celebration Ripples
    if (solveCelebration > 0) {
      this._drawSolveRipples(g, pal, width / 2, height / 2, Math.max(plateW, plateH) * 0.65, solveCelebration);
    }
  }

  _drawCaseAndPlate(g, pal, levelCtx, ox, oy, pw, ph, pad, cs) {
    const bx = ox - pad;
    const by = oy - pad;
    const bw = pw + pad * 2;
    const bh = ph + pad * 2;

    // Outer shadow
    g.save();
    g.shadowColor = 'rgba(0, 0, 0, 0.28)';
    g.shadowBlur = 18;
    g.shadowOffsetY = 6;
    this._roundRect(g, bx, by, bw, bh, 18);
    g.fillStyle = pal.caseOuter;
    g.fill();
    g.restore();

    // Bezel brass trim
    this._roundRect(g, bx + 2, by + 2, bw - 4, bh - 4, 16);
    g.strokeStyle = pal.caseBevel;
    g.lineWidth = 2;
    g.stroke();

    this._roundRect(g, bx + 7, by + 7, bw - 14, bh - 14, 12);
    g.strokeStyle = pal.caseBrass;
    g.lineWidth = 1.4;
    g.stroke();

    // 4 Corner horological brass screws
    const screwOff = 12;
    const screws = [
      [bx + screwOff, by + screwOff, 0.6],
      [bx + bw - screwOff, by + screwOff, -0.5],
      [bx + screwOff, by + bh - screwOff, -0.7],
      [bx + bw - screwOff, by + bh - screwOff, 0.4],
    ];
    for (const [sx, sy, ang] of screws) {
      g.save();
      g.translate(sx, sy);
      g.beginPath();
      g.arc(0, 0, 3.4, 0, Math.PI * 2);
      g.fillStyle = pal.brassMid;
      g.fill();
      g.strokeStyle = pal.brassDark;
      g.lineWidth = 0.8;
      g.stroke();
      g.rotate(ang);
      g.beginPath();
      g.moveTo(-2.5, 0);
      g.lineTo(2.5, 0);
      g.strokeStyle = pal.brassDark;
      g.lineWidth = 1;
      g.stroke();
      g.restore();
    }

    // Inner Recessed Watch Plate
    g.save();
    this._roundRect(g, ox - 4, oy - 4, pw + 8, ph + 8, 8);
    g.fillStyle = pal.plateBg;
    g.fill();
    g.clip();

    // Subtle checkerboard parity micro-inlay (aids parity intuition seamlessly!)
    for (let r = 0; r < levelCtx.rows; r++) {
      for (let c = 0; c < levelCtx.cols; c++) {
        if ((r + c) % 2 === 1) {
          g.fillStyle = pal.plateChecker;
          g.fillRect(ox + c * cs, oy + r * cs, cs, cs);
        }
      }
    }

    // Subtle brushed sunray radial sheen
    const radGrad = g.createRadialGradient(
      ox + pw * 0.3,
      oy + ph * 0.25,
      10,
      ox + pw * 0.5,
      oy + ph * 0.5,
      Math.max(pw, ph) * 0.85
    );
    radGrad.addColorStop(0, this.theme === 'light' ? 'rgba(255,255,255,0.22)' : 'rgba(255,245,220,0.05)');
    radGrad.addColorStop(1, 'rgba(0,0,0,0.04)');
    g.fillStyle = radGrad;
    g.fillRect(ox - 4, oy - 4, pw + 8, ph + 8);

    // Fine engraved hairlines & cell center socket dimples
    g.strokeStyle = pal.plateLine;
    g.lineWidth = 1;
    for (let r = 1; r < levelCtx.rows; r++) {
      g.beginPath();
      g.moveTo(ox, oy + r * cs);
      g.lineTo(ox + pw, oy + r * cs);
      g.stroke();
    }
    for (let c = 1; c < levelCtx.cols; c++) {
      g.beginPath();
      g.moveTo(ox + c * cs, oy);
      g.lineTo(ox + c * cs, oy + ph);
      g.stroke();
    }

    // Cell center precision dimples
    g.fillStyle = pal.plateTick;
    for (let r = 0; r < levelCtx.rows; r++) {
      for (let c = 0; c < levelCtx.cols; c++) {
        const [cx, cy] = this.gridToScreen(c, r);
        g.beginPath();
        g.arc(cx, cy, 1.5, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Inner plate lip shadow
    g.strokeStyle = pal.plateInnerShadow;
    g.lineWidth = 4;
    this._roundRect(g, ox - 3, oy - 3, pw + 6, ph + 6, 8);
    g.stroke();
    g.restore();

    // Crisp brass inner border around plate
    this._roundRect(g, ox - 4, oy - 4, pw + 8, ph + 8, 8);
    g.strokeStyle = pal.caseBrass;
    g.lineWidth = 1.2;
    g.stroke();
  }

  _drawLinkedConduits(g, pal, levelCtx, activeGroup, anim, time) {
    const groups = new Map();
    for (const p of levelCtx.pivots) {
      if (p.linkGroup !== null) {
        if (!groups.has(p.linkGroup)) groups.set(p.linkGroup, []);
        groups.get(p.linkGroup).push(p);
      }
    }

    for (const [gid, pins] of groups.entries()) {
      if (pins.length < 2) continue;
      const pA = pins[0];
      const pB = pins[1];
      const isCross = pA.linkSign !== pB.linkSign;
      const [ax, ay] = this.gridToScreen(pA.px, pA.py);
      const [bx, by] = this.gridToScreen(pB.px, pB.py);

      const isActive =
        activeGroup === gid ||
        (anim && anim.rotations.some((r) => levelCtx.pivots[r.pivotIdx].linkGroup === gid));

      const mainCol = isCross ? pal.copperMid : pal.brassMid;
      const hiCol = isCross ? pal.copperLight : pal.brassLight;
      const darkCol = isCross ? pal.copperDark : pal.brassDark;

      g.save();
      // Outer recessed channel trench
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.strokeStyle = darkCol;
      g.lineWidth = isActive ? 9 : 7.5;
      g.lineCap = 'round';
      g.globalAlpha = 0.45;
      g.stroke();

      // Inner twin tracks or crossed belt
      g.globalAlpha = isActive ? 0.95 : 0.72;
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const sep = 2.6;

      if (!isCross) {
        // Parallel gilded rails (=)
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(ax + nx * sep * s, ay + ny * sep * s);
          g.lineTo(bx + nx * sep * s, by + ny * sep * s);
          g.strokeStyle = isActive ? hiCol : mainCol;
          g.lineWidth = 1.8;
          g.stroke();
        }
      } else {
        // Crossed copper figure-8 belt (×)
        g.beginPath();
        g.moveTo(ax + nx * sep * 1.4, ay + ny * sep * 1.4);
        g.lineTo(bx - nx * sep * 1.4, by - ny * sep * 1.4);
        g.moveTo(ax - nx * sep * 1.4, ay - ny * sep * 1.4);
        g.lineTo(bx + nx * sep * 1.4, by + ny * sep * 1.4);
        g.strokeStyle = isActive ? hiCol : mainCol;
        g.lineWidth = 1.9;
        g.stroke();
      }

      // Midpoint medallion badge (= or ×)
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2;
      g.globalAlpha = 1;
      g.beginPath();
      g.arc(mx, my, isActive ? 9.5 : 8.5, 0, Math.PI * 2);
      g.fillStyle = pal.plateBg;
      g.fill();
      g.strokeStyle = isActive ? hiCol : mainCol;
      g.lineWidth = 1.8;
      g.stroke();

      // Symbol inside medallion
      g.strokeStyle = isActive ? hiCol : darkCol;
      g.lineWidth = 1.7;
      g.beginPath();
      if (isCross) {
        g.moveTo(mx - 3.3, my - 3.3);
        g.lineTo(mx + 3.3, my + 3.3);
        g.moveTo(mx + 3.3, my - 3.3);
        g.lineTo(mx - 3.3, my + 3.3);
      } else {
        g.moveTo(mx - 3.8, my - 2);
        g.lineTo(mx + 3.8, my - 2);
        g.moveTo(mx - 3.8, my + 2);
        g.lineTo(mx + 3.8, my + 2);
      }
      g.stroke();

      // Subtle animated pulse dot when active
      if (isActive) {
        const phase = (time * 0.0018) % 1;
        const px = ax + dx * phase;
        const py = ay + dy * phase;
        g.beginPath();
        g.arc(px, py, 2.8, 0, Math.PI * 2);
        g.fillStyle = hiCol;
        g.fill();
      }
      g.restore();
    }
  }

  _drawTargets(g, pal, levelCtx, state, cs, time) {
    for (const meta of levelCtx.piecesMeta) {
      if (!meta.target) continue;
      const pCol = pal.pieces[meta.color] || pal.pieces.vermilion;
      const solved = isPieceSolved(levelCtx, state, meta.index);
      const cells = meta.target.cells;
      const recessSpec = PIECE_GEOM.recess;

      g.save();
      // 1. Milled recessed bed fill matching capsule arm geometry
      this._tracePiecePath(g, cells, cs, recessSpec);
      g.fillStyle = pCol.recess;
      g.fill();

      // 2. Inset carved-cavity depth shadow & lower-right milled highlight lip
      g.save();
      this._tracePiecePath(g, cells, cs, recessSpec);
      g.clip();
      g.save();
      g.translate(1.8, 2.2);
      this._tracePiecePath(g, cells, cs, recessSpec);
      g.strokeStyle = pal.recessShadow;
      g.lineWidth = 4.2;
      g.stroke();
      g.restore();

      g.save();
      g.translate(-1.2, -1.5);
      this._tracePiecePath(g, cells, cs, recessSpec);
      g.strokeStyle = pal.recessBevelHi;
      g.lineWidth = 2.0;
      g.stroke();
      g.restore();
      g.restore();

      // 3. Crisp engraved brass/color outer recess rim (solid milled channel, golden glow when seated)
      this._tracePiecePath(g, cells, cs, recessSpec);
      g.lineWidth = solved ? 2.5 : 1.7;
      g.strokeStyle = solved ? pal.brassLight : pCol.recessStroke;
      g.stroke();

      // Subtle inner brass channel hairline
      this._tracePiecePath(g, cells, cs, {
        style: 'rounded',
        halfW: recessSpec.halfW - 0.036,
        cornerR: recessSpec.cornerR - 0.036,
        concaveR: Math.max(0.04, recessSpec.concaveR - 0.02),
      });
      g.strokeStyle = solved ? 'rgba(255, 240, 190, 0.7)' : pal.brassMid;
      g.globalAlpha = solved ? 0.9 : 0.42;
      g.lineWidth = 1;
      g.stroke();
      g.globalAlpha = 1;

      // 4. Ordinary recess cell markings (colorblind-friendly recessed hallmark matching piece family)
      const jewelCell = meta.target.jewelCell;
      for (const [r, c] of cells) {
        if (jewelCell && r === jewelCell[0] && c === jewelCell[1]) continue;
        const [cx, cy] = this.gridToScreen(c, r);
        g.save();
        g.strokeStyle = pCol.recessAccent || pCol.recessStroke;
        g.fillStyle = pCol.recessAccent || pCol.recessStroke;
        g.globalAlpha = solved ? 0.2 : 0.42;
        g.lineWidth = 1.3;
        if (meta.color === 'vermilion') {
          g.beginPath();
          g.arc(cx, cy, cs * 0.055, 0, Math.PI * 2);
          g.fill();
        } else if (meta.color === 'cobalt') {
          g.beginPath();
          g.arc(cx, cy, cs * 0.09, 0, Math.PI * 2);
          g.stroke();
        } else if (meta.color === 'verdigris') {
          const d = cs * 0.095;
          g.beginPath();
          g.moveTo(cx, cy - d);
          g.lineTo(cx + d, cy);
          g.lineTo(cx, cy + d);
          g.lineTo(cx - d, cy);
          g.closePath();
          g.stroke();
        }
        g.restore();
      }

      // 5. Distinct Engraved Jewel Socket (circular dark-brass well + beaded bezel + 8-pt star pocket)
      if (jewelCell) {
        const [jr, jc] = jewelCell;
        const [jx, jy] = this.gridToScreen(jc, jr);
        const pulse = solved ? 1 : 0.9 + 0.1 * Math.sin(time * 0.004);
        const wellR = cs * 0.255;

        g.save();
        // Recessed circular jewel well
        g.beginPath();
        g.arc(jx, jy, wellR, 0, Math.PI * 2);
        g.fillStyle = pal.jewelWellBg;
        g.fill();
        g.strokeStyle = solved ? pal.brassLight : pal.brassMid;
        g.lineWidth = 1.6;
        g.stroke();

        // Fine beaded gold bezel ring around jewel socket
        g.fillStyle = solved ? pal.brassLight : pal.brassDark;
        g.globalAlpha = solved ? 0.9 : 0.55;
        for (let b = 0; b < 12; b++) {
          const a = (b * Math.PI * 2) / 12;
          g.beginPath();
          g.arc(jx + Math.cos(a) * (wellR - 2.4), jy + Math.sin(a) * (wellR - 2.4), 1.0, 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;

        // Bold 8-point engraved golden star pocket
        this._drawStar(g, jx, jy, cs * 0.215 * pulse, cs * 0.102 * pulse, 8);
        g.fillStyle = solved ? pal.brassLight : '#E4BE67';
        g.globalAlpha = solved ? 0.95 : 0.72;
        g.fill();
        g.strokeStyle = pal.brassDark;
        g.lineWidth = 1.15;
        g.stroke();
        g.restore();
      }

      g.restore();
    }
  }

  _drawWalls(g, pal, levelCtx, cs) {
    for (const [r, c] of levelCtx.walls) {
      const [cx, cy] = this.gridToScreen(c, r);
      const rad = cs * PIECE_GEOM.wallRad;

      g.save();
      // Drop shadow
      g.shadowColor = 'rgba(0,0,0,0.34)';
      g.shadowBlur = 6;
      g.shadowOffsetX = 1.8;
      g.shadowOffsetY = 3.2;

      // Compact octagonal solid ebony stopper base matching exact visual-clearance geometry
      this._drawOctagon(g, cx, cy, rad);
      g.fillStyle = pal.wallBase;
      g.fill();
      g.restore();

      // Brass chamfer collar
      this._drawOctagon(g, cx, cy, rad);
      g.strokeStyle = pal.wallRim;
      g.lineWidth = 1.6;
      g.stroke();

      // Top raised cap bevel
      this._drawOctagon(g, cx, cy - 1.2, rad * 0.72);
      const grad = g.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
      grad.addColorStop(0, pal.wallTop);
      grad.addColorStop(1, pal.wallBase);
      g.fillStyle = grad;
      g.fill();

      // Subtle center brass rivet
      g.beginPath();
      g.arc(cx, cy - 1.2, cs * 0.068, 0, Math.PI * 2);
      g.fillStyle = pal.wallRim;
      g.fill();
    }
  }

  _drawPiece(g, pal, meta, cells, cs, rotInfo, solved, lifted, pivots) {
    const isSlate = !meta.target;
    const pCol = pal.pieces[meta.color] || pal.pieces.vermilion;
    const shapeSpec = isSlate ? PIECE_GEOM.slate : PIECE_GEOM.enamel;
    const halfW = cs * shapeSpec.halfW;

    g.save();
    if (rotInfo) {
      const [pivX, pivY] = this.gridToScreen(rotInfo.px, rotInfo.py);
      g.translate(pivX, pivY);
      g.rotate(rotInfo.angle);
      g.translate(-pivX, -pivY);
    }

    // Compute piece bounding box for material fill & hatching
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [r, c] of cells) {
      const [sx, sy] = this.gridToScreen(c, r);
      if (sx < minX) minX = sx;
      if (sy < minY) minY = sy;
      if (sx > maxX) maxX = sx;
      if (sy > maxY) maxY = sy;
    }

    // Elevated physical drop shadow
    g.save();
    g.shadowColor = lifted ? 'rgba(0,0,0,0.40)' : isSlate ? 'rgba(0,0,0,0.32)' : 'rgba(0,0,0,0.23)';
    g.shadowBlur = lifted ? 13 : isSlate ? 8 : 6;
    g.shadowOffsetX = lifted ? 3.5 : 1.8;
    g.shadowOffsetY = lifted ? 6.5 : isSlate ? 4 : 3;

    this._tracePiecePath(g, cells, cs, shapeSpec);
    const grad = g.createLinearGradient(minX - halfW, minY - halfW, maxX + halfW, maxY + halfW);
    if (isSlate) {
      // Flat, heavy matte cast-iron / gunmetal counterweight finish
      grad.addColorStop(0, pCol.hi);
      grad.addColorStop(0.5, pCol.fill);
      grad.addColorStop(1, pCol.lo);
    } else {
      // Glossy cloisonne enamel finish
      grad.addColorStop(0, pCol.hi);
      grad.addColorStop(0.55, pCol.fill);
      grad.addColorStop(1, pCol.lo);
    }
    g.fillStyle = grad;
    g.fill();
    g.restore();

    if (isSlate) {
      // Brushed machined diagonal knurl texture clipped inside matte slate counterweight
      g.save();
      this._tracePiecePath(g, cells, cs, shapeSpec);
      g.clip();
      g.strokeStyle = pCol.hatch || 'rgba(255,255,255,0.08)';
      g.lineWidth = 1.2;
      const step = 6;
      const span = (maxX - minX) + (maxY - minY) + halfW * 4;
      g.beginPath();
      for (let d = -halfW * 2; d <= span; d += step) {
        g.moveTo(minX - halfW + d, minY - halfW);
        g.lineTo(minX - halfW + d - (maxY - minY + halfW * 2), maxY + halfW);
      }
      g.stroke();
      g.restore();

      // Heavy dark forged-steel chamfered outer bevel (distinct from brass-rimmed enamel arms!)
      this._tracePiecePath(g, cells, cs, shapeSpec);
      g.strokeStyle = pCol.rim;
      g.lineWidth = 2.2;
      g.stroke();

      // Inner machined gunmetal chamfer groove
      this._tracePiecePath(g, cells, cs, {
        style: 'chamfer',
        halfW: shapeSpec.halfW - 0.045,
        chamfer: Math.max(0.06, shapeSpec.chamfer - 0.025),
        concaveR: 0.05,
      });
      g.strokeStyle = pCol.innerRim || '#787F8C';
      g.lineWidth = 1.1;
      g.setLineDash([4, 3]);
      g.stroke();
      g.setLineDash([]);
    } else {
      // Target enamel arm: gilded brass outer bezel rim (bright detent aura when seated!)
      this._tracePiecePath(g, cells, cs, shapeSpec);
      g.strokeStyle = solved ? pal.brassLight : pCol.rim;
      g.lineWidth = solved ? 2.6 : 1.75;
      g.stroke();

      // Inner glossy cloisonne specular hairline
      this._tracePiecePath(g, cells, cs, {
        style: 'rounded',
        halfW: shapeSpec.halfW - 0.045,
        cornerR: Math.max(0.06, shapeSpec.cornerR - 0.045),
        concaveR: Math.max(0.04, shapeSpec.concaveR - 0.02),
      });
      g.strokeStyle = 'rgba(255,255,255,0.24)';
      g.lineWidth = 1;
      g.stroke();
    }

    // Cell hallmarks, counterweight glyphs, jewels & pin bushings
    const cellPinSet = new Set(
      pivots.filter((p) => p.kind === 'cell').map((p) => cellKey(p.r, p.c))
    );

    for (let idx = 0; idx < cells.length; idx++) {
      const [r, c] = cells[idx];
      const [cx, cy] = this.gridToScreen(c, r);
      const isJewel = meta.jewelIndex === idx;

      if (isJewel) {
        const coveredByPin = !lifted && cellPinSet.has(cellKey(r, c));
        // Radiant 8-point Gold Horological Keystone Sunburst
        g.save();
        this._drawStar(g, cx, cy, cs * 0.255, cs * 0.155, 8);
        g.fillStyle = '#F7DA84';
        g.fill();
        g.strokeStyle = pal.brassDark;
        g.lineWidth = 1.2;
        g.stroke();

        if (!coveredByPin) {
          g.beginPath();
          g.arc(cx, cy, cs * 0.125, 0, Math.PI * 2);
          g.fillStyle = pal.brassDark;
          g.fill();
          this._drawStar(g, cx, cy, cs * 0.105, cs * 0.05, 8);
          g.fillStyle = '#FFF3C4';
          g.fill();
        } else {
          g.beginPath();
          g.arc(cx, cy, cs * 0.19, 0, Math.PI * 2);
          g.fillStyle = 'rgba(0,0,0,0.28)';
          g.fill();
          g.strokeStyle = pal.brassLight;
          g.lineWidth = 1.3;
          g.stroke();
        }
        g.restore();
      } else if (!lifted && cellPinSet.has(cellKey(r, c))) {
        // Pin bushing collar: dark gunmetal steel on slate vs gilded brass on enamel arms
        g.beginPath();
        g.arc(cx, cy, cs * 0.195, 0, Math.PI * 2);
        g.fillStyle = isSlate ? 'rgba(18,20,25,0.42)' : 'rgba(0,0,0,0.25)';
        g.fill();
        g.strokeStyle = isSlate ? '#8B93A3' : pal.brassLight;
        g.lineWidth = 1.5;
        g.stroke();
      } else if (isSlate) {
        // Distinct stamped counterweight / ballast-weight emblem (trapezoid weight + top ring + rivets)
        g.save();
        const w = cs * 0.115;
        const h = cs * 0.095;
        g.strokeStyle = pCol.glyph || 'rgba(220,226,236,0.52)';
        g.fillStyle = pCol.glyph || 'rgba(220,226,236,0.22)';
        g.lineWidth = 1.35;
        g.lineJoin = 'round';
        // Counterweight trapezoid body
        g.beginPath();
        g.moveTo(cx - w * 0.65, cy - h * 0.35);
        g.lineTo(cx + w * 0.65, cy - h * 0.35);
        g.lineTo(cx + w, cy + h);
        g.lineTo(cx - w, cy + h);
        g.closePath();
        g.fill();
        g.stroke();
        // Top anchor loop
        g.beginPath();
        g.arc(cx, cy - h * 0.72, cs * 0.042, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      } else {
        // Colorblind-friendly artisanal brass hallmark on target enamel arms
        g.save();
        g.strokeStyle = 'rgba(255, 248, 232, 0.42)';
        g.fillStyle = 'rgba(255, 248, 232, 0.42)';
        g.lineWidth = 1.3;
        if (meta.color === 'vermilion') {
          g.beginPath();
          g.arc(cx, cy, cs * 0.052, 0, Math.PI * 2);
          g.fill();
        } else if (meta.color === 'cobalt') {
          g.beginPath();
          g.arc(cx, cy, cs * 0.082, 0, Math.PI * 2);
          g.stroke();
        } else if (meta.color === 'verdigris') {
          const d = cs * 0.088;
          g.beginPath();
          g.moveTo(cx, cy - d);
          g.lineTo(cx + d, cy);
          g.lineTo(cx, cy + d);
          g.lineTo(cx - d, cy);
          g.closePath();
          g.stroke();
        }
        g.restore();
      }
    }

    g.restore();
  }

  _drawCompassPreview(g, pal, levelCtx, state, pivotIdx, turnDir, cs) {
    const res = evaluateMove(levelCtx, state, pivotIdx, turnDir);
    if (res.reason === 'empty' || res.reason === 'ratchet') return;

    const ok = res.ok;
    const strokeCol = ok ? pal.previewOk : pal.previewBad;
    const fillCol = ok ? pal.previewOkFill : pal.previewBadFill;
    const sweepCol = ok ? pal.previewOkSweep : pal.previewBadSweep;
    const maxT = ok ? 1 : Math.min(res.blockedAt?.t ?? 0.5, 1);

    g.save();

    for (const rot of res.rotations) {
      const [pivX, pivY] = this.gridToScreen(rot.px, rot.py);
      const pv = levelCtx.pivots[rot.pivotIdx];

      // 1. Exact continuous swept-footprint envelope along this ONE selected direction
      const sweepSamples = 11;
      for (const pIdx of rot.pieceIndices) {
        const meta = levelCtx.piecesMeta[pIdx];
        const shapeSpec = meta.target ? PIECE_GEOM.enamel : PIECE_GEOM.slate;
        const cells = state[pIdx];

        for (let s = 1; s <= sweepSamples; s++) {
          const t = (s / sweepSamples) * maxT;
          const ang = rot.turnDir * (Math.PI / 2) * t;
          g.save();
          g.translate(pivX, pivY);
          g.rotate(ang);
          g.translate(-pivX, -pivY);
          this._tracePiecePath(g, cells, cs, shapeSpec);
          g.fillStyle = sweepCol;
          g.fill();
          g.restore();
        }
      }

      // If vertex crown, draw coupling ring & subtle brass clamp highlight around all coupled pieces
      if (pv && pv.kind === 'vertex') {
        g.beginPath();
        g.arc(pivX, pivY, cs * 0.68, 0, Math.PI * 2);
        g.strokeStyle = strokeCol;
        g.lineWidth = 1.5;
        g.setLineDash([4, 4]);
        g.stroke();
        g.setLineDash([]);

        if (rot.pieceIndices.length > 1) {
          for (const pIdx of rot.pieceIndices) {
            const meta = levelCtx.piecesMeta[pIdx];
            const spec = meta.target ? PIECE_GEOM.enamel : PIECE_GEOM.slate;
            this._tracePiecePath(g, state[pIdx], cs, {
              ...spec,
              halfW: spec.halfW + 0.025,
            });
            g.strokeStyle = pal.brassLight;
            g.lineWidth = 2.0;
            g.stroke();
          }
        }
      }

      for (const pIdx of rot.pieceIndices) {
        const meta = levelCtx.piecesMeta[pIdx];
        const shapeSpec = meta.target ? PIECE_GEOM.enamel : PIECE_GEOM.slate;
        const cells = state[pIdx];

        // 2. Draftsman's compass guide arcs for this isolated direction
        for (const [r, c] of cells) {
          const dist = Math.hypot(c - rot.px, r - rot.py);
          if (dist < 0.05) continue;
          const startAng = Math.atan2(r - rot.py, c - rot.px);
          const endAng = startAng + rot.turnDir * (Math.PI / 2) * maxT;

          g.beginPath();
          g.arc(pivX, pivY, dist * cs, startAng, endAng, rot.turnDir < 0);
          g.strokeStyle = strokeCol;
          g.lineWidth = 1.6;
          g.setLineDash([4, 4]);
          g.stroke();
          g.setLineDash([]);
        }

        // 3. Destination ghost (if OK) OR stopped-at-collision ghost (if blocked)
        if (ok && res.nextState) {
          const nextCells = res.nextState[pIdx];
          this._tracePiecePath(g, nextCells, cs, shapeSpec);
          g.fillStyle = fillCol;
          g.fill();
          g.strokeStyle = strokeCol;
          g.lineWidth = 1.9;
          g.setLineDash([5, 3]);
          g.stroke();
          g.setLineDash([]);

          // Preview destination jewel position too so orientation is unmistakable!
          if (meta.jewelIndex !== null) {
            const [njr, njc] = nextCells[meta.jewelIndex];
            const [njx, njy] = this.gridToScreen(njc, njr);
            this._drawStar(g, njx, njy, cs * 0.18, cs * 0.09, 8);
            g.strokeStyle = strokeCol;
            g.lineWidth = 1.35;
            g.stroke();
          }
        } else if (!ok && res.blockedAt) {
          const stopAng = rot.turnDir * (Math.PI / 2) * maxT;
          g.save();
          g.translate(pivX, pivY);
          g.rotate(stopAng);
          g.translate(-pivX, -pivY);
          this._tracePiecePath(g, cells, cs, shapeSpec);
          g.fillStyle = fillCol;
          g.fill();
          g.strokeStyle = strokeCol;
          g.lineWidth = 1.8;
          g.setLineDash([4, 3]);
          g.stroke();
          g.setLineDash([]);
          g.restore();
        }
      }
    }

    // 4. Exact collision cross beacon if blocked
    if (!ok && res.blockedAt) {
      const [bx, by] = this.gridToScreen(res.blockedAt.x, res.blockedAt.y);
      g.beginPath();
      g.arc(bx, by, cs * 0.22, 0, Math.PI * 2);
      g.fillStyle = fillCol;
      g.fill();
      g.strokeStyle = strokeCol;
      g.lineWidth = 2.2;
      g.stroke();

      const d = cs * 0.1;
      g.beginPath();
      g.moveTo(bx - d, by - d);
      g.lineTo(bx + d, by + d);
      g.moveTo(bx + d, by - d);
      g.lineTo(bx - d, by + d);
      g.stroke();

      // If jammed across two linked pins, highlight both jammed pins!
      if (res.reason === 'jammed' && res.blockedAt.jammedPivots) {
        for (const jpIdx of res.blockedAt.jammedPivots) {
          const jp = levelCtx.pivots[jpIdx];
          const [jx, jy] = this.gridToScreen(jp.px, jp.py);
          g.beginPath();
          g.arc(jx, jy, cs * 0.27, 0, Math.PI * 2);
          g.strokeStyle = strokeCol;
          g.lineWidth = 2.4;
          g.stroke();
        }
      }
    }

    g.restore();
  }

  _drawPivots(g, pal, levelCtx, state, occ, activePivot, anim, hintMove, introHighlight, time) {
    const cs = this.layout.cellSize;

    for (const p of levelCtx.pivots) {
      const [cx, cy] = this.gridToScreen(p.px, p.py);
      const engaged = isPivotEngaged(levelCtx, state, p.index, occ);
      const isHovered = activePivot === p.index;
      const isHinted = hintMove && hintMove.pivotIdx === p.index;
      const isIntroFeature =
        introHighlight &&
        introHighlight.alpha > 0 &&
        ((introHighlight.kind === 'ratchet' && p.dir !== 'both') ||
          (introHighlight.kind === 'vertex' && p.kind === 'vertex') ||
          (introHighlight.kind === 'link' && p.linkGroup !== null) ||
          (introHighlight.kind === 'arbor' && p.kind === 'cell' && p.dir === 'both' && p.linkGroup === null));

      // Determine current hardware spin angle during animation
      let spinAngle = 0;
      if (anim) {
        const rot = anim.rotations.find((r) => r.pivotIdx === p.index);
        if (rot) {
          spinAngle = rot.turnDir * (Math.PI / 2) * anim.easedProgress;
        } else if (p.linkGroup !== null) {
          // Empty sibling linked pin still spins visually!
          const siblingRot = anim.rotations.find(
            (r) => levelCtx.pivots[r.pivotIdx].linkGroup === p.linkGroup
          );
          if (siblingRot) {
            const sibPivot = levelCtx.pivots[siblingRot.pivotIdx];
            const myDir = siblingRot.turnDir * (p.linkSign * sibPivot.linkSign);
            spinAngle = myDir * (Math.PI / 2) * anim.easedProgress;
          }
        }
      }

      g.save();
      g.translate(cx, cy);

      // Wordless diegetic shimmer ring when introducing a brand-new hardware mechanism
      if (isIntroFeature) {
        const wave = (time * 0.0014) % 1;
        g.beginPath();
        g.arc(0, 0, cs * (0.22 + 0.22 * wave), 0, Math.PI * 2);
        g.strokeStyle = pal.brassLight;
        g.lineWidth = 2.0 * (1 - wave * 0.6);
        g.globalAlpha = introHighlight.alpha * (1 - wave) * 0.85;
        g.stroke();
        g.globalAlpha = 1;
      }

      // Hint golden beacon ring
      if (isHinted) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 0.007);
        g.beginPath();
        g.arc(0, 0, cs * (0.28 + 0.06 * pulse), 0, Math.PI * 2);
        g.strokeStyle = pal.hintGlow;
        g.lineWidth = 2.8;
        g.globalAlpha = 0.45 + 0.5 * pulse;
        g.stroke();
        g.globalAlpha = 1;
      }

      // Hover engagement halo
      if (isHovered && engaged) {
        g.beginPath();
        g.arc(0, 0, cs * 0.25, 0, Math.PI * 2);
        g.fillStyle = 'rgba(232, 204, 136, 0.24)';
        g.fill();
      }

      if (p.kind === 'vertex') {
        // ---- OCTAGONAL FLUTED VERTEX CROWN ----
        const rOuter = cs * (engaged ? 0.22 : 0.18);
        g.save();
        g.rotate(spinAngle);

        // 4 Radial clutch arms reaching gently into the 4 coupled corners
        g.strokeStyle = engaged ? pal.brassLight : pal.brassMid;
        g.lineWidth = engaged ? 2.4 : 1.7;
        g.lineCap = 'round';
        const arm = cs * 0.27;
        for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          g.beginPath();
          g.moveTo(dx * rOuter * 0.5, dy * rOuter * 0.5);
          g.lineTo(dx * arm * 0.72, dy * arm * 0.72);
          g.stroke();
        }

        // 8-tooth fluted crown body
        g.shadowColor = 'rgba(0,0,0,0.34)';
        g.shadowBlur = 5;
        g.shadowOffsetY = 2;
        this._drawGearPolygon(g, 0, 0, rOuter, rOuter * 0.78, 8);
        const grad = g.createRadialGradient(-rOuter * 0.3, -rOuter * 0.3, 1, 0, 0, rOuter);
        grad.addColorStop(0, pal.brassLight);
        grad.addColorStop(0.7, pal.brassMid);
        grad.addColorStop(1, pal.brassDark);
        g.fillStyle = grad;
        g.fill();
        g.shadowColor = 'transparent';
        g.strokeStyle = pal.brassDark;
        g.lineWidth = 1.2;
        g.stroke();

        // Inner jewel cap
        g.beginPath();
        g.arc(0, 0, rOuter * 0.38, 0, Math.PI * 2);
        g.fillStyle = engaged ? '#FAF6EE' : pal.brassDark;
        g.fill();
        g.strokeStyle = pal.brassDark;
        g.lineWidth = 1;
        g.stroke();
        g.restore();
      } else if (p.dir !== 'both') {
        // ---- SERRATED ONE-WAY ESCAPEMENT RATCHET PIN ----
        const r = cs * (engaged ? 0.215 : 0.185);
        const isCW = p.dir === 'cw';
        const toothCol = isCW ? pal.copperMid : pal.steelMid;
        const toothHi = isCW ? pal.copperLight : pal.steelLight;
        const toothLo = isCW ? pal.copperDark : pal.steelDark;

        g.save();
        g.rotate(spinAngle);
        g.shadowColor = 'rgba(0,0,0,0.32)';
        g.shadowBlur = 4;
        g.shadowOffsetY = 2;
        this._drawRatchetWheel(g, 0, 0, r, r * 0.78, 10, isCW ? 1 : -1);
        g.fillStyle = toothCol;
        g.fill();
        g.shadowColor = 'transparent';
        g.strokeStyle = toothLo;
        g.lineWidth = 1.1;
        g.stroke();
        g.restore();

        // Inner cap with high-contrast directional arrow (↻ or ↺)
        g.beginPath();
        g.arc(0, 0, r * 0.73, 0, Math.PI * 2);
        g.fillStyle = engaged ? toothCol : toothLo;
        g.fill();
        g.strokeStyle = toothHi;
        g.lineWidth = 1.15;
        g.stroke();

        this._drawCurvedArrowIcon(g, 0, 0, r * 0.40, isCW ? 1 : -1, '#FFFFFF', 1.85);
      } else {
        // ---- STANDARD BRASS ARBOR PIN (with optional Gold/Copper Link Ring) ----
        const r = cs * (engaged ? 0.17 : 0.145);

        // Outer link collar if linked
        if (p.linkGroup !== null) {
          const sibs = levelCtx.pivots.filter((q) => q.linkGroup === p.linkGroup);
          const isCross = sibs.length >= 2 && sibs[0].linkSign !== sibs[1].linkSign;
          g.beginPath();
          g.arc(0, 0, r + 3.4, 0, Math.PI * 2);
          g.fillStyle = isCross ? pal.copperMid : pal.brassMid;
          g.fill();
          g.strokeStyle = isCross ? pal.copperDark : pal.brassDark;
          g.lineWidth = 1.1;
          g.stroke();
        }

        g.save();
        g.rotate(spinAngle);
        g.shadowColor = 'rgba(0,0,0,0.32)';
        g.shadowBlur = 4;
        g.shadowOffsetY = 1.8;

        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI * 2);
        const grad = g.createRadialGradient(-r * 0.35, -r * 0.35, 1, 0, 0, r);
        grad.addColorStop(0, engaged ? '#FFF2C6' : pal.brassLight);
        grad.addColorStop(0.65, pal.brassMid);
        grad.addColorStop(1, pal.brassDark);
        g.fillStyle = grad;
        g.fill();
        g.shadowColor = 'transparent';
        g.strokeStyle = pal.brassDark;
        g.lineWidth = 1.2;
        g.stroke();

        // Fine machined watch-screw slot: "=" for parallel link, "×" for cross-link, "—" for standard arbor
        const sibsForSlot =
          p.linkGroup !== null
            ? levelCtx.pivots.filter((q) => q.linkGroup === p.linkGroup)
            : null;
        const isCrossSlot = sibsForSlot && sibsForSlot.length >= 2 && sibsForSlot[0].linkSign !== sibsForSlot[1].linkSign;

        g.strokeStyle = isCrossSlot ? pal.copperDark : pal.brassDark;
        g.lineWidth = 1.65;
        g.lineCap = 'round';
        g.beginPath();
        if (p.linkGroup !== null && isCrossSlot) {
          const d = r * 0.42;
          g.moveTo(-d, -d);
          g.lineTo(d, d);
          g.moveTo(d, -d);
          g.lineTo(-d, d);
        } else if (p.linkGroup !== null) {
          const d = r * 0.48;
          const off = r * 0.24;
          g.moveTo(-d, -off);
          g.lineTo(d, -off);
          g.moveTo(-d, off);
          g.lineTo(d, off);
        } else {
          g.moveTo(-r * 0.56, 0);
          g.lineTo(r * 0.56, 0);
        }
        g.stroke();
        g.restore();
      }

      g.restore();
    }
  }

  /**
   * Draw an unambiguous outer socket-collar beacon around any target Keystone Star Socket
   * currently covered by another piece (drawn outside the piece silhouette so it never
   * collides visually with pins or looks attached to a covering slate counterweight).
   */
  _drawCoveredTargetStars(g, pal, levelCtx, state, occ, cs, time) {
    for (const meta of levelCtx.piecesMeta) {
      if (!meta.target || !meta.target.jewelCell) continue;
      if (isPieceSolved(levelCtx, state, meta.index)) continue;
      const [jr, jc] = meta.target.jewelCell;
      const coveringPieceIdx = occ.get(cellKey(jr, jc));
      if (coveringPieceIdx === undefined) continue;
      const coveringMeta = levelCtx.piecesMeta[coveringPieceIdx];
      if (
        coveringPieceIdx === meta.index &&
        coveringMeta.jewelIndex !== null &&
        state[meta.index][coveringMeta.jewelIndex][0] === jr &&
        state[meta.index][coveringMeta.jewelIndex][1] === jc
      ) {
        continue;
      }

      const pCol = pal.pieces[meta.color] || pal.pieces.vermilion;
      const [jx, jy] = this.gridToScreen(jc, jr);
      const pulse = 0.92 + 0.08 * Math.sin(time * 0.0045);
      const ringR = cs * 0.325 * pulse;

      g.save();
      // Target-tinted dashed outer socket collar clearly anchored to the recess underneath
      g.beginPath();
      g.arc(jx, jy, ringR, 0, Math.PI * 2);
      g.strokeStyle = pCol.recessStroke;
      g.lineWidth = 1.6;
      g.setLineDash([4, 3]);
      g.stroke();
      g.setLineDash([]);

      // 8 tiny gold star compass ticks projecting outward from the socket collar
      g.strokeStyle = pal.brassLight;
      g.lineWidth = 1.5;
      g.lineCap = 'round';
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const r0 = ringR - 1.5;
        const r1 = ringR + cs * (k % 2 === 0 ? 0.065 : 0.04);
        g.beginPath();
        g.moveTo(jx + Math.cos(a) * r0, jy + Math.sin(a) * r0);
        g.lineTo(jx + Math.cos(a) * r1, jy + Math.sin(a) * r1);
        g.stroke();
      }
      g.restore();
    }
  }

  /**
   * Draw an elevated curved brass/copper linkage arc with its = / × medallion
   * cleanly arching above pieces whenever a linked pair is hovered, selected, or turning.
   */
  _drawActiveLinkArc(g, pal, levelCtx, gid, time) {
    const pins = levelCtx.pivots.filter((p) => p.linkGroup === gid);
    if (pins.length < 2) return;
    const pA = pins[0];
    const pB = pins[1];
    const isCross = pA.linkSign !== pB.linkSign;
    const [ax, ay] = this.gridToScreen(pA.px, pA.py);
    const [bx, by] = this.gridToScreen(pB.px, pB.py);

    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    // Curve gently upward/outward so the arc gracefully clears any central crown or hub
    const curveLift = Math.min(54, Math.max(28, len * 0.28));
    let nx = -dy / len;
    let ny = dx / len;
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    const cx = (ax + bx) / 2 + nx * curveLift;
    const cy = (ay + by) / 2 + ny * curveLift;

    const hiCol = isCross ? pal.copperLight : pal.brassLight;
    const mainCol = isCross ? pal.copperMid : pal.brassMid;
    const darkCol = isCross ? pal.copperDark : pal.brassDark;

    g.save();
    g.beginPath();
    g.moveTo(ax, ay);
    g.quadraticCurveTo(cx, cy, bx, by);
    g.strokeStyle = hiCol;
    g.lineWidth = 2.2;
    g.setLineDash([6, 4]);
    g.lineDashOffset = -(time * 0.025);
    g.stroke();
    g.setLineDash([]);

    // Apex badge (= or ×) at midpoint of quadratic curve (t = 0.5)
    const mx = 0.25 * ax + 0.5 * cx + 0.25 * bx;
    const my = 0.25 * ay + 0.5 * cy + 0.25 * by;
    g.shadowColor = 'rgba(0,0,0,0.28)';
    g.shadowBlur = 5;
    g.beginPath();
    g.arc(mx, my, 9.5, 0, Math.PI * 2);
    g.fillStyle = pal.wingBg;
    g.fill();
    g.shadowColor = 'transparent';
    g.strokeStyle = mainCol;
    g.lineWidth = 1.8;
    g.stroke();

    g.strokeStyle = darkCol;
    g.lineWidth = 1.8;
    g.lineCap = 'round';
    g.beginPath();
    if (isCross) {
      g.moveTo(mx - 3.2, my - 3.2);
      g.lineTo(mx + 3.2, my + 3.2);
      g.moveTo(mx + 3.2, my - 3.2);
      g.lineTo(mx - 3.2, my + 3.2);
    } else {
      g.moveTo(mx - 3.8, my - 2.1);
      g.lineTo(mx + 3.8, my - 2.1);
      g.moveTo(mx - 3.8, my + 2.1);
      g.lineTo(mx + 3.8, my + 2.1);
    }
    g.stroke();
    g.restore();
  }

  _drawWingHandles(g, pal, pivot, levelCtx, state, previewDir, hintMove) {
    const wings = this.getWingCenters(pivot, levelCtx, state);
    const items = [
      { dir: -1, pos: wings.ccw },
      { dir: 1, pos: wings.cw },
    ];
    for (const it of items) {
      const isFocused = previewDir === it.dir;
      const isHintWing = hintMove && hintMove.pivotIdx === pivot.index && hintMove.turnDir === it.dir;

      g.save();
      g.shadowColor = 'rgba(0,0,0,0.32)';
      g.shadowBlur = isFocused ? 8 : 5;
      g.shadowOffsetY = 1.8;

      g.beginPath();
      g.arc(it.pos.x, it.pos.y, it.pos.r, 0, Math.PI * 2);
      g.fillStyle = isHintWing ? pal.hintGlow : isFocused ? pal.wingBgHover : pal.wingBg;
      g.fill();
      g.shadowColor = 'transparent';

      g.strokeStyle = isHintWing ? '#FFF5D6' : isFocused ? pal.brassLight : pal.wingBorder;
      g.lineWidth = isFocused || isHintWing ? 2.1 : 1.45;
      g.stroke();

      this._drawCurvedArrowIcon(
        g,
        it.pos.x,
        it.pos.y,
        it.pos.r * 0.44,
        it.dir,
        isHintWing ? '#2A1D08' : pal.wingText,
        Math.max(1.75, it.pos.r * 0.145)
      );
      g.restore();
    }
  }

  _drawBlockedSpark(g, pal, anim, cs) {
    const [bx, by] = this.gridToScreen(anim.blockedAt.x, anim.blockedAt.y);
    const alpha = Math.max(0, 1 - anim.rawProgress);
    const radius = cs * (0.14 + 0.24 * anim.rawProgress);
    g.save();
    g.globalAlpha = alpha;
    g.beginPath();
    g.arc(bx, by, radius, 0, Math.PI * 2);
    g.strokeStyle = pal.previewBad;
    g.lineWidth = 2.6;
    g.stroke();

    const d = cs * 0.1;
    g.beginPath();
    g.moveTo(bx - d, by - d);
    g.lineTo(bx + d, by + d);
    g.moveTo(bx + d, by - d);
    g.lineTo(bx - d, by + d);
    g.stroke();
    g.restore();
  }

  _drawSolveRipples(g, pal, cx, cy, maxR, progress) {
    g.save();
    for (let i = 0; i < 3; i++) {
      const p = Math.max(0, Math.min(1, progress * 1.4 - i * 0.18));
      if (p <= 0 || p >= 1) continue;
      g.beginPath();
      g.arc(cx, cy, 20 + maxR * p, 0, Math.PI * 2);
      g.strokeStyle = pal.brassLight;
      g.lineWidth = (1 - p) * 4;
      g.globalAlpha = (1 - p) * 0.65;
      g.stroke();
    }
    g.restore();
  }

  // ---- Pure Geometry Drawing Helpers ----

  /**
   * Trace a unified polyomino contour matching exact PIECE_GEOM parameters:
   *  - style: 'rounded' -> smooth semicircular capsule tips & crisp concave elbow fillets
   *  - style: 'chamfer' -> flat 45-degree industrial bevels on convex corners (matte slate)
   */
  _tracePiecePath(g, cells, cs, shapeSpec) {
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
        const dx1 = cur[0] - prev[0];
        const dy1 = cur[1] - prev[1];
        const dx2 = next[0] - cur[0];
        const dy2 = next[1] - cur[1];
        if (dx1 * dy2 - dy1 * dx2 !== 0) simplified.push(cur);
      }
      if (simplified.length >= 3) loops.push(simplified);
    }

    const halfW = cs * shapeSpec.halfW;
    const inset = cs * 0.5 - halfW;
    const ox = this.layout.originX;
    const oy = this.layout.originY;

    g.beginPath();
    for (const loop of loops) {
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
        isConvex.push(d1x * d2y - d1y * d2x > 0);

        const n1x = -d1y;
        const n1y = d1x;
        const n2x = -d2y;
        const n2y = d2x;

        const vx = ox + pCur[0] * cs + (n1x + n2x) * inset;
        const vy = oy + pCur[1] * cs + (n1y + n2y) * inset;
        offsetPts.push([vx, vy]);
      }

      const last = offsetPts[n - 1];
      const first = offsetPts[0];
      g.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);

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

        if (shapeSpec.style === 'chamfer' && isConvex[i]) {
          const ch = Math.min(shapeSpec.chamfer * cs, len1 * 0.48, len2 * 0.48);
          g.lineTo(cur[0] + (v1x / len1) * ch, cur[1] + (v1y / len1) * ch);
          g.lineTo(cur[0] + (v2x / len2) * ch, cur[1] + (v2y / len2) * ch);
        } else {
          const targetR = (isConvex[i] ? shapeSpec.cornerR : (shapeSpec.concaveR ?? shapeSpec.cornerR)) * cs;
          const r = Math.min(targetR, len1 * 0.495, len2 * 0.495);
          g.arcTo(cur[0], cur[1], next[0], next[1], r);
        }
      }
      g.closePath();
    }
  }

  _traceUnifiedPolyominoPath(g, cells, cs, halfW, radius) {
    this._tracePiecePath(g, cells, cs, {
      style: 'rounded',
      halfW: halfW / cs,
      cornerR: radius / cs,
      concaveR: radius / cs,
    });
  }

  _roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  _drawOctagon(g, cx, cy, r) {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
  }

  _drawStar(g, cx, cy, rOuter, rInner, points) {
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? rOuter : rInner;
      const a = (i * Math.PI) / points - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
  }

  _drawGearPolygon(g, cx, cy, rOuter, rInner, teeth) {
    g.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.25;
      const a2 = a0 + step * 0.5;
      const a3 = a0 + step * 0.75;
      const pts = [
        [cx + Math.cos(a0) * rInner, cy + Math.sin(a0) * rInner],
        [cx + Math.cos(a1) * rOuter, cy + Math.sin(a1) * rOuter],
        [cx + Math.cos(a2) * rOuter, cy + Math.sin(a2) * rOuter],
        [cx + Math.cos(a3) * rInner, cy + Math.sin(a3) * rInner],
      ];
      if (i === 0) g.moveTo(pts[0][0], pts[0][1]);
      else g.lineTo(pts[0][0], pts[0][1]);
      g.lineTo(pts[1][0], pts[1][1]);
      g.lineTo(pts[2][0], pts[2][1]);
      g.lineTo(pts[3][0], pts[3][1]);
    }
    g.closePath();
  }

  _drawRatchetWheel(g, cx, cy, rOuter, rInner, teeth, dir) {
    g.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const aPeak = dir > 0 ? a0 + step * 0.72 : a0 + step * 0.28;
      const x0 = cx + Math.cos(a0) * rInner;
      const y0 = cy + Math.sin(a0) * rInner;
      const xp = cx + Math.cos(aPeak) * rOuter;
      const yp = cy + Math.sin(aPeak) * rOuter;
      if (i === 0) g.moveTo(x0, y0);
      else g.lineTo(x0, y0);
      g.lineTo(xp, yp);
    }
    g.closePath();
  }

  _drawCurvedArrowIcon(g, cx, cy, r, dir, color, lineWidth) {
    g.save();
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = lineWidth;
    g.lineCap = 'round';
    g.lineJoin = 'round';

    // CW (dir > 0): sweep clockwise over top from lower-left (+115°) to upper-right (-25°), pointing down-right
    // CCW (dir < 0): exact horizontal mirror sweeping counter-clockwise from lower-right (+65°) to upper-left (+205°), pointing down-left
    const startA = dir > 0 ? Math.PI * 0.64 : Math.PI * 0.36;
    const endA = dir > 0 ? -Math.PI * 0.14 : Math.PI * 1.14;

    g.beginPath();
    g.arc(cx, cy, r, startA, endA, dir < 0);
    g.stroke();

    // Bold forward-projecting triangular arrowhead rooted cleanly at endA
    const bx = cx + Math.cos(endA) * r;
    const by = cy + Math.sin(endA) * r;
    const fwdA = endA + dir * (Math.PI / 2 + 0.18);
    const headLen = Math.max(5.0, r * 0.98);
    const headHalfW = Math.max(3.3, r * 0.68);

    const cosF = Math.cos(fwdA);
    const sinF = Math.sin(fwdA);
    const perpX = -sinF * headHalfW;
    const perpY = cosF * headHalfW;

    const tipX = bx + cosF * (headLen * 0.78);
    const tipY = by + sinF * (headLen * 0.78);
    const backX = bx - cosF * (headLen * 0.24);
    const backY = by - sinF * (headLen * 0.24);

    g.beginPath();
    g.moveTo(tipX, tipY);
    g.lineTo(backX + perpX, backY + perpY);
    g.lineTo(backX - perpX, backY - perpY);
    g.closePath();
    g.fill();
    g.restore();
  }
}
