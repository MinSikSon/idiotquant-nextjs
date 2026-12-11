export function getChangedTicker(oldTicker: any) {
    if ("이라이콤" == oldTicker) { // i18n-ignore: 종목명 원문 매칭 키
        return "이엘씨"; // i18n-ignore: 종목명 데이터 값
    }
    return oldTicker;
}