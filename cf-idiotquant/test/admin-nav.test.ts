import { test } from "node:test";
import assert from "node:assert/strict";

import { ADMIN_GROUPS, currentAdminPage } from "@/app/(admin)/adminNav";

test("관리자 주소마다 메뉴에서 켜질 묶음과 화면을 고른다", () => {
    assert.deepEqual(currentAdminPage("/admin"), { group: "home", page: "home" });
    assert.deepEqual(currentAdminPage("/admin/billing"), { group: "billing", page: "members" });
    assert.deepEqual(currentAdminPage("/admin/billing/requests"), { group: "billing", page: "requests" });
    assert.deepEqual(currentAdminPage("/admin/billing/refunds"), { group: "billing", page: "refunds" });
    assert.deepEqual(currentAdminPage("/admin/trading"), { group: "operations", page: "trading" });
    assert.deepEqual(currentAdminPage("/admin/ticker-map"), { group: "data", page: "tickerMap" });
    assert.deepEqual(currentAdminPage("/admin/settings"), { group: "settings", page: "settings" });
});

test("주소 앞부분만 같은 화면은 고르지 않는다", () => {
    assert.deepEqual(currentAdminPage("/admin/billingx"), { group: "home", page: "home" });
});

test("관리자 화면은 한 묶음에만 들어 있다", () => {
    const ids = ADMIN_GROUPS.flatMap(group => group.pages.map(page => page.id));
    assert.equal(new Set(ids).size, ids.length);
});
