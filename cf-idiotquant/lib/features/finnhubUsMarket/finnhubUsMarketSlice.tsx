import { createAppSlice } from "@/lib/createAppSlice";
import { getFinnhubUsFinancialsReported } from "./finnhubUsMarketAPI";

interface FinnhubFinancialsAsReportedDataReportCommonType {
    label: string;
    value: string;
    unit: string;
    concept: string;
    form: string;
}

interface FinnhubFinancialsAsReportedDataReportType {
    bs: FinnhubFinancialsAsReportedDataReportCommonType[];
    ic: FinnhubFinancialsAsReportedDataReportCommonType[];
    cf: FinnhubFinancialsAsReportedDataReportCommonType[];
}

interface FinnhubFinancialsAsReportedDataType {
    symbol: number;
    year: number;
    quarter: number;
    startDate: string;
    endDate: string;
    form: string;
    accessNumber: string;
    sourceUrl?: string;
    acceptedDate: string;
    filedDate: string;
    cik: string;
    report: FinnhubFinancialsAsReportedDataReportType;
}


export interface FinnhubFinancialsAsReportedType {
    state: "init" | "pending" | "fulfilled" | "rejected";
    cik: string;
    source?: "finnhub" | "sec";
    data: FinnhubFinancialsAsReportedDataType[];
    annualData?: FinnhubFinancialsAsReportedDataType[];
    symbol: string;
}
interface FinnhubUsMaretType {
    state: "init"
    | "pending" | "fulfilled" | "rejected"
    ;

    finnhubFinancialsAsReported: FinnhubFinancialsAsReportedType;
}

const initialState: FinnhubUsMaretType = {
    state: "init",
    finnhubFinancialsAsReported: {
        state: "init",
        cik: "",
        data: [],
        symbol: "",
    },
}
export const finnhubUsMarketSlice = createAppSlice({
    name: "finnhubUsMarketSlice",
    initialState,
    reducers: (create) => ({
        reqGetFinnhubUsFinancialsReported: create.asyncThunk(
            async (PDNO: string) => {
                return await getFinnhubUsFinancialsReported(PDNO);
            },
            {
                pending: (state) => {
                    state.finnhubFinancialsAsReported.state = "pending";
                },
                fulfilled: (state, action) => {
                    {
                        state.finnhubFinancialsAsReported = { ...state.finnhubFinancialsAsReported, ...action.payload };
                        state.finnhubFinancialsAsReported.state = "fulfilled";
                    }
                },
                rejected: (state) => {
                    state.finnhubFinancialsAsReported.state = "rejected";
                },
            }
        ),
    }),

    selectors: {
        selectFinnhubFinancialsAsReported: (state) => state.finnhubFinancialsAsReported,
    }
});

export const { reqGetFinnhubUsFinancialsReported } = finnhubUsMarketSlice.actions;
export const { selectFinnhubFinancialsAsReported } = finnhubUsMarketSlice.selectors;