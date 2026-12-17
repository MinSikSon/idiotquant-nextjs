export function nextMobileHeaderCompact(compact: boolean, scrollY: number, mobile: boolean): boolean {
    if (!mobile || scrollY <= 24) return false;
    return compact || scrollY >= 128;
}
