import { createAppSlice } from "@/lib/createAppSlice";
import { getFinancialInfo, getFinancialInfoList, setFinancialInfoList } from "./financialInfoAPI";

interface LatestFinancialDate {
    year: string;
    quarter: string;
}

interface FinancialInfo {
    state: "init"
    | "get-rejected"
    | "ready-financialInfoList"
    | "ready-financialInfo"
    | "pending" | "loaded" | "rejected";
    loaded: boolean;
    financialInfoList: string[];
    latestDate: LatestFinancialDate;
    value: any;
}

const initialState: FinancialInfo = {
    state: "init",
    loaded: false,
    financialInfoList: [],
    latestDate: { year: "9999", quarter: "0" },
    value: {},
}

export const financialInfoSlice = createAppSlice({
    name: "financial",
    initialState,
    reducers: (create) => ({
        getList: create.asyncThunk(
            async () => {
                return await getFinancialInfoList();
            },
            {
                pending: (state) => {
                    state.state = "pending";
                },
                fulfilled: (state, action) => {
                    if (!!action.payload) {
                        state.financialInfoList = action.payload;

                        const afinancialInfoList = String(action.payload).split(",");
                        const latestFinancialInfoList = afinancialInfoList[afinancialInfoList.length - 1];
                        const splitLatestFinancialInfoList = latestFinancialInfoList.replaceAll("\"", "").replaceAll("[", "").replaceAll("]", "").split("_");
                        const year = splitLatestFinancialInfoList[1];
                        const quarter = splitLatestFinancialInfoList[2].replace("Q", "");
                        state.latestDate = { year, quarter };
                        state.state = "ready-financialInfoList";
                    }
                    else {
                        console.log(`get-rejected 1`);
                        state.state = "get-rejected";
                    }
                },
                rejected: (state) => {
                    console.log(`get-rejected 2`);
                    state.state = "get-rejected";
                }
            }
        ),
        setList: create.asyncThunk(
            async (dateList: string[]) => {
                return await setFinancialInfoList(dateList);
            },
            {
                pending: (state) => { state.state = "pending"; },
                fulfilled: (state, action) => {
                    state.financialInfoList = action.payload;
                    state.state = "ready-financialInfoList";
                },
                rejected: (state) => { state.state = "rejected"; }
            }
        ),
        initFinancialInfo: create.asyncThunk(
            async ({ year, quarter }: { year: string, quarter: string }) => {
                const res: any = await getFinancialInfo(year, quarter);
                return res;
            },
            {
                pending: (state) => {
                    state.state = "pending";
                    state.loaded = true;
                },
                fulfilled: (state, action) => {
                    state.value = action.payload;
                    state.loaded = true;
                    state.state = "ready-financialInfo";
                },
                rejected: (state) => {
                    console.log(`rejected`);
                    state.state = "rejected";
                }
            }
        ),
    }),
    selectors: {
        selectLoaded: (state) => state.loaded,
        selectFinancialInfoState: (state) => state.state,
        selectFinancialInfoList: (state) => state.financialInfoList,
        selectFinancialInfo: (state) => state.value,
        selectLatestDate: (state) => state.latestDate,
    }
});

export const { initFinancialInfo, getList, setList } = financialInfoSlice.actions;
export const { selectFinancialInfo, selectFinancialInfoList, selectLoaded, selectFinancialInfoState, selectLatestDate } = financialInfoSlice.selectors;
