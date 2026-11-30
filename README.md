# Void Parry

3D third-person timing action game for mobile and desktop browsers built with Vite, strict TypeScript, Three.js, and Web Audio API.

## Commands

```bash
npm install
npm run dev       # Local dev server
npm test          # Vitest timing & combat unit tests (14 tests)
npm run typecheck # Strict TypeScript check
npm run build     # Production static build -> dist/ (Cloudflare Pages ready)
```

## Deploying to Cloudflare Pages

- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Root directory:** project root

## Swapping Final Rigged GLB Models

Drop Meshopt/Draco-compressed Mixamo-rigged PBR models into:
- `public/assets/models/hero.glb`
- `public/assets/models/awakened.glb`

No code changes are required (`CONFIG.assets` in `src/config.ts`). See `ASSETS.md` for full manifest and licensing details.
