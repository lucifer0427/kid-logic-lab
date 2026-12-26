declare const __APP_VERSION__: string | undefined;
declare const __APP_BUILD_DATE__: string | undefined;

/** App version and build date injected at Vite build time (with safe fallback for tests/dev). */
export const APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.1.0';

export const APP_BUILD_DATE: string =
  typeof __APP_BUILD_DATE__ !== 'undefined' ? __APP_BUILD_DATE__ : '2026-12-26';
