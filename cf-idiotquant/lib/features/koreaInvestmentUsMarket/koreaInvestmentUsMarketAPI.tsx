import { getKoreaInvestmentRequest, postKoreaInvestmentRequest } from "../koreaInvestment/koreaInvestmentAPI";

export const getOverseasPriceQuotationsDailyPrice: any = async (PDNO: string, FID_INPUT_DATE_1: string, adjusted = false) => {
    const subUrl = `/uapi/overseas-price/v1/quotations/dailyprice?PDNO=${PDNO}&FID_INPUT_DATE_1=${FID_INPUT_DATE_1}${adjusted ? '&adjusted=true' : ''}`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
}

export const postOrderUs: any = async (PDNO: string, buyOrSell: string, excg_cd: string, price: string, kakaoId: string, qty: string) => {
    const subUrl = `/uapi/overseas-stock/v1/trading/order?PDNO=${PDNO}&buyOrSell=${buyOrSell}&excg_cd=${excg_cd}&price=${price}&kakao-id=${kakaoId}&ORD_QTY=${qty}`;
    const additionalHeaders: AdditionalHeaders = {}
    return postKoreaInvestmentRequest(subUrl, additionalHeaders);
}

export const getOverseasStockTradingInquirePresentBalance: any = async (key: string) => {
    const subUrl = `/uapi/overseas-stock/v1/trading/inquire-present-balance?kakao-id=${key}`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
}
export const getkiOverseasInquirePeriodProfit: any = async (key: string) => {
    const subUrl = `/uapi/overseas-stock/v1/trading/inquire-period-profit?kakao-id=${key}`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
}

export const getOverseasStockTradingInquireBalance: any = async (key: string) => {
    const subUrl = `/uapi/overseas-stock/v1/trading/inquire-balance?kakao-id=${key}`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
}

export const getOverseasStockTradingInquireCcnl: any = async (key: string) => {
    const subUrl = `/uapi/overseas-stock/v1/trading/inquire-ccnl?kakao-id=${key}`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
}

export const getOverseasStockTradingInquireNccs: any = async (key: string) => {
    const subUrl = `/uapi/overseas-stock/v1/trading/inquire-nccs?kakao-id=${key}`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
}

export const getQuotationsPriceDetail: any = async (PDNO: string) => {
    const subUrl = `/uapi/overseas-price/v1/quotations/price-detail?PDNO=${PDNO}`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
}

export const getQuotationsSearchInfo: any = async (PDNO: string) => {
    const subUrl = `/uapi/overseas-price/v1/quotations/search-info?PDNO=${PDNO}`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
}

export const getInquirePrice: any = async (PDNO: string) => {
    const subUrl = `/uapi/domestic-stock/v1/quotations/inquire-price?PDNO=${PDNO}`;
    const additionalHeaders: AdditionalHeaders = {
    }
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
}

export const postApprovalKeyApi: any = async () => {
    const subUrl = `/oauth2/Approval`;
    return postKoreaInvestmentRequest(subUrl);
}

export const postTokenApi: any = async () => {
    const subUrl = `/oauth2/tokenP`;
    return postKoreaInvestmentRequest(subUrl);
}

interface AdditionalHeaders {
    authorization?: string;
    kakaoId?: string;
    PDNO?: string;
    buyOrSell?: string;
    FID_INPUT_DATE_1?: string;
    FID_INPUT_DATE_2?: string;
    excg_cd?: string;
    price?: string;
}
