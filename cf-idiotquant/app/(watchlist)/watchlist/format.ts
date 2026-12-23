export function formatStockPrice(value: number, isUs: boolean, locale: string) {
    return `${isUs ? "$" : "₩"}${value.toLocaleString(locale, {
        minimumFractionDigits: isUs ? 2 : 0,
        maximumFractionDigits: isUs ? 2 : 0,
    })}`;
}
