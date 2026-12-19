/**
 * VERNIER — Main Interactive Game Controller
 * Connects the deterministic engine, horological canvas renderer, Web Audio synthesizer,
 * live BFS hint/deadlock engine, keyboard/mouse/touch controls, and Atlas UI.
 */
import {
  createLevelContext,
  cloneState,
  evaluateMove,
  isSolved,
  isPieceSolved,
  isPivotEngaged,
  buildOccupancyMap,
  solveBFS,
} from './engine.js';
import { CHAPTERS, LEVELS } from './levels.js';
import { VernierRenderer } from './renderer.js';
import { HorologyAudio } from './audio.js';

const STORAGE_KEY = 'vernier_horology_save_v1';

export class VernierApp {
  constructor(rootEl) {
    this.root = rootEl;
    this.canvas = rootEl.querySelector('#vernier-canvas');
    this.stageEl = rootEl.querySelector('#board-stage');
    this.renderer = new VernierRenderer(this.canvas);
    this.audio = new HorologyAudio();

    // Persistence (safe for sandboxed iframes)
    this.progress = this._loadProgress(); // { [levelId]: { solved: true, bestMoves: n } }
    this.currentIdx = this._getInitialLevelIndex();

    // Runtime play state
    this.levelCtx = null;
    this.state = null;
    this.history = [];
    this.moves = 0;
    this.solved = false;

    // Interactive pointer / selection state
    this.hoveredPivot = null;
    this.selectedPivot = null;
    this.previewDir = 1; // +1 CW, -1 CCW
    this.hintMove = null;
    this.statusToast = '';
    this.toastTimer = null;

    // Animation state
    this.anim = null; // { type: 'turn'|'blocked', startTime, duration, rotations, nextState, blockedAt, rawProgress, easedProgress }
    this.solveCelebration = 0;
    this.solveStartTime = 0;

    // Theme detection (honors host theme + manual toggle)
    this.manualTheme = null;
    this._syncTheme();

    this._bindDOM();
    this._bindCanvasInput();
    this._bindKeyboard();
    this._loadLevel(this.currentIdx);

    // Responsive resize observer
    this._onResize = () => this._resizeCanvas();
    window.addEventListener('resize', this._onResize);
    window.addEventListener('themechange', () => {
      if (!this.manualTheme) this._syncTheme();
    });

    // Main RAF loop
    this._raf = (now) => {
      this._tick(now);
      requestAnimationFrame(this._raf);
    };
    requestAnimationFrame(this._raf);
  }

