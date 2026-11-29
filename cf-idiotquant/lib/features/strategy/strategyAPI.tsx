import { apiRequest } from "../apiRequest";

export const getNcavList = (financialInfoDate: string, marketInfoDate: string) => {
    const query = new URLSearchParams({ financialInfoDate, marketInfoDate });
    return apiRequest(`/stock/strategy/ncav?${query}`);
};

export const setNcavList: any = async (financialInfoDate: string, marketInfoDate: string, ncavList: string) => {
    const url = `${process.env.NEXT_PUBLIC_API_URL}/stock/strategy/ncav`
    const data = {
        financialInfoDate: financialInfoDate,
        marketInfoDate: marketInfoDate,
        ncavList: ncavList
    };

    // console.log(`[setNcavList]`, data);
    const options: RequestInit = {
        method: "POST",
        credentials: "include",  // include credentials (like cookies) in the request
        headers: {
            "Content-Type": "test/plain;charset=UTF-8",
        },
        body: JSON.stringify(data),
    };
    // console.log(`[setNcavList] data:`, data);
    const res = await fetch(url, options);

    return res.json();
}