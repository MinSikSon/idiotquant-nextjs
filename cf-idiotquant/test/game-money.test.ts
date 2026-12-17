
import { test } from "node:test";
import assert from "node:assert/strict";

import { money } from "@/lib/game/ui/theme";

test("만 아래는 그대로 적는다 · 만·억은 예전 그대로", () => {
    {
        assert.equal(money(0), "0");
        assert.equal(money(9_999), "9,999");
        assert.equal(money(-1_234), "-1,234");
    }

    {
        assert.equal(money(10_000), "1만");
        assert.equal(money(12_340_000), "1,234만");
        assert.equal(money(100_000_000), "1억");
        assert.equal(money(123_400_000), "1억 2,340만");
    }
});
