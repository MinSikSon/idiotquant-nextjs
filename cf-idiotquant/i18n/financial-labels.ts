import { useTranslations } from "next-intl";
import { financialLabelKeys } from "./financial-label-keys";

export function useFinancialLabels() {
    const t = useTranslations("financialLabels");
    return (label: string) => Object.hasOwn(financialLabelKeys, label) ? t(financialLabelKeys[label as keyof typeof financialLabelKeys]) : label;
}
