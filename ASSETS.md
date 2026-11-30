# Void Parry — Assets & Licensing Manifest

All bundled code, environment geometry, and Web Audio synthesizers are original to this project (MIT Licence). External web fonts are open-licence.

## 1. Rigged 3D Character Assets (`public/models/`)

The game loads three separate GLB assets (plus optional Awakened body) via `GLTFLoader` (`src/character.ts`) with zero primitive-built substitute geometry. If any required file is missing, the game fails loudly naming the missing file.

| Asset | Path | Target Budget | Texture | Notes & Attribution |
| :--- | :--- | :--- | :--- | :--- |
| Main Hero Body (skinned, Mixamo rig, named clips: `idle`, `walk_f`, `walk_b`, `walk_l`, `walk_r`, `swing_h`, `swing_up`, `swing_over`, `parry_follow`, `block_stagger`, `miss`, `whiff`, `awaken`, `defeat`) | `public/models/hero.glb` | ≤30,000 tris | 2K PBR | Generated from `reference-sheets/hero_body_front_back_apose.jpg` via Meshy (CC BY 4.0) + Mixamo auto-rig & animations (royalty-free for games) + Blender clip naming. Normalized automatically to 1.80 m height, feet at `y = 0`, facing `-Z`. |
| Western Leather Hat | `public/models/hat.glb` | ≤4,000 tris | 1K PBR | Generated from `reference-sheets/hat_product.jpg` via Meshy (CC BY 4.0). Parented to `mixamorigHead` / `Head` bone; tune offsets live via `?debug`. |
| Wire-Wrapped White Bat | `public/models/bat.glb` | ≤5,000 tris | 1K PBR | Generated from `reference-sheets/bat_product.jpg` via Meshy (CC BY 4.0). Parented to `mixamorigRightHand` / `RightHand` bone. If wire is omitted, set `CONFIG.assets.addHelicalWireToBat = true` in `src/config.ts`. |
| Awakened Body (skinned, shared clips) | `public/models/awakened.glb` | ≤30,000 tris | 2K PBR | Generated from `reference-sheets/awakened_body_front_back_apose.jpg` via Meshy (CC BY 4.0) + Mixamo. Smoke, glowing white slit eyes, and debris are engine effects (`src/character.ts`). |

## 2. Clean Reference Sheets (`reference-sheets/`)

Included in the project archive ready to upload to Meshy:
- `reference-sheets/hero_body_front_back_apose.jpg`
- `reference-sheets/hat_product.jpg`
- `reference-sheets/bat_product.jpg`
- `reference-sheets/awakened_body_front_back_apose.jpg`

## 3. Environment, Audio & Typography

- **Environment & Projectiles**: Procedural Three.js deep space void, wet reflective rock platform, smouldering wreck, and pooled projectiles (`src/environment.ts`, `src/effects.ts`) — MIT.
- **Audio & Adaptive Music**: Procedural Web Audio API synthesizer (`src/audio.ts`) — MIT.
- **Fonts**: **Anton** & **Barlow Condensed** via Google Fonts — SIL Open Font License 1.1 (OFL).
- **3D Model Generation Attribution**: Credit **Meshy** (CC BY 4.0) when shipping Meshy free-tier GLB outputs.
