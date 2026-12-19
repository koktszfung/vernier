# VERNIER

> **Credits:** **VERNIER** was designed, engineered, mathematically verified, illustrated, scored, and built by **[Antigravity](https://antigravity.google/)** (Google DeepMind's agentic AI coding assistant), with playtesting, UX critique, and puzzle-pacing polish guided by **koktszfung**.

**Play Live:** https://vernier-311605540587.asia-southeast1.run.app

**VERNIER** is a 100% deterministic horological pivot-linkage puzzle game with exact optimal solutions — no timers, no score chasing, and no randomness.

---

## Core Mechanics

Pieces never slide. Rigid cloisonné-enamel polyomino arms move **exclusively by 90° circular rotations around fixed brass pins**, sweeping true continuous arcs around ebony stoppers and neighboring arms until every colored arm settles into its recessed brass target cavity.

1. **Continuous Circular Sweep (`COLLISION_HALF_BOX = 0.45`, `16` arc sub-steps):** A 90° rotation succeeds only when the entire swept arc clears board boundaries, octagonal ebony stoppers, and stationary arms.
2. **Checkerboard Parity & Vertex Crowns:**
   - Rotating around an integer **Cell Pin** strictly preserves every tile's checkerboard parity, `(r + c) mod 2`.
   - Rotating around a half-integer **Vertex Crown** perched on a grid corner strictly *inverts* parity — and rigidly couples up to four touching arms into a single turning assembly.
3. **One-Way Escapement Ratchets:** Serrated copper (`↻`) and blued-steel (`↺`) gears rotate in one engraved direction only.
4. **Coupled Linkages (`=` / `×`):**
   - **Gold Parallel Rails (`=`):** Turn two linked pins in the same direction simultaneously.
   - **Copper Cross-Links (`×`):** Counter-rotate two linked pins in lockstep, enabling simultaneous mid-air scissor passes that are geometrically impossible one move at a time.
   - **Straddle Jam:** A single arm covering both ends of a linked conduit locks the pair until moved elsewhere.
5. **Keystone Star Jewels & Slate Counterweights:** Gold 8-point Keystone Jewels must align directly over their engraved star sockets; brushed gunmetal Slate arms have no recess and serve as obstacles or mechanical bridges.

---

## 30-Plate Campaign (5 Chapters)

Every single level is mathematically verified by an exact BFS solver (`src/engine.js`) and an ablation + information-theoretic difficulty auditor (`tools/audit.js`) that measures non-backtracking path surprisal ($H_{\text{nb}}$), anti-greedy heuristic deception, blind lookahead horizon, random-walk hitting entropy, and multi-piece coupling while ensuring zero redundant elements and exact optimal `par`.

| Chapter | Title | Plates | Focus |
| :---: | :--- | :---: | :--- |
| **I** | **The Arbor** | `1-1` – `1-6` | Cell pins, circular arc detours, cartwheeling, Keystone Star Jewel reversals, two-piece burrs |
| **II** | **The Escapement** | `2-1` – `2-6` | One-way CW/CCW ratchets, Slate counterweights, and interlocked opposing-ratchet exchanges |
| **III** | **The Crown** | `3-1` – `3-6` | Parity-crossing Vertex Crowns and multi-piece rigid coupling (*The Hitchhiker*, *Parity Exchange*) |
| **IV** | **The Linkage** | `4-1` – `4-6` | Parallel rails (`=`), cross-links (`×`), straddle jams, decoupling, and simultaneous mid-air scissors (*The Intermesh*, *Twin Escapement*) |
| **V** | **Grand Complication** | `5-1` – `5-6` | All mechanics united across 2–3 jewel arms & counterweights, culminating in 18-move **Vernier** (`5-6`) |

---

## Controls

- **Mouse / Touch:** Hover or tap any engaged pin to reveal compact **↺ / ↻** controls inside its tile and preview its swept arc (right-click = CCW); moving the cursor away dismisses the controls cleanly.
- **Keyboard:** `Tab` to cycle engaged pins, `Q` / `E` to turn CCW / CW, `Z` to Undo, `R` to Reset, hover **Hint** for a free conceptual note or press `H` for a **live exact BFS Hint**, `[` / `]` to switch plates.

---

## Running Locally

Requires **Node.js 22+** (zero external npm dependencies).

```bash
# Run the unit, geometry & 30-level solution replay test suite
npm test

# Run the exact BFS solver, entropy difficulty profiler & ablation auditor across all 30 plates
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
│   ├── renderer.js     # DPR-sharp HTML5 Canvas horological renderer & animation engine
│   ├── audio.js        # Procedural Web Audio API horological chimes & escapement clicks
│   ├── app.js          # Game state, undo stack, live hints, keyboard/pointer controller
│   └── styles.css      # Ivory Atelier (light) & Obsidian Nocturne (dark) themes
├── tools/
│   ├── audit.js        # Automated solvability, optimal par & mechanic ablation auditor
│   └── build.js        # Zero-dependency single-file HTML bundler
├── tests/
│   └── engine.test.js  # Node built-in test runner suite (geometry, mechanics, 30-level replays)
└── dist/
    └── vernier.html    # Pre-built self-contained single-file playable bundle
```

---

## License

MIT — see [LICENSE](./LICENSE).
