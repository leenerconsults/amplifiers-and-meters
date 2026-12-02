export function turnstileSiteKeyFromBuild(): string {
  return import.meta.env.VITE_TURNSTILE_SITE_KEY || "";
}
