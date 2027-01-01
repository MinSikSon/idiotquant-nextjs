import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { STAMINA_RECOVERY_MS } from "@/lib/staminaExpedition";
import type { ExpeditionDatabase } from "@/lib/server/expedition";
import { playStaminaExpedition, staminaExpeditionState, upgradeExpeditionSword } from "@/lib/server/staminaExpedition";

type SQLInputValue = string | number | null;
type SQLRow = Record<string, string | number | null>;
type SQLite = {
    exec: (query: string) => void;
    prepare: (query: string) => {
        all: (...values: SQLInputValue[]) => SQLRow[];
        get: (...values: SQLInputValue[]) => SQLRow | undefined;
        run: (...values: SQLInputValue[]) => unknown;
    };
};
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as { DatabaseSync: new (path: string) => SQLite };

type D1Statement = ReturnType<ExpeditionDatabase["prepare"]>;

const start = Date.parse("2027-01-02T00:00:00Z");
const user = "hero";

function expeditionDatabase() {
    const sqlite = new DatabaseSync(":memory:");
    sqlite.exec("CREATE TABLE users (id TEXT PRIMARY KEY); INSERT INTO users VALUES ('hero')");
    let beforeNextWrite: (() => void) | undefined;
    const pending = new WeakMap<D1Statement, () => unknown[]>();
    const db: ExpeditionDatabase = {
        prepare(query) {
            const bound = (values: SQLInputValue[]): D1Statement => {
                const statement: D1Statement = {
                    bind: (...params) => bound(params as SQLInputValue[]),
                    run: async () => sqlite.prepare(query).run(...values),
                    first: async <T>() => (sqlite.prepare(query).get(...values) as T | undefined) ?? null,
                    all: async <T>() => ({ results: sqlite.prepare(query).all(...values) as unknown as T[] }),
                };
                pending.set(statement, () => sqlite.prepare(query).all(...values));
                return statement;
            };
            return bound([]);
        },
        async batch(statements) {
            const beforeWrite = beforeNextWrite;
            beforeNextWrite = undefined;
            beforeWrite?.();
            sqlite.exec("BEGIN");
            try {
                const results = statements.map(statement => ({ results: pending.get(statement)!() }));
                sqlite.exec("COMMIT");
                return results;
            } catch (error) {
                sqlite.exec("ROLLBACK");
                throw error;
            }
        },
    };
    return { db, sqlite, beforeWrite: (callback: () => void) => { beforeNextWrite = callback; } };
}

test("체력이 차면 바로 다시 원정할 수 있고, 같은 요청은 보상이나 체력을 두 번 처리하지 않는다", async () => {
    const { db } = expeditionDatabase();
    const initial = await staminaExpeditionState(db, user, start);
    assert.equal(initial.hp, 30);
    const command = { id: "forest-1", choice: "safe", location: "forest" } as const;
    const [first, retry] = await Promise.all([
        playStaminaExpedition(db, user, command, start),
        playStaminaExpedition(db, user, command, start),
    ]);
    assert("result" in first && "result" in retry);
    assert.deepEqual(first.result, retry.result);
    assert.equal(retry.state.gold, 5);
    assert.equal(retry.state.hp, 25);
    assert.equal(retry.state.totalXp, 2);
    const mismatch = await playStaminaExpedition(db, user, { ...command, location: "camp" }, start);
    assert.equal("error" in mismatch && mismatch.error, "request_conflict");

    const after = await staminaExpeditionState(db, user, start + 2 * STAMINA_RECOVERY_MS + 1000);
    assert.equal(after.hp, 27);
    assert.equal(after.nextRecoveryAt, start + 3 * STAMINA_RECOVERY_MS);
    const remaining = await playStaminaExpedition(db, user, { ...command, id: "dragon", location: "dragon" }, after.now);
    assert.equal("error" in remaining && remaining.error, "stamina");
});

test("레벨업 시 체력이 전부 회복되며, 원정 경험치는 10점에서 멈추고 한국 자정에 다시 열린다", async () => {
    const { db, sqlite } = expeditionDatabase();
    await staminaExpeditionState(db, user, start);
    sqlite.exec("INSERT INTO user_attendance VALUES ('hero', 18, '2027-01-02')");
    const command = { choice: "safe", location: "forest" } as const;
    const first = await playStaminaExpedition(db, user, { ...command, id: "forest-0" }, start);
    assert("result" in first && first.result.kind === "expedition");
    assert.equal(first.result.levelsGained, 1);
    assert.equal(first.state.hp, 31);

    for (let index = 1; index <= 5; index++) {
        const result = await playStaminaExpedition(db, user, { ...command, id: `forest-${index}` }, start);
        assert("result" in result && result.result.kind === "expedition");
        assert.equal(result.result.xp, index === 5 ? 0 : 2);
    }
    const beforeReset = await staminaExpeditionState(db, user, start);
    assert.equal(beforeReset.totalXp, 28);
    assert.equal(beforeReset.dailyXp, 10);
    assert.equal(beforeReset.gold, 30);
    assert.equal(sqlite.prepare("SELECT last_day FROM user_attendance").get()?.last_day, "2027-01-02");
    const midnight = Date.parse("2027-01-02T15:00:00Z");
    const reset = await playStaminaExpedition(db, user, { ...command, id: "after-reset" }, midnight);
    assert.equal(reset.state.dailyXp, 2);
    const delayed = await playStaminaExpedition(db, user, { ...command, id: "delayed-request" }, midnight - 1);
    assert.equal(delayed.state.dailyXp, 4);
    assert.equal(delayed.state.totalXp, 32);
});

