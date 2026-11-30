export { MENUS_CONFIG } from './config.ts';
export { MenusController, type MenuCallbacks } from './MenusController.ts';
export {
  enterFullscreenAndLandscape,
  exitFullscreen,
  isFullscreenActive,
  isMobilePortrait,
  isMobileTouchDevice,
} from './OrientationGuard.ts';
