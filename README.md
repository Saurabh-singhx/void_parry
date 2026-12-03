# Void Parry

A 3D third-person timing parry action game for desktop and mobile browsers built with **Vite**, **strict TypeScript**, **Three.js**, and a **procedural Web Audio API synthesizer**.

**Play Live:** [voidparry.browsergame.fun](https://voidparry.browsergame.fun) · **Portal:** [browsergame.fun/games/void-parry](https://browsergame.fun/games/void-parry/)

---

## Key Features

- **Precision Timing Combat:** Read shrinking cyan timing rings around incoming threats and rotate within 70° to smash them cleanly. Separate calibrated windows for desktop (`-30 ms` to `+120 ms` parry, up to `300 ms` block) and mobile touch (`-40 ms` to `+140 ms` parry, up to `320 ms` block), with a `400 ms` whiff lockout and streak multiplier scaling up to `3.0×`.
- **Awakened Overdrive (8-Streak):** Chain 8 consecutive parries to ignite Awakened form for 10 seconds — doubling score (`2×`) and upgrading Blocks into full Parries with map-matched visual energy.
- **5 Playable Cosmic Arenas:** Deep Void (`void`), Neon Rooftop (`rooftop`), Red Canyon (`desert`), Storm Overpass (`overpass`), and Arctic Outpost (`arctic`), each with custom lighting, skyboxes, weather, and projectile pools.
- **17 Distinct Projectile Types:** Starts with core hazards (`asteroid`, `shard`, `heavy`, `core` 5.0× Void Cores, `cone`, `tire`, `barrel`, `sign`, `hydrant`) and progressively unlocks high-intensity threats by survival time and score (`sawblade`, `cryospike`, `vending`, `drone`, `anvil`, `turbine`, `satellite`, `prism`).
- **Rigged 3D Character & Impact VFX:** Mixamo-rigged GLB hero and bat (`public/models/hero.glb`, `bat.glb`) enhanced with UV-seam normal smoothing, custom cloth shader cleanup, IK bat grip, animation mirroring, 2D impact-frame overlays, pooled particles, hitstop, and camera push-ins.
- **Procedural Audio & Beat Calibration:** Adaptive layered Web Audio synth music and SFX with a built-in `-100 ms` to `+100 ms` tap-to-beat audio offset calibrator.
- **Instant Title LCP & Mobile Support:** Shows the title screen immediately while lazily preloading Three.js and GLBs in the background; includes floating virtual touch joystick, right-thumb smash trigger, Practice Dojo, and global leaderboards/comments via `api.browsergame.fun`.
- **VoidParryLab (`?lab=1`):** Interactive scenario playback and visual/combat debugging lab (`src/debug/VoidParryLab.ts`).

---

## Quick Start

### Prerequisites

- **Node.js** `20+` (see `.nvmrc`)
- **npm**

### Install & Run

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Append `?lab=1` to launch **VoidParryLab** for inspecting swings, timing windows, Awakened states, and projectiles frame-by-frame.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server on port `5173` |
| `npm run build` | Type-check (`tsc --noEmit`) and build production bundle to `dist/` |
| `npm run build:singlefile` | Build self-contained single-file HTML bundle (`dist-singlefile/`) with embedded GLBs |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Run strict TypeScript check |
| `npm run lint` | Run ESLint (enforcing unidirectional feature boundaries) |
| `npm test` | Run Vitest unit suite (9 files, 36 tests) |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run deploy` | Build production bundle and deploy via Wrangler (`wrangler.jsonc`) |

### Environment Variables

Copy `.env.example` to `.env` if needed:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_POSTHOG_KEY` | *(unset)* | Optional PostHog analytics key (analytics is a no-op if unset) |
| `VITE_POSTHOG_HOST` | `https://us.i.posthog.com` | PostHog ingestion host |
| `VITE_API_URL` | `https://api.browsergame.fun` | Leaderboard & community API base URL |

---

## Controls

| Action | Desktop (Keyboard / Mouse) | Mobile Touch |
| :--- | :--- | :--- |
| **Move / Reposition** | `W A S D` or Arrow keys | Left-half floating virtual joystick |
| **Swing & Parry** | `Space`, `J`, or `Left Click` | `SMASH` button / right-half tap |
| **Pause / Resume** | `Esc` or `P` | Pause button |

---

## Project Architecture

Dependencies flow strictly one way (enforced by ESLint via `npm run lint`):

```text
src/main.ts -> src/app/ -> src/features/<name>/index.ts -> src/core/ & src/shared/
```

Features never import sibling features directly, and `src/features/combat/` has zero Three.js, DOM, or Web Audio dependencies.

```text
src/
├── main.ts                 # Instant Title boot + lazy GameApp / VoidParryLab loading
├── app/GameApp.ts          # Top-level game lifecycle & frame coordinator
├── core/                   # Clock, engine primitives
├── shared/                 # Shared types, events, and api.browsergame.fun client
├── debug/                  # DebugPanel, VoidParryLab, LabScenarios, LabGuides
└── features/
    ├── analytics/          # PostHog telemetry wrapper
    ├── audio/              # Procedural Web Audio synth SFX & adaptive music layers
    ├── camera/             # Orbit, parry push-in, and Core orbit camera rig
    ├── character/          # GLB loader, IK bat grip, animation mirroring, normal/material cleanup
    ├── combat/             # Pure timing judgement, scoring, combo streak & Awakened state
    ├── community/          # Leaderboard & Reddit-style comments sync
    ├── hud/                # Timing ring HUD, score/streak popups, Awakened meter
    ├── impact/             # Impact frame overlays, particle pools, screen shake presets
    ├── input/              # Keyboard, pointer, touch joystick & calibration offset
    ├── menus/              # Title, arena selector, pause, results & orientation guard
    ├── projectiles/        # 17 projectile definitions, registry, spawner & unlock pacing
    ├── quality/            # Platform detection & dynamic DPR quality tiers
    ├── settings/           # Audio calibration, graphics & persisted preferences
    └── world/              # 5 cosmic arena builders, procedural textures & weather
```

### Further Documentation

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — Unidirectional dependency rules and step-by-step recipes for adding projectiles, swings, and hit effects
- [`ASSETS.md`](ASSETS.md) — 3D GLB model specifications, reference sheets, and licensing attribution

---

## Rigged 3D Assets

Shipped GLB models live in `public/models/` (`hero.glb`, `bat.glb`, with optional `awakened.glb` and `hat.glb` configured in `src/features/character/config.ts`). See [`ASSETS.md`](ASSETS.md) for triangle budgets, Mixamo clip names, and Meshy CC BY 4.0 attribution requirements.

---

## CI, Testing & Deployment

- **Unit Tests (`npm test`):** Vitest suite covering timing judgement rules, projectile spawning & unlocks, character animation, bat grip IK, locomotion, mirroring, geometry smoothing, lab scenarios, and analytics.
- **GitHub Actions CI (`.github/workflows/ci.yml`):** Automatically runs `npm ci`, `npm run lint`, `npm test`, and `npm run build` on pushes and PRs to `main`.
- **Cloudflare Pages / Wrangler:** Pre-configured in `wrangler.jsonc` (`assets.directory: "./dist"`), or generate a portable standalone HTML build with `npm run build:singlefile`.
