# World Feature

5 selectable 3D arena environments (`void`, `rooftop`, `desert`, `overpass`, `arctic`) with live switching and Awakened storm effects.

- **Public API**: `index.ts` (`WorldController`, `WORLD_CONFIG`, `MAP_REGISTRY`).
- **Events**: Updated by `src/app/` when `mapId`, `quality`, or `isAwakened` changes.
- **How to extend**: Add a map builder in `maps/<name>.ts` and register it in `maps/registry.ts` + `config.ts`.
