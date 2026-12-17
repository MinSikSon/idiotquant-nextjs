import { apiRequest } from "../apiRequest";
import type { Detail } from "@/app/(calculator)/calculator/calc";

export interface CalculatorRun {
    id: number;
    label: string | null;
    mode: Detail;
    inputs: string;
    final_value: number;
    final_rate: number;
    total_investment: number;
    created_at: number;
}

export interface NewCalculatorRun {
    label?: string;
    mode: Detail;
    inputs: Record<string, unknown>;
    finalValue: number;
    finalRate: number;
    totalInvestment: number;
}

const calculatorRequest = (subUrl: string, method = "GET", body?: object) =>
    apiRequest(subUrl, { method, body });

export const getCalculatorRuns = () => calculatorRequest("/user/calculator");

export const addCalculatorRun = (run: NewCalculatorRun) =>
    calculatorRequest("/user/calculator", "POST", run);

// id 는 쿼리로 보낸다 — 프록시가 non-GET body 에 주문 필드를 병합하기 때문.
export const deleteCalculatorRun = (id: number) =>
    calculatorRequest(`/user/calculator?id=${id}`, "DELETE");
