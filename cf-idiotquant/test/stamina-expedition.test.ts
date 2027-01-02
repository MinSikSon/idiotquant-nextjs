import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { CARDS_DEALT, FLOORS, LOCATIONS, STAMINA_RECOVERY_MS, exploreDungeon, floorsGold, foeDamage, foeStamina, goldAfterLoss, shuffleCards, swordDamage, type BattleCard, type DungeonRun, type ExpeditionLocation } from "@/lib/staminaExpedition";
import { foePicture } from "@/app/(screener)/screener/land/foes";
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
    assert.equal(initial.nextSwordRate, 95);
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
        upgradeExpeditionSword(db, user, upgrade, start, 94.99),
        upgradeExpeditionSword(db, user, upgrade, start, 94.99),
    ]);
    assert("result" in first && "result" in retry);
    assert.deepEqual(first.result, { kind: "upgrade", sword: 2, cost: 20 });
    assert.deepEqual(first.result, retry.result);
    assert.equal(retry.state.gold, 0);
    assert.equal(retry.state.sword, 2);
    assert.equal(retry.state.nextSwordCost, 30);
});

test("검 강화 실패는 금화만 한 번 소모하고, 같은 요청을 다시 보내도 최초 결과를 돌려준다", async () => {
    const { db } = expeditionDatabase();
    await playStaminaExpedition(db, user, { id: "dragon", location: "dragon", choice: "safe" }, start);
    const upgrade = { id: "failed-sword", expectedSword: 1 };
    const [first, concurrent] = await Promise.all([
        upgradeExpeditionSword(db, user, upgrade, start, 95),
        upgradeExpeditionSword(db, user, upgrade, start, 99),
    ]);
    assert("result" in first && "result" in concurrent);
    assert.deepEqual(first.result, { kind: "upgrade_failed", sword: 1, cost: 20 });
    assert.deepEqual(concurrent.result, first.result);
    assert.equal(concurrent.state.gold, 25);
    assert.equal(concurrent.state.sword, 1);

    const mismatch = await upgradeExpeditionSword(db, user, { ...upgrade, expectedSword: 2 }, start, 0);
    assert.equal("error" in mismatch && mismatch.error, "request_conflict");
    const fresh = await upgradeExpeditionSword(db, user, { id: "new-sword", expectedSword: 1 }, start, 0);
    assert("result" in fresh && fresh.result.kind === "upgrade");
    assert.equal(fresh.state.sword, 2);
    const replay = await upgradeExpeditionSword(db, user, upgrade, start, 0);
    assert("result" in replay);
    assert.deepEqual(replay.result, first.result);
    assert.equal(replay.state.gold, 5);
    assert.equal(replay.state.sword, 2);
});

