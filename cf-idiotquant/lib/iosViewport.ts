export function isIosUserAgent(userAgent: string | null) {
  return /iPhone|iPad|iPod/.test(userAgent ?? "");
}
