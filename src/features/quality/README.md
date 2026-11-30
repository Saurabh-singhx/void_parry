# Quality Feature

Platform detection (mobile vs desktop) and Low/Medium/High/Auto performance budget profiles.

- **Public API**: `index.ts` (`detectPlatformMode`, `resolveQualityProfile`, `QUALITY_CONFIG`).
- **Events**: Read by `src/app/` on startup and when settings change.
- **How to extend**: Adjust DPR caps, particle pool sizes, or star counts in `config.ts`.
