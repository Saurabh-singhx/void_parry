# Menus Feature

Manages Loading, Title (with 5-map selector), How-to-Play, Pause, 3-count Resume countdown, and Results screens with diagonal wipes.

- **Public API**: `index.ts` (`MenusController`, `MENUS_CONFIG`, `MenuCallbacks`).
- **Events**: Emits screen navigation and map selection callbacks to `src/app/`.
- **How to extend**: Add screen IDs in `MenusController.ts` and matching HTML panels in `index.html`.
