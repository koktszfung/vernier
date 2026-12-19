# VERNIER

> **Credits:** **VERNIER** was designed, engineered, mathematically verified, illustrated, scored, and built by **[Antigravity](https://antigravity.google/)** (Google DeepMind's agentic AI coding assistant), with playtesting, UX critique, and puzzle-pacing feedback by **koktszfung**.

**Play Live:** https://vernier-game.cloud.run

**VERNIER** is a 100% deterministic horological pivot-linkage puzzle game with exact optimal solutions — no timers, no score chasing, and no randomness.

---

## Design Lineage & Original System

Rotating polyomino pieces around pins has well-known precedent in puzzle games (notably *Flipart*). **VERNIER** does not claim to invent the pivot-polyomino verb from scratch; its contribution is an original integrated mechanical system built from the interaction of seven horological rules:

1. **Fixed Board Pins Pieces Travel Between:** Enamel arms are not permanently bound to a single pivot — they hand off across stationary brass pins embedded in the watch plate.
2. **Continuous Circular Sweep Collision (`COLLISION_HALF_BOX = 0.45`, `16` arc sub-steps):** A 90° rotation succeeds only when the entire swept arc clears board boundaries, octagonal ebony stoppers, and stationary arms. Sleek capsule enamel arms (`halfW = 0.275`), chamfered matte slate counterweights (`halfW = 0.268`), and single-direction swept-footprint previews align seen geometry with engine collision across every optimal move.
3. **Carved Brass Recesses & Keystone Star Jewels:** Target enamel arms seat into milled brass cavities on the watch plate, and gold 8-point Keystone Jewels must align directly over their beaded circular star sockets.
4. **One-Way Escapement Ratchets:** Serrated copper (`↻`) and blued-steel (`↺`) gears rotate in one engraved direction only.
5. **Checkerboard Parity & Vertex Crowns:**
   - Rotating around an integer **Cell Pin** strictly preserves every tile's checkerboard parity, `(r + c) mod 2`.
   - Rotating around a half-integer **Vertex Crown** perched on a grid corner strictly *inverts* parity — and rigidly couples up to four touching arms into a single turning assembly.
6. **Coupled Linkages (`=` / `×`) & Straddle Jams:**
   - **Gold Parallel Rails (`=`):** Turn two linked pins in the same direction simultaneously.
   - **Copper Cross-Links (`×`):** Counter-rotate two linked pins in lockstep, enabling simultaneous mid-air scissor passes impossible one move at a time.
   - **Straddle Jam:** A single arm covering both ends of a linked conduit locks the pair until pivoted off.
7. **Targetless Slate Counterweights:** Matte, diagonal-brushed, 45°-chamfered gunmetal bars stamped with a balance-weight emblem have no recess and no required final position — swing them aside and leave them anywhere.

---

## 30-Plate Campaign (5 Chapters)

Every plate is verified by an exact BFS solver (`src/engine.js`) and an automated quality auditor (`tools/audit.js`) that combines **exact state/action-graph measurements** (optimal `par`, reachable state count `|V|`, exact optimal-path count, state-level non-backtracking surprisal $H_{\text{nb}}$, player-action branching surprisal $H_{\text{act}}$, and absorbing random-walk hitting time $\log_2 \mathbb{E}[T_{\text{hit}}]$) with **uncalibrated heuristic proxies** for human difficulty (anti-greedy visual deception, min/expected/max blind lookahead horizon, multi-piece coupling score, and an equal-weight 4-pillar heuristic `H-Index`), plus mechanic ablation, novelty/combination gating, campaign pacing checks, and rendered-polygon visual-clearance auditing.

| Chapter | Title | Plates | Focus |
| :---: | :--- | :---: | :--- |
| **I** | **The Arbor** | `1-1` – `1-6` | Cell pins, circular arc detours, cartwheeling, Keystone Star Jewels, and gentle two-piece coordination (`Side-Step` → `Two Hands`) |
| **II** | **The Escapement** | `2-1` – `2-6` | One-way CW/CCW ratchets, isolated Slate counterweight intro (`2-2 Counterweight`), Slate + Ratchets, and twin-arm ratchet exchanges |
| **III** | **The Crown** | `3-1` – `3-6` | Parity-crossing Vertex Crowns, small Slate + Single Crown teaching plate (`3-2 Ballast Crown`), multi-piece coupling (`Tandem`), twin crowns (`The Hitchhiker`), and `The Sovereign` |
| **IV** | **The Linkage** | `4-1` – `4-6` | Parallel rails (`=`), straddle jams (`Unjam`), simultaneous cross-link (`×`) scissors (`Twin Escapement`), decoupling (`Ghost Spin`, `Counter-Gear`), and `Grand Linkage` |
| **V** | **Grand Complication** | `5-1` – `5-6` | All mechanisms united in monotonically rising complexity, culminating in 14-move **Vernier** (`5-6`) |

---

## Controls

- **Mouse / Touch:** Hover or tap any engaged pin to reveal compact **↺ / ↻** wing controls inside its cell; hover a specific **↺** or **↻** wing to isolate that direction's swept-footprint corridor, destination ghost, and any blocked contact point; click to turn (right-click = CCW); moving away dismisses controls cleanly.
- **Keyboard:** `Tab` to cycle engaged pins, `Q` / `E` to turn CCW / CW, `Z` to Undo, `R` to Reset, hover **Hint** for a free conceptual note or press `H` for a **live exact BFS Hint**, `[` / `]` to switch plates.
- **Atlas & Progressive Field Guide:** All 30 plates remain open in the Atlas; Field Guide mechanism entries unlock based on campaign progress (sequential frontier and solved plates) rather than merely peeking ahead.

---

## Running Locally

Requires **Node.js 22+** (zero external npm dependencies).

```bash
# Run unit, geometry, wing-isolation, truncation & 30-level replay tests
npm test

# Run exact BFS solver, difficulty/pacing/novelty/ablation & visual-clearance audit
npm run audit

# Rebuild the zero-dependency standalone HTML bundle (dist/vernier.html)
npm run build

# Start the local web server on http://localhost:8080
npm start
```

You can also open `dist/vernier.html` directly in any modern browser with no server required.

---

## Repository Structure

```text
├── index.html          # App shell, Atlas & Field Guide modals
├── server.js           # Zero-dependency Node.js HTTP server
├── src/
│   ├── engine.js       # Pure deterministic rules engine, arc-sweep collision & exact BFS solver
│   ├── levels.js       # 5 chapters / 30 handcrafted solver-audited plates
│   ├── renderer.js     # DPR-sharp HTML5 Canvas horological renderer, capsule/chamfer geometry & swept previews
│   ├── audio.js        # Procedural Web Audio API horological chimes & escapement clicks
│   ├── app.js          # Game state, undo stack, live hints, keyboard/pointer controller & progress-gated Guide
│   └── styles.css      # Ivory Atelier (light) & Obsidian Nocturne (dark) themes
├── tools/
│   ├── audit.js        # Automated solvability, difficulty/pacing/novelty, ablation & visual-clearance auditor
│   └── build.js        # Zero-dependency single-file HTML bundler
├── tests/
│   └── engine.test.js  # Node built-in test runner suite (geometry, mechanics, clearance, wings & 30-level replays)
└── dist/
    └── vernier.html    # Pre-built self-contained single-file playable bundle
```

---

## License

MIT — see [LICENSE](./LICENSE).
