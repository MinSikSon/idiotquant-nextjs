import assert from "node:assert/strict";
import test from "node:test";
import { readLetterPick } from "@/lib/letterPick";

const mail = { ticker: "005930", name: "삼성전자", price: "61200", fair: "74000", date: "20261210" };

test("메일 링크가 실어 온 종목 값으로 잠금 화면의 결론을 그린다", () => {
    assert.deepEqual(readLetterPick(mail), { ticker: "005930", name: "삼성전자", price: 61200, fair: 74000, date: "20261210", us: false });
    assert.equal(readLetterPick({ ...mail, ticker: "AAPL", price: "190.5" })?.us, true);
    assert.equal(readLetterPick({ ...mail, date: undefined })?.date, null);
});

test("값이 빠지거나 이상하면 메일 종목으로 보지 않는다", () => {
    for (const bad of [
        {}, { ...mail, price: "0" }, { ...mail, fair: "-1" }, { ...mail, price: "abc" }, { ...mail, ticker: "<script>" },
        { ...mail, name: "" }, { ...mail, name: "가".repeat(41) }, { ...mail, ticker: ["005930", "000660"] },
    ]) assert.equal(readLetterPick(bad), null, JSON.stringify(bad));
    assert.equal(readLetterPick({ ...mail, date: "2026-12-10" })?.date, null);
});
