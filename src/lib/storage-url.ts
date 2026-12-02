/** Signed URLs are created server-side but must use the browser-reachable origin. */
export function browserStorageUrl(signedUrl: string): string {
  const browserBase = import.meta.env['VITE_SUPABASE_URL'];
  if (!browserBase) return signedUrl;
  const url = new URL(signedUrl);
  return `${browserBase.replace(/\/$/, "")}${url.pathname}${url.search}`;
}