export function matchesGuestPer(item: { per?: number | null }): boolean {
    return typeof item.per === "number" && Number.isFinite(item.per) && item.per > 0 && item.per <= 20;
}
