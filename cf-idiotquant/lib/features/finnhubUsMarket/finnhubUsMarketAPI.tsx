// fmp : financial modeling prep (https://site.financialmodelingprep.com/)

import { getCookie } from "@/lib/utils/cookies";
import { getKoreaInvestmentRequest, postKoreaInvestmentRequest } from "../koreaInvestment/koreaInvestmentAPI";

export const getFinnhubUsFinancialsReported: any = async (PDNO: string) => {
    const subUrl = `/finnhub/api/v1/stock/financials-reported?PDNO=${PDNO}`;
    const additionalHeaders: AdditionalHeaders = {
        // "authorization": koreaInvestmentToken["access_token"],
        // "buyOrSell": buyOrSell,
    }
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
}

export const getSecShareHistory = async (PDNO: string) =>
    getKoreaInvestmentRequest(`/finnhub/api/v1/stock/financials-reported?${new URLSearchParams({ PDNO, history: 'shares' })}`);

interface AdditionalHeaders {
    authorization?: string;
    kakaoId?: string;
    PDNO?: string; // 종목 번호
    buyOrSell?: string;
    FID_INPUT_DATE_1?: string;
    FID_INPUT_DATE_2?: string;
    excg_cd?: string;
    price?: string;
}