test("출석으로 레벨이 올라가도 새 검을 무료로 받지 않으며, 금화 강화 재시도는 한 번만 차감한다", async () => {
    const { db, sqlite } = expeditionDatabase();
    const initial = await staminaExpeditionState(db, user, start);
    assert.equal(initial.sword, 1);
    assert.equal(initial.nextSwordCost, 20);
    const command = { choice: "safe", location: "forest" } as const;
    await playStaminaExpedition(db, user, { ...command, id: "first" }, start);
    sqlite.exec("UPDATE user_attendance SET xp = 40 WHERE user_id = 'hero'");
    const leveled = await staminaExpeditionState(db, user, start);
    assert.equal(leveled.level, 3);
    assert.equal(leveled.hp, 32);
    assert.equal(leveled.sword, 1);

    for (let index = 0; index < 3; index++) {
        await playStaminaExpedition(db, user, { ...command, id: `forest-${index}` }, start);
    }
    const upgrade = { id: "upgrade-1", expectedSword: 1 };
    const [first, retry] = await Promise.all([
        upgradeExpeditionSword(db, user, upgrade, start),
        upgradeExpeditionSword(db, user, upgrade, start),
    ]);
    assert("result" in first && "result" in retry);
    assert.deepEqual(first.result, { kind: "upgrade", sword: 2, cost: 20 });
    assert.deepEqual(first.result, retry.result);
    assert.equal(retry.state.gold, 0);
    assert.equal(retry.state.sword, 2);
    assert.equal(retry.state.nextSwordCost, 30);
});

test("기존 회원의 검 단계가 현재 계정 레벨에서 한 번만 이전된다", async () => {
    const { db } = expeditionDatabase();
    await staminaExpeditionState(db, user, start);
    await db.prepare("DELETE FROM stamina_expedition_profiles WHERE user_id = ?").bind(user).run();
    await db.prepare("INSERT INTO user_attendance VALUES (?, 250, '2027-01-02')").bind(user).run();
    const migrated = await staminaExpeditionState(db, user, start);
    assert.equal(migrated.level, 12);
    assert.equal(migrated.maxHp, 41);
    assert.equal(migrated.sword, 5);
    assert.equal(migrated.nextSwordCost, 100);
});


test("서로 다른 원정이 같은 체력을 동시에 써도, 허용된 한 번만 반영된다", async () => {
    const { db } = expeditionDatabase();
    const [one, two] = await Promise.all(["one", "two"].map(id =>
        playStaminaExpedition(db, user, { id, location: "dragon", choice: "safe" }, start)
    ));
    assert.equal([one, two].filter(answer => "result" in answer).length, 1);
    assert.equal([one, two].filter(answer => "error" in answer && answer.error === "stamina").length, 1);
    const final = await staminaExpeditionState(db, user, start);
    assert.equal(final.gold, 45);
    assert.equal(final.totalXp, 6);
    assert.equal(final.hp, 0);
});

test("원정 직전에 출석으로 레벨이 오르면 새 최대 체력을 기준으로 원정을 처리한다", async () => {
    const { db, sqlite, beforeWrite } = expeditionDatabase();
    await playStaminaExpedition(db, user, { id: "one", location: "forest", choice: "safe" }, start);
    beforeWrite(() => sqlite.exec("UPDATE user_attendance SET xp = 20, last_day = '2027-01-02' WHERE user_id = 'hero'"));
    const added = await playStaminaExpedition(db, user, { id: "two", location: "forest", choice: "safe" }, start);
    assert("result" in added && added.result.kind === "expedition");
    assert.equal(added.result.levelsGained, 0);
    assert.equal(added.state.level, 2);
    assert.equal(added.state.hp, 26);
    assert.equal(added.state.totalXp, 22);
    assert.equal(added.state.gold, 10);
});

test("폐광 보상은 대장간 통나무에 한 번만 합산된다", async () => {
    const { db, sqlite } = expeditionDatabase();
    const command = { id: "mine-safe", location: "mine", choice: "safe" } as const;
    const [one, two] = await Promise.all([
        playStaminaExpedition(db, user, command, start),
        playStaminaExpedition(db, user, command, start),
    ]);
    assert("result" in one && one.result.kind === "expedition");
    assert("result" in two && two.result.kind === "expedition");
    assert.equal(one.result.logs, 1);
    assert.equal(two.result.logs, 1);
    assert.equal(two.state.gold, 20);
    assert.equal(two.state.hp, 15);
    assert.equal(sqlite.prepare("SELECT count FROM screener_forge_materials WHERE material = 'log'").get()?.count, 1);
});
