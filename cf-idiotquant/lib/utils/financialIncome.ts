export function krIncomeValue(row: Record<string, unknown>, key: string): number | null {
    const at = (field: string): number | null => {
        const raw = row[field];
        if (raw === null || raw === undefined || raw === "") return null;
        const value = Number(raw);
        return Number.isFinite(value) ? value : null;
    };
    if (key !== "pretax_income" && key !== "tax_difference") return at(key);
    const ordinary = at("op_prfi");
    const specialProfit = at("spec_prfi");
    const specialLoss = at("spec_loss");
    if (ordinary === null || specialProfit === null || specialLoss === null) return null;
    const pretax = ordinary + specialProfit - specialLoss;
    if (key === "pretax_income") return pretax;
    const net = at("thtr_ntin");
    return net === null ? null : pretax - net;
}
