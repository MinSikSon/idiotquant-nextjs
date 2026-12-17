export type OrderQuery = {
    accountKey?: string;
    requestedAt: number;
    retrievedAt: number;
};

export interface AdditionalHeaders {
    authorization?: string;
    kakaoId?: string;
    PDNO?: string;
    PDNOs?: any;
    buyOrSell?: string;
    FID_INPUT_DATE_1?: string;
    FID_INPUT_DATE_2?: string;
    INQR_STRT_DT?: string;
    INQR_END_DT?: string;
    SLL_BUY_DVSN_CD?: string;
}


export const getBalanceSheet = async (PDNO: string, kakaoId?: string) => {
    const subUrl = `/uapi/domestic-stock/v1/finance/balance-sheet?PDNO=${PDNO}`;
    const additionalHeaders: AdditionalHeaders = { kakaoId };
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
};

export const getIncomeStatement = async (PDNO: string, kakaoId?: string) => {
    const subUrl = `/uapi/domestic-stock/v1/finance/income-statement?PDNO=${PDNO}`;
    const additionalHeaders: AdditionalHeaders = { kakaoId };
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
};

export const getInquireDailyItemChartPrice = async (
    PDNO: string, 
    FID_INPUT_DATE_1: string, 
    FID_INPUT_DATE_2: string,
    kakaoId?: string
) => {
    const subUrl = `/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice?PDNO=${PDNO}&FID_INPUT_DATE_1=${FID_INPUT_DATE_1}&FID_INPUT_DATE_2=${FID_INPUT_DATE_2}`;
    const additionalHeaders: AdditionalHeaders = { kakaoId };
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
};

export const getSearchStockInfo = async (PDNO: string, kakaoId?: string) => {
    const subUrl = `/uapi/domestic-stock/v1/quotations/search-stock-info?PDNO=${PDNO}`;
    const additionalHeaders: AdditionalHeaders = { kakaoId };
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
};

export const getInquirePrice = async (PDNO: string, kakaoId?: string) => {
    const subUrl = `/uapi/domestic-stock/v1/quotations/inquire-price?PDNO=${PDNO}`;
    const additionalHeaders: AdditionalHeaders = { kakaoId };
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
};



export const postOrderCash = async ({ 
    PDNO, 
    buyOrSell, 
    qty,
    kakaoId
}: { 
    PDNO: string; 
    buyOrSell: string; 
    excg_cd?: string; 
    price?: string;   
    qty: string; 
    kakaoId?: string;
}) => {
    const subUrl = `/uapi/domestic-stock/v1/trading/order-cash?kakao-id=${kakaoId || ""}`;
    const additionalHeaders: AdditionalHeaders = { kakaoId };
    
    return postKoreaInvestmentRequest(subUrl, additionalHeaders, { 
        PDNO, 
        buyOrSell, 
        ORD_QTY: qty 
    });
};

export const getInquireBalanceApi = async (key?: string) => {
    const subUrl = `/uapi/domestic-stock/v1/trading/inquire-balance?kakao-id=${key || ""}`;
    const additionalHeaders: AdditionalHeaders = { kakaoId: key };
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
};

export const getInquireBalanceRlzPl = async (key?: string) => {
    const subUrl = `/uapi/domestic-stock/v1/trading/inquire-balance-rlz-pl?kakao-id=${key || ""}`;
    const additionalHeaders: AdditionalHeaders = { kakaoId: key };
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
};

export const getInquireCcnlApi = async (DV?: string, kakaoId?: string) => {
    const queryParams = new URLSearchParams({
        THIST_DV: DV || "0",
        SMRY_YN: "N",
        EXCH_CD: "01",
        CTX_AREA_NK: "",
        CTX_AREA_FK: ""
    });
    const subUrl = `/uapi/domestic-stock/v1/trading/inquire-psbl-rvsecncl?${queryParams.toString()}`;
    const additionalHeaders: AdditionalHeaders = { kakaoId };
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
};

export const getInquireNccsApi = async (DV?: string, kakaoId?: string) => {
    const queryParams = new URLSearchParams({
        THIST_DV: DV || "1",
        SMRY_YN: "N",
        EXCH_CD: "01",
        CTX_AREA_NK: "",
        CTX_AREA_FK: ""
    });
    const subUrl = `/uapi/domestic-stock/v1/trading/inquire-psbl-rvsecncl?${queryParams.toString()}`;
    const additionalHeaders: AdditionalHeaders = { kakaoId };
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
};

export const getInquireDailyCcld = async ({
    INQR_STRT_DT,
    INQR_END_DT,
    SLL_BUY_DVSN_CD = "00",
    kakaoId
}: {
    INQR_STRT_DT: string;
    INQR_END_DT: string;
    SLL_BUY_DVSN_CD?: string;
    kakaoId?: string;
}) => {
    const queryParams = new URLSearchParams({
        INQR_STRT_DT,
        INQR_END_DT,
        SLL_BUY_DVSN_CD,
        SMRY_YN: "N", 
        TM_DVSN_XCL_YN: "N"
    });
    const subUrl = `/uapi/domestic-stock/v1/trading/inquire-daily-ccld?${queryParams.toString()}`;
    const additionalHeaders: AdditionalHeaders = { kakaoId };
    return getKoreaInvestmentRequest(subUrl, additionalHeaders);
};



export const postApprovalKeyApi = async (kakaoId?: string) => {
    const subUrl = `/oauth2/Approval`;
    const additionalHeaders: AdditionalHeaders = { kakaoId };
    return postKoreaInvestmentRequest(subUrl, additionalHeaders);
};

export const postTokenApi = async (kakaoId?: string) => {
    const subUrl = `/oauth2/tokenP`;
    const additionalHeaders: AdditionalHeaders = { kakaoId };
    return postKoreaInvestmentRequest(subUrl, additionalHeaders);
};



export async function postKoreaInvestmentRequest(
    subUrl: string, 
    additionalHeaders?: AdditionalHeaders, 
    body: object = {}
) {
    const url = `/api/proxy${subUrl}`;
    const options: RequestInit = {
        method: "POST",
        credentials: "include",
        headers: {
            "content-type": "application/json; charset=utf-8",
            ...additionalHeaders
        },
        body: JSON.stringify(body)
    };
    
    const res = await fetch(url, options);
    const text = await res.text();

    if (!res.ok) {
        let message = text;
        try {
            const payload = JSON.parse(text);
            message = [payload?.error, payload?.message, payload?.msg1].find(value => typeof value === "string" && value.trim()) || `프록시 서버 통신 실패 (POST: ${res.status})`;
        } catch {  }
        throw new Error(message || `프록시 서버 통신 실패 (POST: ${res.status})`);
    }

    try {
        return JSON.parse(text);
    } catch {
        throw new Error(text || "서버 응답을 해석할 수 없습니다.");
    }
}

export async function getKoreaInvestmentRequest(
    subUrl: string, 
    additionalHeaders?: AdditionalHeaders
) {
    const url = `/api/proxy${subUrl}`;
    const options: RequestInit = {
        method: "GET",
        credentials: "include",
        headers: {
            "content-type": "application/json; charset=utf-8",
            ...additionalHeaders,
        },
    };
    
    const res = await fetch(url, options);

    if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw Object.assign(new Error(errorData.message || "프록시 서버 통신 실패 (GET: 500)"), { status: res.status });
    }
    
    return res.json();
}
