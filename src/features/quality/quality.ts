import type { PlatformMode, QualityProfile, QualitySetting, QualityTier } from '@shared/types.ts';
import { QUALITY_CONFIG } from './config.ts';

export function detectPlatformMode(): PlatformMode {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'desktop';
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const fine = window.matchMedia?.('(pointer: fine)').matches ?? false;
  const hasTouch = (navigator.maxTouchPoints ?? 0) > 0;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent);
  const narrow = Math.min(window.innerWidth, window.innerHeight) <= 1024;
  return coarse || mobileUa || (!fine && hasTouch && narrow) ? 'mobile' : 'desktop';
}

export function autoSelectQualityTier(platform: PlatformMode): QualityTier {
  if (typeof navigator === 'undefined') return 'medium';
  const cores = navigator.hardwareConcurrency ?? 4;
  if (platform === 'mobile') return cores >= 8 ? 'medium' : 'low';
  return cores >= 8 ? 'high' : cores >= 4 ? 'medium' : 'low';
}

export function resolveQualityProfile(setting: QualitySetting, platform: PlatformMode): QualityProfile {
  const tier: QualityTier = setting === 'auto' ? autoSelectQualityTier(platform) : setting;
  const cap = platform === 'mobile' ? QUALITY_CONFIG.dprCapMobile : QUALITY_CONFIG.dprCapDesktop;
  if (tier === 'low') {
    return { tier, dprCap: Math.min(cap, 1.25), particlePoolSize: QUALITY_CONFIG.particlePoolSize.low, starCount: QUALITY_CONFIG.starCount.low, enableReflections: false, enableNebulaClouds: false, enableShadows: false, enableLightShafts: false };
  }
  if (tier === 'medium') {
    return { tier, dprCap: Math.min(cap, 1.5), particlePoolSize: QUALITY_CONFIG.particlePoolSize.medium, starCount: QUALITY_CONFIG.starCount.medium, enableReflections: true, enableNebulaClouds: true, enableShadows: false, enableLightShafts: true };
  }
  return { tier, dprCap: cap, particlePoolSize: QUALITY_CONFIG.particlePoolSize.high, starCount: QUALITY_CONFIG.starCount.high, enableReflections: true, enableNebulaClouds: true, enableShadows: true, enableLightShafts: true };
}