test("마지막 검 단계의 강화 확률은 45%이며, 최고 단계에서는 금화를 쓰지 않는다", async () => {
    const { db, sqlite } = expeditionDatabase();
    await staminaExpeditionState(db, user, start);
    sqlite.exec("UPDATE stamina_expedition_profiles SET sword = 19, gold = 5000 WHERE user_id = 'hero'");
    const before = await staminaExpeditionState(db, user, start);
    assert.equal(before.nextSwordRate, 45);

    const success = await upgradeExpeditionSword(db, user, { id: "last-sword", expectedSword: 19 }, start, 44.99);
    assert("result" in success);
    assert.deepEqual(success.result, { kind: "upgrade", sword: 20, cost: 2000 });
    assert.equal(success.state.nextSwordRate, null);
    assert.equal(success.state.nextSwordCost, null);

    const maxed = await upgradeExpeditionSword(db, user, { id: "max-sword", expectedSword: 20 }, start, 0);
    assert.equal("error" in maxed && maxed.error, "sword_changed");
    assert.equal(maxed.state.gold, 3000);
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

test("원정지와 층마다 서로 다른 상대 그림이 칸 안에 그려진다", () => {
    const pictures = (Object.keys(LOCATIONS) as ExpeditionLocation[]).flatMap(location => FLOORS.map(floor => foePicture(location, floor)));
    for (const { width, height, pixels } of pictures) {
        assert.ok(pixels.length > 300);
        assert.ok(pixels.every(({ x, y }) => x >= 0 && x < width && y >= 0 && y < height));
    }
    assert.equal(new Set(pictures.map(({ pixels }) => JSON.stringify(pixels))).size, pictures.length);
});

const seed = "4f0f5d0e-7f1e-4d53-9a4c-1f0b6a3f2c11";
const draw = (run: DungeonRun, card: BattleCard): DungeonRun => ({ ...run, picks: [...run.picks, shuffleCards(run, run.picks.length).cards.indexOf(card)] });

function clearFloors(run: DungeonRun, floors: number, sword: number): DungeonRun {
    while (exploreDungeon(run, sword).cleared < floors) run = draw(run, "sword");
    return run;
}

function fall(run: DungeonRun, sword: number): DungeonRun {
    while (!exploreDungeon(run, sword).fallen) run = draw(run, "skull");
    return run;
}

test("뽑을 때마다 칼 두 장과 해골 한 장을 새로 섞고, 어느 자리를 골라도 확률이 같다", () => {
    const shuffles = 15_000;
    for (const deck of [(index: number) => shuffleCards({ seed, startedAt: start + index * 137 }, 0), (index: number) => shuffleCards({ seed, startedAt: start }, index)]) {
        const skulls = [0, 0, 0], pairs = new Map<string, number>();
        let before = 0;
        for (let index = 0; index < shuffles; index++) {
            const { cards } = deck(index), skull = cards.indexOf("skull");
            assert.equal(cards.filter(card => card === "sword").length, CARDS_DEALT - 1);
            skulls[skull]++;
            pairs.set(`${before}${skull}`, (pairs.get(`${before}${skull}`) ?? 0) + 1);
            before = skull;
        }
        for (const count of skulls) assert.ok(Math.abs(count / shuffles - 1 / 3) < .015, skulls.join());
        for (const count of pairs.values()) assert.ok(Math.abs(count / shuffles - 1 / 9) < .015, [...pairs].join());
    }
    assert.deepEqual(shuffleCards({ seed, startedAt: start }, 4), shuffleCards({ seed, startedAt: start }, 4));
});

test("칼은 검의 공격력만큼 몬스터 체력을, 해골은 그 곳의 피해만큼 내 체력을 범위 안에서 고르게 깎는다", () => {
    for (const [card, [least, most]] of [["sword", swordDamage(9)], ["skull", foeDamage("dragon")]] as const) {
        const seen = new Map<number, number>();
        for (let index = 0; index < 6000; index++) {
            const { last, hp, foeHp } = exploreDungeon(draw({ location: "dragon", seed, startedAt: start + index, hp: 99, picks: [] }, card), 9);
            assert(last);
            assert.equal(hp, card === "skull" ? 99 - last.damage : 99);
            assert.equal(foeHp, foeStamina("dragon", 0) - (card === "sword" ? last.damage : 0));
            seen.set(last.damage, (seen.get(last.damage) ?? 0) + 1);
        }
        assert.deepEqual([...seen.keys()].sort((a, b) => a - b), Array.from({ length: most - least + 1 }, (_, index) => least + index));
        for (const count of seen.values()) assert.ok(Math.abs(count / (6000 / seen.size) - 1) < .25);
    }
});

test("몬스터 체력이 다 떨어져야 다음 층으로 가고, 해골을 뽑아도 같은 몬스터와 이어서 싸운다", () => {
    const first = draw({ location: "camp", seed, startedAt: start, hp: 30, picks: [] }, "sword"), struck = exploreDungeon(first, 1);
    assert.ok(struck.foeHp < foeStamina("camp", 0) && struck.foeHp > 0);
    const hurt = exploreDungeon(draw(first, "skull"), 1);
    assert.equal(hurt.foeHp, struck.foeHp);
    assert.equal(hurt.floor, 0);
    assert.equal(hurt.fled, true);
    const beaten = exploreDungeon(clearFloors(first, 1, 1), 1);
    assert.equal(beaten.last?.beaten, true);
    assert.equal(beaten.floor, 1);
    assert.equal(beaten.foeHp, foeStamina("camp", 1));
    assert.equal(beaten.fled, false);
});

const SWORD = 3;
async function armed() {
    const database = expeditionDatabase();
    await staminaExpeditionState(database.db, user, start);
    database.sqlite.exec(`UPDATE stamina_expedition_profiles SET sword = ${SWORD}`);
    return { ...database, state: await staminaExpeditionState(database.db, user, start) };
}

const enter = (state: { seed: string; hp: number }, startedAt = start): DungeonRun => ({ location: "forest", seed: state.seed, startedAt, hp: state.hp, picks: [] });

test("깊이 내려갈수록 더 받고, 싸우다 도망치면 모은 숫돌의 일부만 남으며, 맞은 만큼만 체력이 깎인다", async () => {
    for (const [floors, flees] of [[1, false], [3, false], [4, false], [0, true], [2, true]] as const) {
        const { db, state } = await armed();
        const cleared = clearFloors(enter(state), floors, SWORD), run = flees ? draw(cleared, "skull") : cleared;
        const answer = await playStaminaExpedition(db, user, { id: "run", choice: "fight", ...run }, start + 1000);
        assert("result" in answer && answer.result.kind === "expedition");
        const collected = floorsGold("forest", floors), { damage } = exploreDungeon(run, SWORD);
        assert.equal(answer.result.won, !flees);
        assert.equal(answer.result.cleared, floors);
        assert.equal(answer.result.fallen, false);
        assert.equal(answer.state.gold, flees ? goldAfterLoss(collected) : collected);
        assert.equal(damage > 0, flees);
        assert.equal(answer.state.hp, state.hp - damage);
    }
});

test("같은 요청은 한 번만 저장하고, 쓴 시드로는 다시 싸울 수 없다", async () => {
    const { db, state } = await armed();
    const command = { id: "run", choice: "fight", ...clearFloors(enter(state), 2, SWORD) } as const;
    const first = await playStaminaExpedition(db, user, command, start + 1000);
    const replay = await playStaminaExpedition(db, user, command, start + 1000);
    assert("result" in first && "result" in replay);
    assert.deepEqual(replay.result, first.result);
    assert.equal(replay.state.gold, 4);
    const reused = await playStaminaExpedition(db, user, { ...command, id: "reused" }, start + 1000);
    assert.equal("error" in reused && reused.error, "busy");
    assert.equal(reused.state.gold, 4);
});

test("쓰러지거나 보스를 잡은 뒤에 더 뽑거나, 없는 카드를 뽑거나, 시각이 어긋난 전투는 저장하지 않는다", async () => {
    const { db, state } = await armed();
    const won = clearFloors(enter(state), 1, SWORD);
    const cheats = [
        draw(fall(enter(state), SWORD), "sword"),
        draw(clearFloors(enter(state), 4, SWORD), "sword"),
        { ...won, picks: [] },
        clearFloors(enter(state, start + 120_000), 1, SWORD),
        clearFloors(enter(state, start - 120_000), 1, SWORD),
    ];
    for (const [index, run] of cheats.entries()) {
        const answer = await playStaminaExpedition(db, user, { id: `cheat-${index}`, choice: "fight", ...run }, start + 1000);
        assert.equal("error" in answer && answer.error, "busy");
        assert.equal(answer.state.gold, 0);
    }
});

async function dying(gear: Record<string, number>) {
    const database = await armed();
    database.sqlite.exec("UPDATE stamina_expedition_profiles SET hp = 7, gold = 50");
    database.sqlite.exec("CREATE TABLE screener_forge_gear (user_id TEXT NOT NULL, gear TEXT NOT NULL, plus INTEGER NOT NULL DEFAULT 0, stamp TEXT NOT NULL, PRIMARY KEY (user_id, gear))");
    for (const [id, plus] of Object.entries(gear)) database.sqlite.prepare("INSERT INTO screener_forge_gear VALUES ('hero', ?, ?, '')").run(id, plus);
    const run = fall(clearFloors(enter({ ...database.state, hp: 7 }), 1, SWORD), SWORD);
    const plus = () => Object.fromEntries(database.sqlite.prepare("SELECT gear, plus FROM screener_forge_gear ORDER BY gear").all().map(row => [row.gear, row.plus]));
    return { ...database, plus, command: { id: "fall", choice: "fight", ...run } as const };
}

test("쓰러지면 모은 숫돌을 모두 잃고, 정한 확률로 장비 하나만 한 단계 내려가며, 다시 보내도 한 번만 내려간다", async () => {
    const { db, plus, command } = await dying({ pbr: 0, per: 3, roe: 6 });
    const first = await playStaminaExpedition(db, user, command, start + 6000, [.29, .99]);
    const replay = await playStaminaExpedition(db, user, command, start + 6000, [0, 0]);
    assert("result" in first && first.result.kind === "expedition" && "result" in replay);
    assert.equal(first.result.fallen, true);
    assert.deepEqual(first.result.gearLoss, { gear: "roe", plus: 5 });
    assert.deepEqual(replay.result, first.result);
    assert.deepEqual(plus(), { pbr: 0, per: 3, roe: 5 });
    assert.equal(first.state.hp, 1);
    assert.equal(first.state.gold, 50);
    assert.equal(first.state.sword, SWORD);
});

test("쓰러져도 확률을 벗어나거나 내려갈 장비가 없으면 장비가 그대로다", async () => {
    for (const [gear, rolls] of [[{ per: 3 }, [.3, 0]], [{ pbr: 0 }, [0, 0]], [{}, [0, 0]]] as const) {
        const { db, plus, command } = await dying(gear);
        const answer = await playStaminaExpedition(db, user, command, start + 6000, rolls);
        assert("result" in answer && answer.result.kind === "expedition");
        assert.equal(answer.result.fallen, true);
        assert.equal(answer.result.gearLoss, null);
        assert.deepEqual(plus(), gear);
    }
});

test("대장간을 연 적 없는 사람이 쓰러져도 결과가 저장된다", async () => {
    const { db, sqlite, command } = await dying({});
    sqlite.exec("DROP TABLE screener_forge_gear");
    const answer = await playStaminaExpedition(db, user, command, start + 6000, [0, 0]);
    assert("result" in answer && answer.result.kind === "expedition");
    assert.equal(answer.result.gearLoss, null);
});

test("쓰러지는 사이 장비가 강화됐으면 새 단계에서 한 단계만 내려간다", async () => {
    const { db, sqlite, plus, beforeWrite, command } = await dying({ per: 3 });
    beforeWrite(() => sqlite.exec("UPDATE screener_forge_gear SET plus = 4"));
    const answer = await playStaminaExpedition(db, user, command, start + 6000, [0, 0]);
    assert("result" in answer && answer.result.kind === "expedition");
    assert.deepEqual(answer.result.gearLoss, { gear: "per", plus: 3 });
    assert.deepEqual(plus(), { per: 3 });
});

test("들어갈 때의 체력을 부풀리거나 체력 없이 들어가면 저장하지 않는다", async () => {
    const { db, sqlite, state } = await armed();
    sqlite.exec("UPDATE stamina_expedition_profiles SET hp = 3");
    for (const hp of [0, 4, 30]) {
        const answer = await playStaminaExpedition(db, user, { id: `hp-${hp}`, choice: "fight", ...clearFloors(enter(state), 1, SWORD), hp }, start + 1000);
        assert.ok("error" in answer);
        assert.equal(answer.state.gold, 0);
    }
});

test("던전에 오래 머물러 체력이 회복돼도, 들어갈 때의 체력으로 쓰러짐을 가린다", async () => {
    const { db, command } = await dying({});
    const answer = await playStaminaExpedition(db, user, command, start + 10 * STAMINA_RECOVERY_MS, [1, 0]);
    assert("result" in answer && answer.result.kind === "expedition");
    assert.equal(answer.result.fallen, true);
    assert.equal(answer.state.hp, 1);
});

test("쓰러진 직후에도 체력 1로 바로 다시 싸울 수 있다", async () => {
    const { db, command } = await dying({});
    const { state } = await playStaminaExpedition(db, user, command, start + 1000, [1, 0]);
    const again = await playStaminaExpedition(db, user, { id: "again", choice: "fight", ...clearFloors(enter(state, start + 2000), 1, SWORD) }, start + 3000);
    assert("result" in again && again.result.kind === "expedition");
    assert.equal(again.result.won, true);
    assert.equal(again.state.hp, 1);
});
