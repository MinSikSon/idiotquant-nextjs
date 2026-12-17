
export function trAmtEok(i: any): number | null {
    const v = i?.acml_tr_pbmn;
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n / 1e8 : null;
}

function isY(v: any): boolean {
    return String(v ?? "").trim().toUpperCase() === "Y";
}

const statCode = (i: any) => String(i?.stat_cls_code ?? "").trim();

export function isHalted(i: any): boolean {
    return statCode(i) === "58" || isY(i?.temp_stop_yn);
}

export function isManaged(i: any): boolean {
    return isY(i?.mang_issu_cls_code) || statCode(i) === "51";
}

export function isDelisting(i: any): boolean {
    return isY(i?.sltr_yn);
}

export function isCautionAdvised(i: any): boolean {
    return isY(i?.invt_caful_yn);
}

export function isOverheated(i: any): boolean {
    return isY(i?.short_over_yn) || statCode(i) === "59";
}

export function marketWarn(i: any): "투자주의" | "투자경고" | "투자위험" | null {
    const code = String(i?.mrkt_warn_cls_code ?? "").trim();
    if (code === "01") return "투자주의";
    if (code === "02") return "투자경고";
    if (code === "03") return "투자위험";
    return null;
}

export function w52Position(i: any): number | null {
    const hi = Number(i?.w52_hgpr);
    const lo = Number(i?.w52_lwpr);
    const px = Number(i?.last_price);
    if (![hi, lo, px].every(Number.isFinite)) return null;
    if (hi <= lo || px <= 0) return null;
    return Math.max(0, Math.min(100, ((px - lo) / (hi - lo)) * 100));
}

export const LOW_TR_AMT_EOK = 3;
