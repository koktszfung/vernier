/**
 * VERNIER — Main Interactive Game Controller
 * Connects the deterministic engine, horological canvas renderer, Web Audio synthesizer,
 * live BFS hint engine, keyboard/mouse/touch controls, Atlas UI, and progressive Field Guide.
 */
import {
  createLevelContext,
  cloneState,
  evaluateMove,
  isSolved,
  isPieceSolved,
  isPivotEngaged,
  solveBFS,
} from './engine.js';
import { CHAPTERS, LEVELS } from './levels.js';
import { VernierRenderer } from './renderer.js';
import { HorologyAudio } from './audio.js';

const STORAGE_KEY = 'vernier_horology_save_v1';

const INTRO_MECHANIC_BY_LEVEL = {
  '1-1': 'arbor',
  '2-1': 'ratchet',
  '3-1': 'vertex',
  '4-1': 'link',
  '4-3': 'link',
};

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
    this.selectionSource = null; // 'pointer' | 'touch' | 'keyboard' | 'hint' | null
    this.lastPointerPos = null;
    this.previewDir = null; // null | +1 (CW) | -1 (CCW) — isolated to focused control
    this.hintMove = null;
    this.statusToast = '';
    this.toastTimer = null;

    // Animation & wordless intro gleam state
    this.anim = null;
    this.solveCelebration = 0;
    this.solveStartTime = 0;
    this.introKind = null;
    this.introStartTime = 0;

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

  /**
   * Highest level index legitimately reached through sequential completion
   * (first unsolved plate in campaign order). Jumping ahead via the open Atlas
   * does NOT advance this frontier.
   */
  _getSequentialFrontierIdx() {
    for (let i = 0; i < LEVELS.length; i++) {
      if (!this.progress[LEVELS[i].id]?.solved) return i;
    }
    return LEVELS.length - 1;
  }

  _getInitialLevelIndex() {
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
    const hintBtn = q('#btn-hint');
    const hintWrap = q('.hint-wrap');
    hintBtn.addEventListener('click', () => {
      if (hintWrap) hintWrap.classList.add('popover-suppressed');
      hintBtn.blur();
      this.requestHint();
    });
    if (hintWrap) {
      hintWrap.addEventListener('pointerleave', () => {
        hintWrap.classList.remove('popover-suppressed');
      });
    }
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

  _syncPointerHover(x, y) {
    if (this.solved || !this.levelCtx || !this.state) {
      this.hoveredPivot = null;
      this.selectedPivot = null;
      this.previewDir = null;
      this.canvas.style.cursor = 'default';
      return;
    }

    const active = this.hoveredPivot ?? this.selectedPivot;
    const hit = this.renderer.hitTest(this.levelCtx, this.state, x, y, active);

    if (hit && hit.type === 'wing') {
      // Hovering a specific CW/CCW control isolates ONLY that direction's sweep preview
      this.hoveredPivot = hit.pivotIdx;
      this.previewDir = hit.turnDir;
      this.selectionSource = 'pointer';
      this.introKind = null;
      this.canvas.style.cursor = 'pointer';
    } else if (hit && hit.type === 'pivot') {
      const pv = this.levelCtx.pivots[hit.pivotIdx];
      const engaged = isPivotEngaged(this.levelCtx, this.state, hit.pivotIdx);
      if (this.selectedPivot !== null && this.selectedPivot !== hit.pivotIdx) {
        this.selectedPivot = null;
      }
      this.hoveredPivot = hit.pivotIdx;
      this.selectionSource = 'pointer';
      if (engaged) {
        this.introKind = null;
        this.canvas.style.cursor = 'pointer';
        // One-way ratchets only have a single legal direction; bidirectional pins wait for wing hover
        if (pv.dir === 'cw') this.previewDir = 1;
        else if (pv.dir === 'ccw') this.previewDir = -1;
        else this.previewDir = null;
      } else {
        this.selectedPivot = null;
        this.previewDir = null;
        this.canvas.style.cursor = 'default';
      }
    } else {
      // Cursor left the tile & all of its controls -> dismiss controls immediately!
      this.hoveredPivot = null;
      if (this.selectionSource !== 'keyboard' && this.selectionSource !== 'hint') {
        this.selectedPivot = null;
        this.selectionSource = null;
        this.previewDir = null;
      }
      this.canvas.style.cursor = 'default';
    }
  }

  _bindCanvasInput() {
    const getPos = (ev) => {
      const rect = this.canvas.getBoundingClientRect();
      return [ev.clientX - rect.left, ev.clientY - rect.top];
    };

    this.canvas.addEventListener('pointermove', (ev) => {
      if (ev.pointerType === 'touch') return;
      const [x, y] = getPos(ev);
      this.lastPointerPos = [x, y];
      if (this.anim) return;
      this._syncPointerHover(x, y);
    });

    this.canvas.addEventListener('pointerleave', (ev) => {
      if (ev.pointerType === 'touch') return;
      this.lastPointerPos = null;
      this.hoveredPivot = null;
      if (this.selectionSource !== 'keyboard' && this.selectionSource !== 'hint') {
        this.selectedPivot = null;
        this.selectionSource = null;
        this.previewDir = null;
      }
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
        this.selectionSource = 'pointer';
        this._attemptTurn(hit.pivotIdx, dir);
      }
    });

    this.canvas.addEventListener('pointerdown', (ev) => {
      if (ev.button === 2) return; // handled by contextmenu
      if (this.anim || this.solved) return;
      const [x, y] = getPos(ev);
      const isTouch = ev.pointerType === 'touch';
      if (!isTouch) this.lastPointerPos = [x, y];
      const active = this.hoveredPivot ?? this.selectedPivot;
      const hit = this.renderer.hitTest(this.levelCtx, this.state, x, y, active);

      if (!hit) {
        this.selectedPivot = null;
        this.hoveredPivot = null;
        this.selectionSource = null;
        this.previewDir = null;
        return;
      }

      this.introKind = null;

      if (hit.type === 'wing') {
        this.selectedPivot = hit.pivotIdx;
        this.previewDir = hit.turnDir;
        this.selectionSource = isTouch ? 'touch' : 'pointer';
        this._attemptTurn(hit.pivotIdx, hit.turnDir);
        return;
      }

      // Direct click/tap on a pivot
      const pv = this.levelCtx.pivots[hit.pivotIdx];
      const engaged = isPivotEngaged(this.levelCtx, this.state, hit.pivotIdx);
      if (!engaged) {
        this.selectedPivot = null;
        this.selectionSource = null;
        this.previewDir = null;
        this._showToast('No arm on that pin.');
        return;
      }

      this.selectionSource = isTouch ? 'touch' : 'pointer';

      if (pv.dir === 'cw') {
        this.selectedPivot = hit.pivotIdx;
        this._attemptTurn(hit.pivotIdx, 1);
      } else if (pv.dir === 'ccw') {
        this.selectedPivot = hit.pivotIdx;
        this._attemptTurn(hit.pivotIdx, -1);
      } else if (isTouch) {
        // Tap on touch opens the ↺ / ↻ wing handles clearly without guessing a direction
        this.selectedPivot = hit.pivotIdx;
        this.previewDir = null;
      } else {
        // Desktop click on bidirectional pin center pins the ↺ / ↻ wing controls cleanly
        this.selectedPivot = hit.pivotIdx;
        this.previewDir = null;
      }
    });
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (ev) => {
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
          this.selectionSource = 'keyboard';
          this._attemptTurn(pIdx, 1);
        }
      } else if (key === 'q' || key === 'arrowleft' || key === 'a') {
        if (this.solved) return;
        const pIdx = this._ensureActivePivot();
        if (pIdx !== null) {
          ev.preventDefault();
          this.previewDir = -1;
          this.selectionSource = 'keyboard';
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
      this.selectionSource = 'keyboard';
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
    const pv = this.levelCtx.pivots[next];
    this.selectedPivot = next;
    this.hoveredPivot = null;
    this.selectionSource = 'keyboard';
    this.previewDir = pv.dir === 'cw' ? 1 : pv.dir === 'ccw' ? -1 : null;
    this.introKind = null;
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
    this.selectionSource = null;
    this.previewDir = null;
    this.hintMove = null;
    this.solveCelebration = 0;
    this.introKind = INTRO_MECHANIC_BY_LEVEL[def.id] || null;
    this.introStartTime = performance.now();
    this._clearToast();
    const hintWrap = this.root.querySelector('.hint-wrap');
    if (hintWrap) hintWrap.classList.remove('popover-suppressed');
    const hintBtn = this.root.querySelector('#btn-hint');
    if (hintBtn && document.activeElement === hintBtn) hintBtn.blur();
    this._closeModals();
    this._resizeCanvas();
    this._updateHUD();
  }

  _resizeCanvas() {
    if (!this.levelCtx || !this.stageEl) return;
    const rect = this.stageEl.getBoundingClientRect();
    const availW = Math.max(300, rect.width - 16);
    const availH = Math.max(280, Math.min(window.innerHeight - 260, 540));
    this.renderer.resize(this.levelCtx, availW, availH);
  }

  _attemptTurn(pivotIdx, turnDir) {
    if (this.anim || this.solved) return;
    const res = evaluateMove(this.levelCtx, this.state, pivotIdx, turnDir);
    const pv = this.levelCtx.pivots[pivotIdx];

    if (res.ok) {
      const prevAligned = this.levelCtx.piecesMeta.filter(
        (m) => m.target && isPieceSolved(this.levelCtx, this.state, m.index)
      ).length;
      const nextAligned = this.levelCtx.piecesMeta.filter(
        (m) => m.target && isPieceSolved(this.levelCtx, res.nextState, m.index)
      ).length;

      this.history.push(cloneState(this.state));
      this.moves++;
      this.hintMove = null;
      this.introKind = null;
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
      this.audio.playBlocked(res.reason);
      if (res.reason === 'jammed') {
        this._showToast('Jammed — straddling both linked pins.');
      } else if (res.reason === 'ratchet') {
        this._showToast(pv.dir === 'cw' ? 'Ratchet turns ↻ only.' : 'Ratchet turns ↺ only.');
      } else if (res.reason === 'wall') {
        this._showToast('Blocked by stopper.');
      } else if (res.reason === 'bounds') {
        this._showToast('Blocked by case rim.');
      } else if (res.reason === 'piece' || res.reason === 'pair_collision') {
        this._showToast('Blocked by another arm.');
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
    if (this.lastPointerPos) {
      this._syncPointerHover(this.lastPointerPos[0], this.lastPointerPos[1]);
    }
    this._updateHUD();
  }

  resetLevel() {
    if (this.anim) return;
    const hadHintOrToast = Boolean(this.hintMove || this.statusToast);
    if (this.moves === 0 && !this.solved && !hadHintOrToast) return;
    this.state = cloneState(this.levelCtx.initialState);
    this.history = [];
    this.moves = 0;
    this.solved = false;
    this.solveCelebration = 0;
    this.hintMove = null;
    this.previewDir = null;
    this._clearToast();
    if (hadHintOrToast || this.moves > 0) this.audio.playUndo();
    if (this.lastPointerPos) {
      this._syncPointerHover(this.lastPointerPos[0], this.lastPointerPos[1]);
    } else if (this.selectionSource !== 'keyboard') {
      this.hoveredPivot = null;
      this.selectedPivot = null;
      this.selectionSource = null;
    }
    this._updateHUD();
  }

  /**
   * Live exact BFS hint from the player's current board configuration.
   */
  requestHint() {
    if (this.anim || this.solved) return;
    const res = solveBFS(this.levelCtx, this.state, 60000);
    if (res.solvable && res.solution && res.solution.length > 0) {
      const next = res.solution[0];
      this.hintMove = next;
      this.selectedPivot = next.pivotIdx;
      this.hoveredPivot = null;
      this.selectionSource = 'hint';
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
      this._showToast(`Hint: Turn the highlighted ${kindLabel} ${dirLabel}.`, 5200);
      this._updateHUD();
    } else if (!res.solvable) {
      this._showToast('Dead end — press Undo (Z) or Reset (R).', 4200);
    }
  }

  _showToast(msg, ms = 2400) {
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
      el.textContent = '';
    }
  }

  _onLevelSolved() {
    this.solved = true;
    this.solveStartTime = performance.now();
    this.hoveredPivot = null;
    this.selectedPivot = null;
    this.selectionSource = null;
    this.previewDir = null;
    this.hintMove = null;
    this._clearToast();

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
        const ease = 1 - Math.pow(1 - raw, 3);
        const snap = Math.sin(raw * Math.PI) * 0.024 * (1 - raw);
        this.anim.easedProgress = ease + snap;

        if (raw >= 1) {
          this.state = this.anim.nextState;
          this.anim = null;
          if (isSolved(this.levelCtx, this.state)) {
            this._onLevelSolved();
          } else {
            // Re-evaluate pointer immediately so moved-away cursors dismiss controls cleanly
            if (this.lastPointerPos) {
              this._syncPointerHover(this.lastPointerPos[0], this.lastPointerPos[1]);
            } else if (this.selectionSource === 'pointer') {
              this.hoveredPivot = null;
              this.selectedPivot = null;
              this.selectionSource = null;
              this.previewDir = null;
            }
            this._updateHUD();
          }
        }
      } else {
        const wave = Math.sin(raw * Math.PI);
        this.anim.easedProgress = wave * this.anim.peakT;
        if (raw >= 1) {
          this.anim = null;
          if (this.lastPointerPos) {
            this._syncPointerHover(this.lastPointerPos[0], this.lastPointerPos[1]);
          } else if (this.selectionSource === 'pointer') {
            this.hoveredPivot = null;
            this.selectedPivot = null;
            this.selectionSource = null;
            this.previewDir = null;
          }
        }
      }
    }

    if (this.solved) {
      this.solveCelebration = Math.min(1, (now - this.solveStartTime) / 1100);
    }

    let introHighlight = null;
    if (this.introKind && this.moves === 0 && !this.solved) {
      const age = now - this.introStartTime;
      if (age < 2800) {
        const alpha = age < 2000 ? 1 : Math.max(0, 1 - (age - 2000) / 800);
        introHighlight = { kind: this.introKind, alpha };
      } else {
        this.introKind = null;
      }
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
        introHighlight,
        time: now,
      });
    }
  }

  _updateHUD() {
    const q = (sel) => this.root.querySelector(sel);
    const ch = CHAPTERS.find((c) => c.id === this.levelCtx.chapter);

    // Header pill & clean title only
    q('#hud-chapter-badge').textContent = `${ch.roman} · ${this.levelCtx.id}`;
    q('#hud-level-name').textContent = this.levelCtx.name;

    // Progress summary count
    const solvedCount = LEVELS.filter((l) => this.progress[l.id]?.solved).length;
    q('#hud-progress-count').textContent = `${solvedCount}/${LEVELS.length}`;

    // Turn counter + Best & Optimal revealed only after first completion
    const rec = this.progress[this.levelCtx.id];
    const hasSolved = Boolean(rec?.solved);
    const isOptimalEarned = hasSolved && rec.bestMoves <= this.levelCtx.par;

    q('#hud-turns').textContent = String(this.moves);
    const solvedMetrics = q('#hud-solved-metrics');
    solvedMetrics.classList.toggle('revealed', hasSolved);
    if (hasSolved) {
      q('#hud-best').textContent = String(rec.bestMoves);
      q('#hud-par').textContent = String(this.levelCtx.par);
    }
    q('#hud-par-star').classList.toggle('earned', isOptimalEarned);

    // Free hover note popover on Hint button
    const noteEl = q('#hint-popover-note');
    const popEl = q('#hint-popover');
    if (noteEl && popEl) {
      noteEl.textContent = this.levelCtx.subtitle || '';
      popEl.classList.toggle('hidden', this.solved || !this.levelCtx.subtitle);
    }

    // Action button states
    q('#btn-undo').disabled = this.history.length === 0;
    q('#btn-reset').disabled = this.moves === 0 && !this.solved && !this.hintMove;
    q('#btn-hint').disabled = this.solved;
    q('#btn-prev').disabled = this.currentIdx === 0;
    q('#btn-next').disabled = this.currentIdx === LEVELS.length - 1;

    // Solve plaque
    const plaque = q('#solve-plaque');
    if (this.solved) {
      const exact = this.moves <= this.levelCtx.par;
      const isFinal = this.currentIdx === LEVELS.length - 1;
      const hasSlate = this.levelCtx.piecesMeta.some((m) => !m.target);
      q('#solve-kicker').textContent = isFinal
        ? 'GRAND COMPLICATION COMPLETE'
        : exact
        ? 'EXACT DETENT'
        : 'MECHANISM ALIGNED';
      const slateSuffix = hasSlate ? ' All recesses seated — slate can rest anywhere.' : '';
      q('#solve-detail').textContent = exact
        ? `Solved in exact optimal ${this.moves} turn${this.moves === 1 ? '' : 's'}.${slateSuffix}`
        : `Solved in ${this.moves} turns · Best ${rec.bestMoves} · Optimal ${this.levelCtx.par}.${slateSuffix}`;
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
      const modal = this.root.querySelector('#modal-atlas');
      modal.classList.add('open');
      const body = this.root.querySelector('#atlas-body');
      if (body) body.scrollTop = 0;
    } else if (which === 'guide') {
      this._renderGuide();
      const modal = this.root.querySelector('#modal-guide');
      modal.classList.add('open');
      const body = this.root.querySelector('#guide-body');
      if (body) body.scrollTop = 0;
    }
  }

  _closeModals() {
    this.root.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.remove('open'));
  }

  /**
   * Progress-based mechanism unlocking for the Field Guide.
   * The Atlas remains fully open for browsing/jumping, while Guide entries unlock ONLY
   * once reached sequentially via prior completions (0..frontier) OR by solving a plate
   * that uses that mechanism — never merely by peeking ahead in Atlas.
   */
  _getEncounteredMechanics() {
    const frontierIdx = this._getSequentialFrontierIdx();
    const seen = {
      arbor: true,
      jewel: false,
      ratchet: false,
      slate: false,
      crown: false,
      linkSame: false,
      linkCross: false,
    };

    const inspectLevel = (lvl) => {
      if (lvl.pieces.some((p) => p.jewelIndex != null)) seen.jewel = true;
      if (lvl.pieces.some((p) => p.color === 'slate' || !p.target)) seen.slate = true;
      if (lvl.pivots.some((p) => p.dir && p.dir !== 'both')) seen.ratchet = true;
      if (lvl.pivots.some((p) => p.kind === 'vertex')) seen.crown = true;
      const groups = new Map();
      for (const p of lvl.pivots) {
        if (p.linkGroup != null) {
          if (!groups.has(p.linkGroup)) groups.set(p.linkGroup, []);
          groups.get(p.linkGroup).push(p);
        }
      }
      for (const pins of groups.values()) {
        if (pins.length >= 2) {
          if (pins[0].linkSign !== pins[1].linkSign) seen.linkCross = true;
          else seen.linkSame = true;
        }
      }
    };

    for (let i = 0; i <= frontierIdx && i < LEVELS.length; i++) {
      inspectLevel(LEVELS[i]);
    }
    for (const lvl of LEVELS) {
      if (this.progress[lvl.id]?.solved) inspectLevel(lvl);
    }
    return seen;
  }

  _renderGuide() {
    const body = this.root.querySelector('#guide-body');
    const seen = this._getEncounteredMechanics();

    const entries = [
      {
        unlocked: true,
        title: 'Brass Pin & Recess',
        desc: 'Turns resting enamel arms 90° along a clear circular arc into carved brass cavities.',
        svg: `<svg width="26" height="26" viewBox="0 0 28 28">
          <circle cx="14" cy="14" r="9" fill="#C59E52" stroke="#7D5E26" stroke-width="1.6"/>
          <line x1="9" y1="14" x2="19" y2="14" stroke="#7D5E26" stroke-width="2" stroke-linecap="round"/>
        </svg>`,
      },
      {
        unlocked: seen.jewel,
        title: 'Keystone Star Socket',
        desc: 'Seat the gold 8-point star jewel directly over its beaded circular star well.',
        svg: `<svg width="26" height="26" viewBox="0 0 28 28">
          <circle cx="14" cy="14" r="9.5" fill="#7D5E26" stroke="#E8CC88" stroke-width="1.4"/>
          <polygon points="14,7 15.7,12 21,14 15.7,16 14,21 12.3,16 7,14 12.3,12" fill="#FFE8A3"/>
        </svg>`,
      },
      {
        unlocked: seen.ratchet,
        title: 'Ratchet (↻ / ↺)',
        desc: 'Serrated escapement pin — turns in its engraved direction only.',
        svg: `<svg width="26" height="26" viewBox="0 0 28 28">
          <circle cx="14" cy="14" r="10" fill="#B8643E" stroke="#6E351B" stroke-width="1.6"/>
          <path d="M11.6 18.8 A5.4 5.4 0 1 1 18.8 11.7" fill="none" stroke="#FFF" stroke-width="2" stroke-linecap="round"/>
          <polygon points="21.4,15.6 21.1,9.5 15.8,12.8" fill="#FFF"/>
        </svg>`,
      },
      {
        unlocked: seen.slate,
        title: 'Slate Counterweight',
        desc: 'Heavy matte chamfered bar with no recess — swing aside and leave anywhere.',
        svg: `<svg width="26" height="26" viewBox="0 0 28 28">
          <polygon points="9,5 19,5 23,9 23,19 19,23 9,23 5,19 5,9" fill="#4E535C" stroke="#2A2D34" stroke-width="1.8"/>
          <polygon points="11.5,12 16.5,12 18,18.5 10,18.5" fill="rgba(220,226,236,0.35)" stroke="rgba(220,226,236,0.8)" stroke-width="1.3"/>
          <circle cx="14" cy="9.7" r="1.7" fill="none" stroke="rgba(220,226,236,0.8)" stroke-width="1.3"/>
        </svg>`,
      },
      {
        unlocked: seen.crown,
        title: 'Vertex Crown',
        desc: 'Corner gear that flips checkerboard parity and turns all touching arms together.',
        svg: `<svg width="26" height="26" viewBox="0 0 28 28">
          <line x1="6" y1="6" x2="22" y2="22" stroke="#C59E52" stroke-width="2.4" stroke-linecap="round"/>
          <line x1="22" y1="6" x2="6" y2="22" stroke="#C59E52" stroke-width="2.4" stroke-linecap="round"/>
          <polygon points="14,5 17,9 22,10 19,14 22,18 17,19 14,23 11,19 6,18 9,14 6,10 11,9" fill="#E8CC88" stroke="#7D5E26" stroke-width="1.4"/>
          <circle cx="14" cy="14" r="3.2" fill="#FAF6EE" stroke="#7D5E26" stroke-width="1.2"/>
        </svg>`,
      },
      {
        unlocked: seen.linkSame || seen.linkCross,
        title: seen.linkCross ? 'Linked Pins (= / ×)' : 'Parallel Link (=)',
        desc: seen.linkCross
          ? 'Turn pairs in unison (=) or opposite (×) for mid-air passes. Straddling jams.'
          : 'Turns linked pins in unison (=). One arm straddling both pins jams the pair.',
        svg: seen.linkCross
          ? `<svg width="26" height="26" viewBox="0 0 28 28">
              <line x1="5" y1="12" x2="23" y2="12" stroke="#C59E52" stroke-width="2"/>
              <line x1="5" y1="16" x2="23" y2="16" stroke="#C59E52" stroke-width="2"/>
              <circle cx="14" cy="14" r="5.5" fill="#FAF6EE" stroke="#B8643E" stroke-width="1.6"/>
              <path d="M11.8 11.8 L16.2 16.2 M16.2 11.8 L11.8 16.2" stroke="#6E351B" stroke-width="1.5"/>
            </svg>`
          : `<svg width="26" height="26" viewBox="0 0 28 28">
              <line x1="5" y1="12" x2="23" y2="12" stroke="#C59E52" stroke-width="2"/>
              <line x1="5" y1="16" x2="23" y2="16" stroke="#C59E52" stroke-width="2"/>
              <circle cx="14" cy="14" r="5.5" fill="#FAF6EE" stroke="#A67E33" stroke-width="1.6"/>
              <path d="M11 12.6 L17 12.6 M11 15.4 L17 15.4" stroke="#7D5E26" stroke-width="1.5"/>
            </svg>`,
      },
    ];

    const unlockedItems = entries.filter((e) => e.unlocked);
    const remainingCount = entries.length - unlockedItems.length;

    const subEl = this.root.querySelector('#guide-sub');
    if (subEl) {
      subEl.textContent =
        remainingCount > 0
          ? `${unlockedItems.length} of ${entries.length} mechanisms unlocked by progress`
          : 'All mechanisms unlocked';
    }

    const cardsHtml = unlockedItems
      .map(
        (item) => `
          <div class="guide-item">
            <div class="guide-icon">${item.svg}</div>
            <div>
              <h3>${item.title}</h3>
              <p>${item.desc}</p>
            </div>
          </div>`
      )
      .join('');

    const lockedHtml =
      remainingCount > 0
        ? `<div class="guide-locked">${remainingCount} further mechanism${remainingCount === 1 ? '' : 's'} unlock${remainingCount === 1 ? 's' : ''} as you solve earlier plates.</div>`
        : '';

    body.innerHTML = `
      <div class="guide-list${unlockedItems.length === 1 ? ' single' : ''}">${cardsHtml}</div>
      ${lockedHtml}
      <div class="guide-footnote">
        <strong>Controls:</strong> Hover pin to reveal ↺ / ↻ wings, hover a wing to preview its swept footprint, click to turn (right-click ↺) · <strong>Tab + Q / E</strong> keyboard · <strong>Z</strong> Undo · <strong>R</strong> Reset · Hover <strong>Hint</strong> for a free note, or press <strong>H</strong> for the exact next turn.
        <div class="guide-footnote-sep"></div>
        <strong>System &amp; Credits:</strong> Building on the rotating-polyomino puzzle tradition (such as <em>Flipart</em>), <strong>VERNIER</strong> combines fixed board pins, continuous arc-sweep collision, exact star-jewel recesses, one-way ratchets, parity-flipping Vertex Crowns, coupled linkages with straddle jams, and targetless slate counterweights. Engineered by <strong>Antigravity</strong> (Google DeepMind) · Playtesting, UX critique &amp; pacing feedback by <strong>koktszfung</strong>.
      </div>
    `;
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
          <div class="atlas-tile-par">${rec?.solved ? `best ${rec.bestMoves} · opt ${lvl.par}` : '—'}</div>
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
