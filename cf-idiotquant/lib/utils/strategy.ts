import { cleansing, isAllValid } from "@/lib/DataCleansing";

function filteredByNcavStrategy(arrFinancialMarketInfo: any) {
    function compareTwo(array: any, key1: any, key2: any) {
        return array.filter((item: any) => isAllValid(item[key1], item[key2], true) && Number(item[key1]) >= Number(item[key2]));
    }

    function compareThree(array: any, key1: any, key2: any, key3: any) {
        return array.filter((item: any) => isAllValid(item[key1], item[key2], item[key3]) && (Number(item[key1]) + Number(item[key2])) >= Number(item[key3]));
    }

    function filteredByCompare(array: any, keyA: any, keyB: any, keyC: any) {
        return array.filter((item: any) => (isAllValid(item[keyA], item[keyB], item[keyC]) && (Number(item[keyA]) + Number(item[keyB])) <= Number(item[keyC])));
    }

    const arrFilteredByNCAV = filteredByCompare(arrFinancialMarketInfo, '시가총액', '부채총계', '유동자산'); // i18n-ignore 백엔드 열 이름 원문

    return arrFilteredByNCAV;
}

export function GetStockNameArrayFilteredByStrategyNCAV(stockCompanyInfo: any) {
    const arrObjFinancialMarketInfo = Array.from(Object.values(cleansing(stockCompanyInfo, ['거래량']))); // i18n-ignore 백엔드 열 이름 원문
    const arrObjFilteredByNCAV = filteredByNcavStrategy(arrObjFinancialMarketInfo);

    let arrSorted1 = new Array(...arrObjFilteredByNCAV);
    arrSorted1.sort(function (a, b) {
        const 순유동자산비율A = (Number(a['유동자산']) - Number(a['부채총계'])) / Number(a['시가총액']); // i18n-ignore 백엔드 열 이름 원문
        a['순유동자산비율'] = 순유동자산비율A; // i18n-ignore 백엔드 열 이름 원문
        const 순유동자산비율B = (Number(b['유동자산']) - Number(b['부채총계'])) / Number(b['시가총액']); // i18n-ignore 백엔드 열 이름 원문
        b['순유동자산비율'] = 순유동자산비율B; // i18n-ignore 백엔드 열 이름 원문

        return 순유동자산비율B - 순유동자산비율A;
    });

    const companyList = new Array();
    arrSorted1.forEach(item => companyList.push(item['종목명'])); // i18n-ignore 백엔드 열 이름 원문

    return companyList;
}

export function GetStocksFilteredByStrategyNCAV(stockCompanyInfo: any) {
    const filteredStockNameList = GetStockNameArrayFilteredByStrategyNCAV(stockCompanyInfo);

    let filteredStocks: any = {};
    for (const i in filteredStockNameList) {
        const stockName = filteredStockNameList[i];
        filteredStocks[stockName] = stockCompanyInfo[stockName];
    }

    return filteredStocks;
}

export function GetMergedStocksList(financialInfo: any, marketInfo: any) {
    if (null == financialInfo) {
        new Error(`financialInfo is null`);
    }
    if (null == marketInfo) {
        new Error(`marketInfo is null`);
    }
    let mergedStockInfo: any = {};
    for (const [key, value] of Object.entries<any>(financialInfo)) {
        if (true == !!!marketInfo["data"][key]) continue;
        mergedStockInfo[key] = { ...value, ...marketInfo["data"][key] };
    }

    return mergedStockInfo;
}

// filter 선택에 따라서, on/off 되게만 해도 좋을듯?
export function GetArrayFilteredByStrategyExample(stockCompanyInfo: any) {
    let arrFinancialMarketInfo = Array.from(Object.values(cleansing(stockCompanyInfo, ['PBR', '거래량', 'EPS']))); // i18n-ignore 백엔드 열 이름 원문

    // 항목 추가
    arrFinancialMarketInfo.forEach(item => item['weight'] = 0);
    function addWeight(array: any) {
        let weight = 0;

        array.forEach((item: any) => item['weight'] += (++weight));

        return array;
    }

    // sort(PBR)
    let arraySorted1 = new Array(...arrFinancialMarketInfo);
    arraySorted1.sort(function (a, b) {
        return Number(a['PBR']) - Number(b['PBR']);
    });
    addWeight(arraySorted1);

    // sort(capital)
    let arraySorted2 = new Array(...arraySorted1);
    arraySorted2.sort(function (a, b) {
        return Number(a['시가총액']) - Number(b['시가총액']); // i18n-ignore 백엔드 열 이름 원문
    });
    addWeight(arraySorted2);
    // 시가총액 하위 20% cut-line
    const cutLine = Number(arraySorted2.length * 0.2).toFixed(0);

    // sort(PER)
    let arraySorted3 = new Array(...arraySorted2);
    arraySorted3.sort(function (a, b) {
        return Number(a['PER']) - Number(b['PER']);
    });
    addWeight(arraySorted3);

    // sort(weight)
    let arraySorted4 = new Array(...arraySorted3);
    arraySorted4.sort(function (a, b) {
        return Number(a['weight']) - Number(b['weight']);
    });

    const arrSelectedStockCompany = arraySorted4.slice(0, 40);

    const companyList = new Array();
    arrSelectedStockCompany.forEach(item => companyList.push(item['종목명'])); // i18n-ignore 백엔드 열 이름 원문

    return companyList;
}