  _loadProgress() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  _saveProgress() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
    } catch {
      // Ignore in restricted storage environments
    }
  }

  _getInitialLevelIndex() {
    // Resume at first unsolved level, or 0 if all solved
    for (let i = 0; i < LEVELS.length; i++) {
      if (!this.progress[LEVELS[i].id]?.solved) return i;
    }
    return 0;
  }

  _syncTheme() {
    let dark = false;
    if (this.manualTheme) {
      dark = this.manualTheme === 'dark';
    } else {
      const docEl = document.documentElement;
      if (docEl.classList.contains('dark')) dark = true;
      else if (docEl.classList.contains('light')) dark = false;
      else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        // Default to sunlit Ivory Atelier unless host explicitly sets dark class
        dark = false;
      }
    }
    const mode = dark ? 'dark' : 'light';
    this.root.setAttribute('data-theme', mode);
    this.renderer.setTheme(mode);
    const btn = this.root.querySelector('#btn-theme');
    if (btn) {
      btn.setAttribute('aria-label', dark ? 'Switch to Ivory Atelier theme' : 'Switch to Obsidian Nocturne theme');
      btn.title = dark ? 'Ivory Atelier Theme' : 'Obsidian Nocturne Theme';
      btn.innerHTML = dark ? this._iconSun() : this._iconMoon();
    }
  }

  _bindDOM() {
    const q = (sel) => this.root.querySelector(sel);

    q('#btn-atlas').addEventListener('click', () => this._openModal('atlas'));
    q('#btn-guide').addEventListener('click', () => this._openModal('guide'));
    q('#btn-theme').addEventListener('click', () => {
      const curr = this.root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      this.manualTheme = curr === 'dark' ? 'light' : 'dark';
      this._syncTheme();
    });
    q('#btn-mute').addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      const btn = q('#btn-mute');
      btn.innerHTML = muted ? this._iconMuted() : this._iconSound();
      btn.setAttribute('aria-pressed', String(muted));
      btn.title = muted ? 'Unmute Audio' : 'Mute Audio';
    });

    q('#btn-undo').addEventListener('click', () => this.undo());
    q('#btn-reset').addEventListener('click', () => this.resetLevel());
    q('#btn-hint').addEventListener('click', () => this.requestHint());
    q('#btn-prev').addEventListener('click', () => {
      if (this.currentIdx > 0) this._loadLevel(this.currentIdx - 1);
    });
    q('#btn-next').addEventListener('click', () => {
      if (this.currentIdx < LEVELS.length - 1) this._loadLevel(this.currentIdx + 1);
    });

    q('#btn-solve-next').addEventListener('click', () => {
      if (this.currentIdx < LEVELS.length - 1) {
        this._loadLevel(this.currentIdx + 1);
      } else {
        this._openModal('atlas');
      }
    });
    q('#btn-solve-replay').addEventListener('click', () => this.resetLevel());

    // Close modals on backdrop or close buttons
    this.root.querySelectorAll('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', () => this._closeModals());
    });
    this.root.querySelectorAll('.modal-backdrop').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target === el) this._closeModals();
      });
    });
  }

  _bindCanvasInput() {
    const getPos = (ev) => {
      const rect = this.canvas.getBoundingClientRect();
      return [ev.clientX - rect.left, ev.clientY - rect.top];
    };

    this.canvas.addEventListener('pointermove', (ev) => {
      if (this.anim) return;
      const [x, y] = getPos(ev);
      const active = this.hoveredPivot ?? this.selectedPivot;
      const hit = this.renderer.hitTest(this.levelCtx, this.state, x, y, active);

      if (hit && hit.type === 'wing') {
        this.hoveredPivot = hit.pivotIdx;
        this.previewDir = hit.turnDir;
        this.canvas.style.cursor = 'pointer';
      } else if (hit && hit.type === 'pivot') {
        const pv = this.levelCtx.pivots[hit.pivotIdx];
        const engaged = isPivotEngaged(this.levelCtx, this.state, hit.pivotIdx);
        this.hoveredPivot = hit.pivotIdx;
        if (engaged) {
          this.canvas.style.cursor = 'pointer';
          if (pv.dir === 'cw') this.previewDir = 1;
          else if (pv.dir === 'ccw') this.previewDir = -1;
          else {
            // Subtle side-bias preview: pointer left of pin -> CCW, right -> CW
            const [px] = this.renderer.gridToScreen(pv.px, pv.py);
            this.previewDir = x < px - 6 ? -1 : 1;
          }
        } else {
          this.canvas.style.cursor = 'default';
        }
      } else {
        this.hoveredPivot = null;
        this.canvas.style.cursor = 'default';
      }
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.hoveredPivot = null;
      this.canvas.style.cursor = 'default';
    });

    // Right click turns CCW immediately on any engaged pivot
    this.canvas.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      if (this.anim || this.solved) return;
      const [x, y] = getPos(ev);
      const hit = this.renderer.hitTest(
        this.levelCtx,
        this.state,
        x,
        y,
        this.hoveredPivot ?? this.selectedPivot
      );
      if (hit) {
        const pv = this.levelCtx.pivots[hit.pivotIdx];
        const dir = pv.dir === 'cw' ? 1 : -1;
        this._attemptTurn(hit.pivotIdx, dir);
      }
    });

    this.canvas.addEventListener('pointerdown', (ev) => {
      if (ev.button === 2) return; // handled by contextmenu
      if (this.anim || this.solved) return;
      const [x, y] = getPos(ev);
      const isTouch = ev.pointerType === 'touch';
      const active = this.hoveredPivot ?? this.selectedPivot;
      const hit = this.renderer.hitTest(this.levelCtx, this.state, x, y, active);

      if (!hit) {
        this.selectedPivot = null;
        return;
      }

      if (hit.type === 'wing') {
        this.selectedPivot = hit.pivotIdx;
        this._attemptTurn(hit.pivotIdx, hit.turnDir);
        return;
      }

      // Direct click/tap on a pivot
      const pv = this.levelCtx.pivots[hit.pivotIdx];
      const engaged = isPivotEngaged(this.levelCtx, this.state, hit.pivotIdx);
      if (!engaged) {
        this.selectedPivot = null;
        this._showToast('No piece is resting on that pin.');
        return;
      }

      if (pv.dir === 'cw') {
        this.selectedPivot = hit.pivotIdx;
        this._attemptTurn(hit.pivotIdx, 1);
      } else if (pv.dir === 'ccw') {
        this.selectedPivot = hit.pivotIdx;
        this._attemptTurn(hit.pivotIdx, -1);
      } else if (isTouch && this.selectedPivot !== hit.pivotIdx) {
        // First tap on touch opens the ↺ / ↻ wing handles clearly
        this.selectedPivot = hit.pivotIdx;
        this.previewDir = 1;
      } else {
        // Desktop click on bidirectional pin: uses side-bias / CW default
        this.selectedPivot = hit.pivotIdx;
        this._attemptTurn(hit.pivotIdx, this.previewDir || 1);
      }
    });
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (ev) => {
      // Ignore if modal is open except Escape
      const modalOpen = Boolean(this.root.querySelector('.modal-backdrop.open'));
      if (modalOpen) {
        if (ev.key === 'Escape') this._closeModals();
        return;
      }

      const key = ev.key.toLowerCase();
      if (key === 'z' || (key === 'backspace' && !ev.metaKey)) {
        ev.preventDefault();
        this.undo();
      } else if (key === 'r') {
        ev.preventDefault();
        this.resetLevel();
      } else if (key === 'h') {
        ev.preventDefault();
        this.requestHint();
      } else if (key === '[') {
        if (this.currentIdx > 0) this._loadLevel(this.currentIdx - 1);
      } else if (key === ']') {
        if (this.currentIdx < LEVELS.length - 1) this._loadLevel(this.currentIdx + 1);
      } else if (key === 'tab') {
        ev.preventDefault();
        this._cycleSelectedPivot(ev.shiftKey ? -1 : 1);
      } else if (key === 'e' || key === 'arrowright' || key === 'd') {
        if (this.solved) return;
        const pIdx = this._ensureActivePivot();
        if (pIdx !== null) {
          ev.preventDefault();
          this.previewDir = 1;
          this._attemptTurn(pIdx, 1);
        }
      } else if (key === 'q' || key === 'arrowleft' || key === 'a') {
        if (this.solved) return;
        const pIdx = this._ensureActivePivot();
        if (pIdx !== null) {
          ev.preventDefault();
          this.previewDir = -1;
          this._attemptTurn(pIdx, -1);
        }
      } else if ((key === 'enter' || key === ' ') && this.solved) {
        ev.preventDefault();
        if (this.currentIdx < LEVELS.length - 1) this._loadLevel(this.currentIdx + 1);
      }
    });
  }

  _ensureActivePivot() {
    const cur = this.selectedPivot ?? this.hoveredPivot;
    if (cur !== null && isPivotEngaged(this.levelCtx, this.state, cur)) return cur;
    const engaged = this.levelCtx.pivots.find((p) =>
      isPivotEngaged(this.levelCtx, this.state, p.index)
    );
    if (engaged) {
      this.selectedPivot = engaged.index;
      return engaged.index;
    }
    return null;
  }

  _cycleSelectedPivot(delta) {
    const engaged = this.levelCtx.pivots
      .filter((p) => isPivotEngaged(this.levelCtx, this.state, p.index))
      .map((p) => p.index);
    if (!engaged.length) return;
    const cur = this.selectedPivot ?? this.hoveredPivot;
    const pos = engaged.indexOf(cur);
    const next = engaged[(pos + delta + engaged.length) % engaged.length];
    this.selectedPivot = next;
    this.hoveredPivot = null;
  }

  _loadLevel(index) {
    this.currentIdx = Math.max(0, Math.min(LEVELS.length - 1, index));
    const def = LEVELS[this.currentIdx];
    this.levelCtx = createLevelContext(def);
    this.state = cloneState(this.levelCtx.initialState);
    this.history = [];
    this.moves = 0;
    this.solved = false;
    this.anim = null;
    this.hoveredPivot = null;
    this.selectedPivot = null;
    this.previewDir = 1;
    this.hintMove = null;
    this.solveCelebration = 0;
    this._clearToast();
    this._closeModals();
    this._resizeCanvas();
    this._updateHUD();
  }

  _resizeCanvas() {
    if (!this.levelCtx || !this.stageEl) return;
    const rect = this.stageEl.getBoundingClientRect();
    const availW = Math.max(300, rect.width - 16);
    const availH = Math.max(300, Math.min(window.innerHeight - 250, 560));
    this.renderer.resize(this.levelCtx, availW, availH);
  }

  _attemptTurn(pivotIdx, turnDir) {
    if (this.anim || this.solved) return;
    const res = evaluateMove(this.levelCtx, this.state, pivotIdx, turnDir);
    const pv = this.levelCtx.pivots[pivotIdx];

    if (res.ok) {
      // Check if any piece newly aligns on its target after this move
      const prevAligned = this.levelCtx.piecesMeta.filter(
        (m) => m.target && isPieceSolved(this.levelCtx, this.state, m.index)
      ).length;
      const nextAligned = this.levelCtx.piecesMeta.filter(
        (m) => m.target && isPieceSolved(this.levelCtx, res.nextState, m.index)
      ).length;

      this.history.push(cloneState(this.state));
      this.moves++;
      this.hintMove = null;
      this._clearToast();

      this.audio.playTurn({
        kind: pv.kind,
        isRatchet: pv.dir !== 'both',
        isLinked: pv.linkGroup !== null,
        turnDir,
      });

      const willSolve = isSolved(this.levelCtx, res.nextState);
      if (willSolve) {
        this.audio.playSolve();
      } else if (nextAligned > prevAligned) {
        this.audio.playPieceAlign();
      }

      this.anim = {
        type: 'turn',
        startTime: performance.now(),
        duration: 215,
        rotations: res.rotations,
        nextState: res.nextState,
        rawProgress: 0,
        easedProgress: 0,
      };
      this._updateHUD();
    } else {
      // Tactile blocked feedback
      this.audio.playBlocked(res.reason);
      if (res.reason === 'jammed') {
        this._showToast('Jammed — one piece straddles both linked pins.');
      } else if (res.reason === 'ratchet') {
        this._showToast(
          pv.dir === 'cw'
            ? 'Ratchet locked — turns clockwise (↻) only.'
            : 'Ratchet locked — turns counter-clockwise (↺) only.'
        );
      } else if (res.reason === 'wall') {
        this._showToast('Sweep blocked by a stopper.');
      } else if (res.reason === 'bounds') {
        this._showToast('Sweep blocked by the watch case rim.');
      } else if (res.reason === 'piece' || res.reason === 'pair_collision') {
        this._showToast('Sweep blocked by another arm.');
      }

      if (res.rotations && res.rotations.length > 0) {
        this.anim = {
          type: 'blocked',
          startTime: performance.now(),
          duration: 230,
          rotations: res.rotations,
          blockedAt: res.blockedAt,
          peakT: Math.max(0.08, Math.min(res.blockedAt?.t ?? 0.25, 0.34)),
          rawProgress: 0,
          easedProgress: 0,
        };
      }
    }
  }

  undo() {
    if (this.anim || this.history.length === 0) return;
    this.state = this.history.pop();
    this.moves = Math.max(0, this.moves - 1);
    this.solved = false;
    this.solveCelebration = 0;
    this.hintMove = null;
    this._clearToast();
    this.audio.playUndo();
    this._updateHUD();
  }

  resetLevel() {
    if (this.anim) return;
    if (this.moves === 0 && !this.solved) return;
    this.state = cloneState(this.levelCtx.initialState);
    this.history = [];
    this.moves = 0;
    this.solved = false;
    this.solveCelebration = 0;
    this.hintMove = null;
    this._clearToast();
    this.audio.playUndo();
    this._updateHUD();
  }

  /**
   * Live exact BFS hint from the player's CURRENT board configuration!
   */
  requestHint() {
    if (this.anim || this.solved) return;
    const res = solveBFS(this.levelCtx, this.state, 60000);
    if (res.solvable && res.solution && res.solution.length > 0) {
      const next = res.solution[0];
      this.hintMove = next;
      this.selectedPivot = next.pivotIdx;
      this.hoveredPivot = null;
      this.previewDir = next.turnDir;
      const pv = this.levelCtx.pivots[next.pivotIdx];
      const kindLabel =
        pv.kind === 'vertex'
          ? 'crown'
          : pv.linkGroup !== null
          ? 'linked pin'
          : pv.dir !== 'both'
          ? 'ratchet'
          : 'pin';
      const dirLabel = next.turnDir === 1 ? 'clockwise (↻)' : 'counter-clockwise (↺)';
      this._showToast(
        `Hint (${res.optimalMoves} turn${res.optimalMoves === 1 ? '' : 's'} to solve): Turn the highlighted ${kindLabel} ${dirLabel}.`,
        6000
      );
    } else if (!res.solvable) {
      this._showToast('No path from this state — press Undo (Z) or Reset (R).', 4500);
    }
  }

  _showToast(msg, ms = 2600) {
    this.statusToast = msg;
    const el = this.root.querySelector('#status-toast');
    if (el) {
      el.textContent = msg;
      el.classList.add('visible');
    }
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this._clearToast(), ms);
  }

  _clearToast() {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = null;
    this.statusToast = '';
    const el = this.root.querySelector('#status-toast');
    if (el) {
      el.classList.remove('visible');
    }
  }

  _onLevelSolved() {
    this.solved = true;
    this.solveStartTime = performance.now();
    this.hoveredPivot = null;
    this.selectedPivot = null;
    this.hintMove = null;

    const id = this.levelCtx.id;
    const prev = this.progress[id];
    const bestMoves = prev ? Math.min(prev.bestMoves, this.moves) : this.moves;
    this.progress[id] = { solved: true, bestMoves };
    this._saveProgress();
    this._updateHUD();
  }

  _tick(now) {
    if (this.anim) {
      const elapsed = now - this.anim.startTime;
      const raw = Math.min(1, elapsed / this.anim.duration);
      this.anim.rawProgress = raw;

      if (this.anim.type === 'turn') {
        // Silky cubic ease-out with crisp watch-detent micro-overshoot
        const ease = 1 - Math.pow(1 - raw, 3);
        const snap = Math.sin(raw * Math.PI) * 0.024 * (1 - raw);
        this.anim.easedProgress = ease + snap;

        if (raw >= 1) {
          this.state = this.anim.nextState;
          this.anim = null;
          if (isSolved(this.levelCtx, this.state)) {
            this._onLevelSolved();
          } else {
            this._updateHUD();
          }
        }
      } else {
        // Blocked physical recoil arc (0 -> peakT -> 0)
        const wave = Math.sin(raw * Math.PI);
        this.anim.easedProgress = wave * this.anim.peakT;
        if (raw >= 1) {
          this.anim = null;
        }
      }
    }

    if (this.solved) {
      this.solveCelebration = Math.min(1, (now - this.solveStartTime) / 1100);
    }

    if (this.levelCtx && this.state) {
      this.renderer.render({
        levelCtx: this.levelCtx,
        state: this.state,
        anim: this.anim,
        hoveredPivot: this.hoveredPivot,
        selectedPivot: this.selectedPivot,
        previewDir: this.previewDir,
        hintMove: this.hintMove,
        solveCelebration: this.solveCelebration,
        time: now,
      });
    }
  }

  _updateHUD() {
    const q = (sel) => this.root.querySelector(sel);
    const ch = CHAPTERS.find((c) => c.id === this.levelCtx.chapter);

    // Header pill
    q('#hud-chapter-badge').textContent = `${ch.roman} · ${this.levelCtx.id}`;
    q('#hud-level-name').textContent = this.levelCtx.name;
    q('#hud-subtitle').textContent = this.levelCtx.subtitle;

    // Progress summary count
    const solvedCount = LEVELS.filter((l) => this.progress[l.id]?.solved).length;
    q('#hud-progress-count').textContent = `${solvedCount}/${LEVELS.length}`;

    // Turn counter & exact par badge
    const best = this.progress[this.levelCtx.id];
    const isOptimalEarned = best && best.bestMoves <= this.levelCtx.par;
    q('#hud-turns').textContent = String(this.moves);
    q('#hud-par').textContent = String(this.levelCtx.par);
    const starEl = q('#hud-par-star');
    starEl.classList.toggle('earned', Boolean(isOptimalEarned));

    // Action button states
    q('#btn-undo').disabled = this.history.length === 0;
    q('#btn-reset').disabled = this.moves === 0 && !this.solved;
    q('#btn-hint').disabled = this.solved;
    q('#btn-prev').disabled = this.currentIdx === 0;
    q('#btn-next').disabled = this.currentIdx === LEVELS.length - 1;

    // Solve plaque
    const plaque = q('#solve-plaque');
    if (this.solved) {
      const exact = this.moves <= this.levelCtx.par;
      const isFinal = this.currentIdx === LEVELS.length - 1;
      q('#solve-kicker').textContent = isFinal
        ? 'GRAND COMPLICATION COMPLETE'
        : exact
        ? 'EXACT DETENT'
        : 'MECHANISM ALIGNED';
      q('#solve-detail').textContent = exact
        ? `Solved in exact optimal ${this.moves} turn${this.moves === 1 ? '' : 's'}.`
        : `Solved in ${this.moves} turns (optimal is ${this.levelCtx.par}).`;
      q('#btn-solve-next').textContent = isFinal ? 'View Atlas' : 'Next Plate →';
      plaque.classList.add('visible');
    } else {
      plaque.classList.remove('visible');
    }
  }

  _openModal(which) {
    this._closeModals();
    if (which === 'atlas') {
      this._renderAtlas();
      this.root.querySelector('#modal-atlas').classList.add('open');
    } else if (which === 'guide') {
      this.root.querySelector('#modal-guide').classList.add('open');
    }
  }

  _closeModals() {
    this.root.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.remove('open'));
  }

  _renderAtlas() {
    const body = this.root.querySelector('#atlas-body');
    const solvedTotal = LEVELS.filter((l) => this.progress[l.id]?.solved).length;
    const optimalTotal = LEVELS.filter(
      (l) => this.progress[l.id]?.solved && this.progress[l.id].bestMoves <= l.par
    ).length;

    const summaryEl = this.root.querySelector('#atlas-summary');
    summaryEl.textContent = `${solvedTotal} / ${LEVELS.length} Aligned · ${optimalTotal} Exact Detent ★`;

    body.innerHTML = '';
    for (const ch of CHAPTERS) {
      const sec = document.createElement('section');
      sec.className = 'atlas-chapter';

      const head = document.createElement('div');
      head.className = 'atlas-chapter-head';
      head.innerHTML = `
        <div class="atlas-chapter-title">
          <span class="atlas-roman">${ch.roman}</span>
          <span>${ch.name}</span>
        </div>
        <p class="atlas-tagline">${ch.tagline}</p>
      `;
      sec.appendChild(head);

      const grid = document.createElement('div');
      grid.className = 'atlas-grid';

      const chLevels = LEVELS.filter((l) => l.chapter === ch.id);
      for (const lvl of chLevels) {
        const globalIdx = LEVELS.findIndex((x) => x.id === lvl.id);
        const rec = this.progress[lvl.id];
        const isCurrent = globalIdx === this.currentIdx;
        const isOpt = rec?.solved && rec.bestMoves <= lvl.par;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className =
          'atlas-tile' +
          (isCurrent ? ' current' : '') +
          (isOpt ? ' optimal' : rec?.solved ? ' solved' : '');
        btn.innerHTML = `
          <div class="atlas-tile-top">
            <span class="atlas-tile-id">${lvl.id}</span>
            <span class="atlas-tile-mark">${isOpt ? '★' : rec?.solved ? '✓' : '·'}</span>
          </div>
          <div class="atlas-tile-name">${lvl.name}</div>
          <div class="atlas-tile-par">${rec?.solved ? `${rec.bestMoves}/${lvl.par}` : `par ${lvl.par}`}</div>
        `;
        btn.addEventListener('click', () => this._loadLevel(globalIdx));
        grid.appendChild(btn);
      }

      sec.appendChild(grid);
      body.appendChild(sec);
    }
  }

  _iconSun() {
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';
  }
  _iconMoon() {
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  }
  _iconSound() {
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  }
  _iconMuted() {
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
  }
}
