
import { test } from "node:test";
import assert from "node:assert/strict";

import { categoryLabel, categoriesOf, presetsOf, catKey, frozenKey, type StoredCategory } from "../lib/features/ledger/categories.ts";

const MINE: StoredCategory[] = [
    { id: 1, kind: "expense", label: "여행" },
    { id: 2, kind: "income", label: "부업" },
];

test("프리셋 키는 프리셋 라벨로 · '투자'는 저축 프리셋으로 옮겼지만, 예전 지출 기록도 이름을 지킨다", () => {
    {
        assert.equal(categoryLabel("income", "salary"), "급여");
        assert.equal(categoryLabel("expense", "fixed"), "고정비");
        assert.equal(categoryLabel("saving", "deposit"), "예·적금");
    }

    {
        assert.equal(categoryLabel("saving", "invest"), "투자");
        assert.equal(categoryLabel("expense", "invest"), "투자");
    }
});

test("지출 프리셋에서 '투자'는 더 이상 고를 수 없다 · 사용자 항목은 id 로 찾는다 — 이름을 바꿔도 내역이 따라온다", () => {
    {
        assert.equal(presetsOf("expense").some(c => c.key === "invest"), false);
        assert.equal(presetsOf("saving").some(c => c.key === "invest"), true);
    }

    {
        assert.equal(categoryLabel("expense", catKey(1), MINE), "여행");

        const renamed: StoredCategory[] = [{ id: 1, kind: "expense", label: "휴가" }];
        assert.equal(categoryLabel("expense", catKey(1), renamed), "휴가");
    }
});

test("가리킬 항목이 없으면 '지운 항목' — 빈칸으로 두지 않는다 · 지울 때 굳혀둔 라벨은 그대로 읽는다", () => {
    {
        assert.equal(categoryLabel("expense", catKey(99), MINE), "지운 항목");
    }

    {
        assert.equal(categoryLabel("saving", frozenKey("비상금"), []), "비상금");
    }
});

test("아무것도 못 찾으면 키를 그대로 — 마지막까지 빈칸은 없다 · 칩 목록은 프리셋 뒤에 그 구분의 사용자 항목만 붙인다", () => {
    {
        assert.equal(categoryLabel("income", "무엇인가", []), "무엇인가");
    }

    {
        const expense = categoriesOf("expense", MINE);
        assert.deepEqual(expense.map(c => c.label), ["고정비", "생활비", "기타", "여행"]);

        assert.equal(expense.some(c => c.label === "부업"), false);
    }
});
