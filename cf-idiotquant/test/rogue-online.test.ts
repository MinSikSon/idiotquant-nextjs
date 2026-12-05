// 온라인 방의 **문지기** — 들어온 동료를 내보내는 자리.
//
// 이 규칙들은 엔진이 아니라 화면(`Rogue.tsx`)의 네트워크 배선에 산다. 브라우저로 잡으려면
// 피어 둘을 실제로 붙여야 하는데(브로커·NAT 가 끼어든다) 그걸 테스트에서 매번 세울 수는
// 없다. 그래서 **배선의 모양**을 글자로 건다 — 여기서 틀리면 조용히 안 듣는 자리들이다.
//
//   ① 내보내기와 방 나가기는 **다른 인사**다(`kick` vs `bye`). 손님 화면에 적는 까닭이
//      다르고, 내보내기만 그 사람을 명부에 올린다.
//   ② **내보낸 사람은 자리가 비어도 안 받는다.** 명부를 자리 확인보다 **먼저** 본다 —
//      순서가 뒤집히면 내보낸 사람이 곧바로 다시 붙어서, 내보낸 것이 아니라 잠깐 끊은
//      것이 된다.
//   ③ 손님은 `kick` 을 받으면 제 판으로 돌아간다
//   ④ **손님은 방장의 직업을 보고 고른다** — 먼저 물어보고(`peek` → `room`), 고른 뒤에야
//      `hello` 로 자리에 앉는다. 그 사이에는 `linked` 가 안 서야 한다(자리도 없는데 키가
//      먹으면 방장 쪽에서 없는 영웅을 움직인다)..

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { EventEmitter } from "node:events";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = readFileSync(path.join(ROOT, "app/(game)/games/Rogue.tsx"), "utf8");

test("온라인 연결 협상은 heartbeat보다 오래 기다리고 열린 뒤부터 생존을 확인한다", () => {
    // 실제 감시 함수를 가상 시계와 연결에 붙인다. 외부 브로커 없이 느린 ICE 협상을 재현한다.
    const start = SRC.indexOf("const PING_MS =");
    const end = SRC.indexOf("/** 판을 넘어 남는 기록", start);
    const script = ts.transpile(SRC.slice(start, end) + "\nwatchConn(conn);", { target: ts.ScriptTarget.ES2020 });
    const make = () => {
        let now = 0;
        let tick: (() => void) | undefined;
        const handlers = new Map<string, (() => void)[]>();
        const conn = {
            open: false,
            closed: false,
            sent: 0,
            on(event: string, fn: () => void) { handlers.set(event, [...(handlers.get(event) ?? []), fn]); },
            send() { this.sent++; },
            close() { this.closed = true; emit("close"); },
        };
        const emit = (event: string) => handlers.get(event)?.forEach((fn) => fn());
        runInNewContext(script, {
            conn, Date: { now: () => now },
            setTimeout: (fn: () => void, delay: number) => {
                assert.equal(delay, 2000, "연결 점검 간격이 달라졌다");
                assert.equal(tick, undefined, "동시에 두 연결 점검이 예약됐다");
                tick = fn;
                return 1;
            },
            clearTimeout: () => { tick = undefined; },
        });
        return {
            conn,
            emit,
            advance(ms: number) {
                now += ms;
                const scheduled = tick;
                tick = undefined;
                scheduled?.();
            },
            active: () => !!tick,
        };
    };

    const slow = make();
    slow.advance(8000);
    assert.equal(slow.conn.closed, false, "연결 협상이 6초를 넘었다고 입장을 끊었다");
    slow.advance(12000);
    slow.conn.open = true;
    slow.emit("open");
    slow.advance(2000);
    assert.equal(slow.conn.closed, false, "연결 전 대기 시간을 열린 연결의 무응답 시간에 포함했다");
    assert.equal(slow.conn.sent, 1, "열린 연결에 ping을 보내지 않는다");
    slow.emit("data");
    slow.advance(4000);
    assert.equal(slow.conn.closed, false, "응답이 오는 연결을 끊었다");
    slow.advance(4000);
    assert.equal(slow.conn.closed, true, "열린 뒤 응답이 끊긴 연결을 닫지 않는다");
    assert.equal(slow.active(), false, "닫힌 연결의 타이머가 남는다");

    const stuck = make();
    stuck.advance(32000);
    assert.equal(stuck.conn.closed, true, "끝나지 않는 협상을 영원히 기다린다");

    const closedWhileSending = make();
    closedWhileSending.conn.open = true;
    closedWhileSending.emit("open");
    closedWhileSending.conn.send = () => closedWhileSending.conn.close();
    closedWhileSending.advance(2000);
    assert.equal(closedWhileSending.conn.closed, true, "핑을 보내는 중 연결 종료가 재현되지 않았다");
    assert.equal(closedWhileSending.active(), false, "핑을 보내는 중 닫힌 연결의 다음 점검이 남는다");

    // 신호 서버에서 open 자체가 안 와도 무한 대기하지 않는다.
    for (const opened of [false, true]) {
        let timeout: (() => void) | undefined;
        let failed = false;
        const events = new Map<string, () => void>();
        runInNewContext(ts.transpile(SRC.slice(start, end) + "\nwatchPeer(peer, timedOut);", { target: ts.ScriptTarget.ES2020 }), {
            peer: { on: (event: string, fn: () => void) => events.set(event, fn) },
            timedOut: () => { failed = true; },
            setTimeout: (fn: () => void) => { timeout = fn; return 1; },
            clearTimeout: () => { timeout = undefined; },
        });
        if (opened) events.get("open")!();
        timeout?.();
        assert.equal(failed, !opened, opened ? "정상 등록 후에도 시간 초과가 발생한다" : "신호 서버 무응답을 감지하지 않는다");
    }
});

test("내보낸 동료는 방이 열려 있는 동안 다시 못 들어온다", () => {
    // ── ① 내보내기는 방 나가기와 **다른 인사**다
    {
        assert.match(SRC, /\|\s*\{\s*t:\s*"kick"\s*\}/, "규약에 `kick` 이 없다 — 내보내기가 방 닫기와 한 인사를 쓰면 손님이 까닭을 못 읽는다");
        assert.match(SRC, /send\(\{\s*t:\s*"kick"\s*\}/, "내보낼 때 `kick` 을 안 보낸다");
    }

    // ── ② `hello` 안에서 명부를 **자리 확인보다 먼저** 본다
    //
    // 손님이 하나뿐이던 시절에는 「자리가 찼는가」를 붙는 순간(`peer.on("connection")`)
    // 바로 봤다. 이제 정원이 늘며 **`hello` 를 받아야** 누구인지·자리가 있는지 안다 —
    // 자리 확인도 그 안으로 옮겨 갔다.
    {
        const at = SRC.indexOf('m?.t === "hello"');
        assert.ok(at > 0, "방장이 인사를 받는 자리를 못 찾았다");
        const body = SRC.slice(at, SRC.indexOf('m?.t === "bye"', at));
        const banAt = body.indexOf("banned.current.has");
        const fullAt = body.indexOf("s.heroes.length >= MAX_PARTY");
        assert.ok(banAt >= 0, "내보낸 사람을 걸러 내지 않는다 — 내보내도 곧바로 다시 붙는다");
        assert.ok(fullAt >= 0, "자리가 찼는지 보는 자리를 못 찾았다");
        assert.ok(
            banAt < fullAt,
            "명부를 자리 확인보다 나중에 본다 — 자리가 비면 내보낸 사람이 그대로 다시 들어온다",
        );
    }

    // ── ③ 내보낼 때 그 사람을 명부에 올린다
    {
        const kick = SRC.indexOf("const kickGuest");
        assert.ok(kick > 0, "내보내기가 없다");
        const body = SRC.slice(kick, SRC.indexOf("[note, syncGuests, broadcast]", kick));
        assert.match(body, /banned\.current\.add/, "내보내면서 명부에 안 올린다");
        assert.match(body, /leaveGame/, "동료 자리를 안 비운다 — 방장 화면에 동료가 남는다");
        // **이어져 있다는 표시는 명부에서 다시 셈한다**(`syncGuests`) — 남은 손님이 있으면
        // 내보낸 뒤에도 `linked` 는 참이어야 한다. 무조건 `setLinked(false)` 로 내리면
        // 정원이 늘었을 때 딴 손님까지 「끊겼다」고 잘못 뜬다.
        assert.match(body, /syncGuests\(next\)/, "손님을 내보내고도 명부를 다시 안 셈한다");
    }

    // ── ④ 손님은 `kick` 을 받으면 제 판으로 돌아간다
    {
        const at = SRC.indexOf('m?.t === "kick"');
        assert.ok(at > 0, "손님이 `kick` 을 안 듣는다 — 내보내도 남의 판을 든 채 남는다");
        const after = SRC.slice(at, at + 260);
        assert.match(after, /closeRoomRef\.current\(/, "`kick` 을 받고도 방을 안 나간다");
        assert.match(after, /내보냈다/, "왜 나가는지를 손님 화면에 안 적는다");
    }

    // ── ⑤ 같은 참가자의 재접속이 겹쳐도 모든 연결을 끊고 다른 참가자는 남긴다.
    {
        const start = SRC.indexOf("const kickGuest = useCallback(");
        const end = SRC.indexOf("// 네트워크 콜백은", start);
        const script = ts.transpile(SRC.slice(start, end) + "\nkickGuest(1);", { target: ts.ScriptTarget.ES2020 });
        const connection = () => ({ open: true, kicked: false, closed: false,
            send(m: { t: string }) { this.kicked = m.t === "kick"; },
            close() { this.closed = true; },
        });
        const a1 = connection(), a2 = connection(), b = connection();
        const guests = new Map([[a1, "a"], [a2, "a"], [b, "b"]]);
        const banned = { current: new Set<string>() };
        const timers: (() => void)[] = [];
        runInNewContext(script, {
            useCallback: (fn: unknown) => fn,
            net: { current: { role: "host", guests } },
            stateRef: { current: { heroes: [{}, { guestKey: "a" }, { guestKey: "b" }] } },
            banned, setState: () => {}, note: () => {}, syncGuests: () => {}, broadcast: () => {},
            setTimeout: (fn: () => void) => timers.push(fn),
        });
        timers.forEach((fn) => fn());
        assert.ok(a1.kicked && a2.kicked, "같은 참가자의 연결 중 하나에 내보내기 인사를 안 보냈다");
        assert.ok(a1.closed && a2.closed, "같은 참가자의 이전 연결이 살아 있다");
        assert.deepEqual([...guests.values()], ["b"], "내보낸 사람의 연결이 명부에 남거나 다른 사람을 끊었다");
        assert.equal(b.closed, false, "다른 참가자까지 끊었다");
        assert.ok(banned.current.has("a"), "내보낸 사람이 다시 들어올 수 있다");
    }
});

// 방장이 끊겼다 돌아오면 **이어서** 한다.
//
// 방장의 판에는 손님의 영웅도 들어 있고(`heroes[1]`), 그것까지 저장에 남는다. 그래서
// 창을 닫았다 열어도 **같은 코드로 방을 다시 열기만** 하면 기다리던 손님이 붙어 판을
// 통째로 돌려받는다. 새 코드로 열면 손님은 영영 못 찾는다.
test("방장이 돌아오면 같은 방을 다시 연다 — 손님 자리는 판에 남아 있다", () => {
    // PeerJS 1.5.5의 실제 destroy는 destroyed를 세우기 전에 disconnected를 내보낸다.
    // 의도적으로 닫을 때 자동 reconnect가 끼어들면 죽은 피어의 신호 소켓이 다시 열린다.
    {
        const { Peer } = createRequire(import.meta.url)("peerjs") as typeof import("peerjs");
        class FakePeer extends EventEmitter {
            _destroyed = false;
            reconnects = 0;
            get destroyed() { return this._destroyed; }
            disconnect() { this.emit("disconnected"); }
            reconnect() { this.reconnects++; }
            _cleanup() { this.emit("cleanup"); }
            destroy() { Peer.prototype.destroy.call(this as unknown as import("peerjs").Peer); }
        }
        const listener = SRC.match(/peer\.on\("disconnected",[^\n]+/);
        assert.ok(listener, "방장의 신호 복구 감시가 없다");
        const start = SRC.indexOf("function destroyPeer(");
        const end = SRC.indexOf("function watchPeer(", start);
        const destroy = start < 0 ? "peer.destroy();" : SRC.slice(start, end) + "\ndestroyPeer(peer);";
        const closed = new FakePeer();
        runInNewContext(ts.transpile(listener[0] + "\n" + destroy, { target: ts.ScriptTarget.ES2020 }), { peer: closed });
        assert.equal(closed.reconnects, 0, "방을 닫는 도중 신호 소켓을 다시 열었다");
        assert.equal(closed.destroyed, true, "이전 피어를 종료하지 않았다");
        const disconnected = new FakePeer();
        runInNewContext(listener[0], { peer: disconnected });
        disconnected.disconnect();
        assert.equal(disconnected.reconnects, 1, "실제 망 끊김에서도 복구를 꺼버렸다");

        const retryStart = SRC.indexOf("const retry = useCallback(");
        const retryEnd = SRC.indexOf("/** 끝난 판", retryStart);
        const retryScript = ts.transpile(SRC.slice(start, end) + "\n" + SRC.slice(retryStart, retryEnd)
            + '\npeer.on("cleanup", () => retry(peer, again)); retry(peer, again);', { target: ts.ScriptTarget.ES2020 });
        for (const cancelled of [false, true]) {
            const retryPeer = new FakePeer();
            const pending: (() => void)[] = [];
            const attempt = { current: 1 };
            let retried = 0;
            runInNewContext(retryScript, {
                peer: retryPeer, net: { current: { peer: retryPeer } }, netAttempt: attempt,
                useCallback: (fn: unknown) => fn, RETRY_MS: 3000,
                setTimeout: (fn: () => void) => pending.push(fn), again: () => { retried++; },
            });
            assert.equal(pending.length, 1, "종료 이벤트가 재시도를 중복 예약한다");
            if (cancelled) attempt.current++;
            pending.forEach((fn) => fn());
            assert.equal(retried, cancelled ? 0 : 1, "취소한 재시도가 되살아나거나 정상 재시도가 사라졌다");
        }
    }

    // ── ① 들어 있던 방을 **그 코드 그대로** 다시 연다
    {
        const start = SRC.indexOf("const loadGame = useCallback(");
        const end = SRC.indexOf("}, [hostRoom, joinRoom, loadRun]);", start) + "}, [hostRoom, joinRoom, loadRun]);".length;
        const script = ts.transpile(SRC.slice(start, end), { target: ts.ScriptTarget.ES2020 });
        for (const [role, search, expected] of [
            ["host", "", [["host", "1234"]]],
            ["guest", "", [["guest", "1234", "rogue"]]],
            ["host", "?room=5678", [["guest", "5678"]]],
        ] as const) {
            const calls: string[][] = [];
            runInNewContext(`${script}\nloadGame({}); loadGame({}); pendingRoom.current();`, {
                useCallback: (fn: unknown) => fn,
                loadRun: () => {},
                resumed: { current: false },
                pendingRoom: {},
                URLSearchParams,
                location: { search, pathname: "/games" },
                history: { replaceState: () => {} },
                readRoomRecord: () => ({ role, code: "1234", origin: "rogue" }),
                hostRoom: (...args: string[]) => calls.push(["host", ...args]),
                joinRoom: (...args: string[]) => calls.push(["guest", ...args]),
                setOnline: () => {},
                setRoom: () => {},
                askNick: () => {},
            });
            assert.deepEqual(calls, expected, "저장된 방이나 초대 링크를 잘못 열었다");
        }
    }

    // ── ② 돌아온 방장은 **이미 앉은 손님을 다시 안 앉힌다** — 판에 이미 있다
    //
    // 손님이 하나뿐이던 시절에는 「동료가 있는가」(`heroes.length > 1`)만 보면 됐다.
    // 정원이 늘며 **그 손님인지**(자리표)를 가려야 한다 — 안 그러면 셋째 손님이 인사할
    // 때 둘째 손님 자리에 `setNick` 을 걸게 된다.
    {
        const at = SRC.indexOf('m?.t === "hello"');
        assert.ok(at > 0, "방장이 인사를 받는 자리를 못 찾았다");
        const body = SRC.slice(at, SRC.indexOf('m?.t === "bye"', at));
        assert.match(
            body,
            /already > 0\s*\)\s*\{[\s\S]*?setNick\(s,\s*already,\s*m\.nick\)/,
            "이미 앉아 있는 손님을 자리표로 못 찾는다 — 엉뚱한 자리에 `setNick` 을 건다",
        );
        assert.match(body, /joinGame\(s, origin, m\.nick,/, "새로 오는 손님에게 `joinGame` 을 안 부른다");
        assert.match(body, /t: "init", state: serialize\(g\)/, "돌아온 손님에게 판을 안 돌려준다");
    }

    // ── ③ 방장의 판은 **저장에 남는다** — 손님이 든 채로
    {
        assert.match(
            SRC,
            /if \(online === "guest"\) \{\n\s*setSaveFailed\(false\);\n\s*return;\n\s*\}\n\s*if \(state\.phase === "playing"\) \{\n\s*setSaveFailed\(!save\(state\)\);/,
            "방장이 제 판을 저장하는 자리가 없다 — 창을 닫으면 손님 자리까지 사라진다",
        );
    }
});

test("같은 Safari의 초대 탭은 방장 탭과 역할 저장이 분리된다", () => {
    assert.match(SRC, /sessionStorage\.getItem\(ROOM_KEY\)/, "방 상태를 탭별 sessionStorage 에서 읽지 않는다");
    assert.match(SRC, /sessionStorage\.setItem\(ROOM_KEY/, "방 상태를 탭별로 저장하지 않는다");
    assert.match(SRC, /const validInvite = invited && \/\^\\d\{4\}\$\/\.test\(invited\) \? invited : null;[\s\S]*?if \(!validInvite\) \{[\s\S]*?readRoomRecord\(\)/, "초대 링크를 기존 방 상태보다 먼저 처리하지 않는다");
    assert.match(SRC, /if \(validInvite\) \{[\s\S]*?void joinRoom\(validInvite\)/, "초대 링크가 있으면 해당 방에 합류하지 않는다");
    assert.match(SRC, /localStorage\.removeItem\(ROOM_KEY\)/, "옛 공유 저장소를 비우지 않아 다음 탭이 방 역할을 이어받는다");

    // 이름이 없는 첫 방문도 prompt 없이 입장하며, prompt 미지원 환경에서도 흐름이 안 끊긴다.
    const start = SRC.indexOf("function askNick(");
    const end = SRC.indexOf("/**", start);
    const script = ts.transpile(SRC.slice(start, end), { target: ts.ScriptTarget.ES2020 });
    let prompts = 0;
    const context = {
        savedNick: () => undefined, NICK_MAX: 4,
        window: { prompt: () => { prompts++; throw new Error("prompt() is not supported"); } },
    };
    assert.equal(runInNewContext(script + "\naskNick(false);", { ...context }), undefined, "이름 없는 첫 입장에서 예외가 났다");
    assert.equal(prompts, 0, "이름을 묻지 않는 입장에서 prompt를 호출했다");
    assert.equal(runInNewContext(script + "\naskNick();", { ...context }), undefined, "prompt 미지원 브라우저에서 입장이 중단된다");
});

test("온라인 방 코드는 숫자 네 자리만 입력할 수 있다", () => {
    assert.match(SRC, /label: "온라인 방 들어가기"[\s\S]*?setSheet\("roomCode"\)/, "방 입장 메뉴가 숫자 코드 입력 화면을 열지 않는다");
    assert.match(SRC, /type="tel"[\s\S]*?inputMode="numeric"[\s\S]*?pattern="\[0-9\]\*"[\s\S]*?maxLength=\{4\}/, "모바일 숫자 키보드나 네 자리 제한이 없다");
    assert.match(SRC, /value\.replace\(\/\\D\/g, ""\)\.slice\(0, 4\)/, "문자나 다섯 번째 숫자를 입력값에서 거르지 않는다");
    assert.match(SRC, /if \(!\/\^\\d\{4\}\$\/\.test\(roomCodeInput\)\) return;/, "네 자리 숫자가 아니어도 방 입장을 제출할 수 있다");
});

test("Safari 화면 복귀 시 손님은 즉시 다시 잇고 방장은 신호 연결을 복구한다", () => {
    const start = SRC.indexOf("const bindGameWindow = useCallback(");
    const closing = "}, [joinRoom, note, retry, stopAllHolds, stopHold]);";
    const end = SRC.indexOf(closing, start) + closing.length;
    const script = ts.transpile(SRC.slice(start, end), { target: ts.ScriptTarget.ES2020 });
    const document = Object.assign(new EventTarget(), { visibilityState: "visible" });
    const window = new EventTarget();
    const recovered: unknown[] = [];
    const destroyed: unknown[] = [];
    const pending: (() => void)[] = [];
    const peer = { disconnected: true, destroyed: false, reconnect: () => recovered.push("host") };
    const net = { current: { role: "host", peer } };
    const netAttempt = { current: 0 };
    let now = 0;
    let typing = 0;
    let starts = 0;
    const bind = runInNewContext(`${script}\nbindGameWindow;`, {
        useCallback: (fn: unknown) => fn,
        document, window, net, netAttempt,
        pendingRoom: { current: () => starts++ },
        queueMicrotask: (fn: () => void) => pending.push(fn),
        keyboardHandler: { current: () => typing++ },
        activeProjectile: {},
        Date: { now: () => now },
        PING_MS: 10,
        readRoomRecord: () => ({ code: "1234", origin: "rogue" }),
        setLinked: () => {},
        note: () => {},
        retry: (_peer: unknown, reconnect: () => void, delay: number) => { assert.equal(delay, 0); reconnect(); },
        joinRoom: (...args: string[]) => recovered.push(args),
        stopAllHolds: () => {},
        stopHold: () => {},
        destroyPeer: (peer: unknown) => { assert.equal(net.current, null); destroyed.push(peer); },
    });
    bind({})();
    assert.equal(starts, 0);
    net.current = { role: "host", peer };
    const cleanup = bind({});
    pending.forEach(run => run());
    assert.equal(starts, 1, "다시 붙이는 동안 방 접속이 중복되었다");

    const restore = (away: number) => {
        document.visibilityState = "hidden";
        document.dispatchEvent(new Event("visibilitychange"));
        now += away;
        document.visibilityState = "visible";
        window.dispatchEvent(new Event("pageshow"));
    };
    restore(5);
    assert.deepEqual(recovered, [], "짧은 화면 전환에도 다시 접속했다");
    restore(10);
    net.current = { role: "guest", peer };
    restore(10);
    assert.deepEqual(recovered, ["host", ["1234", "rogue"]]);
    window.dispatchEvent(new Event("keydown"));
    cleanup();
    restore(10);
    window.dispatchEvent(new Event("keydown"));
    assert.equal(typing, 1, "화면을 나간 후에도 키를 받는다");
    assert.deepEqual(recovered, ["host", ["1234", "rogue"]], "화면을 나간 후에도 방으로 재진입한다");
    assert.deepEqual(destroyed, [peer, peer]);
    assert.equal(netAttempt.current, 2, "늦게 끝난 연결을 취소하지 않았다");
});

test("손님은 방장의 직업을 보고 고른다 — 고르기 전에는 자리에 안 앉는다", async () => {
    // ── 연결이 늦어도 선택 화면은 먼저 열고, 파티 응답이 와도 미리 고른 직업을 초기화하지 않는다.
    {
        const start = SRC.indexOf("const joinRoom = useCallback(");
        const end = SRC.indexOf("// iOS Safari", start);
        const timing = SRC.slice(SRC.indexOf("const PING_MS ="), SRC.indexOf("function destroyPeer"));
        const watchConn = SRC.slice(SRC.indexOf("function watchConn("), SRC.indexOf("/** 판을 넘어 남는 기록"));
        const joinRoom = SRC.slice(start, end).replace('const { Peer } = await import("peerjs");', 'const Peer = TestPeer;');
        const script = ts.transpile(`${timing}${watchConn}${joinRoom}\njoinRoom("1234");`, { target: ts.ScriptTarget.ES2020 });
        const peerEvents = new Map<string, (...args: any[]) => void>();
        const connEvents = new EventEmitter();
        const sent: unknown[] = [];
        const conn = {
            open: false,
            on: (event: string, fn: (...args: any[]) => void) => connEvents.on(event, fn),
            send: (msg: unknown) => sent.push(msg),
            close() {
                this.open = false;
                connEvents.emit("close");
                connEvents.removeAllListeners();
            },
        };
        function openConnection() {
            peerEvents.get("open")!();
            conn.open = true;
            connEvents.emit("open");
        }
        let sheet = "none";
        let originFor: any = { t: "new" };
        let party: unknown[] = [];
        let saved: string | undefined;
        let status: string | null = null;
        let peerOptions: any;
        let retries = 0;
        let linked = false;
        let now = 0;
        const ticks = new Map<number, () => void>();
        let timerId = 0;
        function receiveHeartbeats(ms: number) {
            for (const until = now + ms; now < until;) {
                now += 2000;
                connEvents.emit("data", { t: "ping" });
                for (const [id, tick] of [...ticks]) {
                    if (ticks.delete(id)) tick();
                }
            }
        }
        const iceConfig = { iceServers: [{ urls: "turns:turn.example:443" }] };
        const net = { current: null };
        const context = {
            TestPeer: class { constructor(options: any) { peerOptions = options; } on(event: string, fn: (...args: any[]) => void) { peerEvents.set(event, fn); } connect() { return conn; } },
            useCallback: (fn: unknown) => fn, net, netAttempt: { current: 0 },
            loadOnlineConfig: async () => ({ config: iceConfig, relay: false }),
            watchPeer: () => {}, setNetStatus: (value: any) => { status = typeof value === "function" ? value(status) : value; }, onlineErrorMessage: (type: string) => type,
            Date: { now: () => now },
            setTimeout: (fn: () => void) => { ticks.set(++timerId, fn); return timerId; }, clearTimeout: (id: number) => ticks.delete(id),
            savedOrigin: () => saved, writeRoomRecord: () => {},
            setOnline: () => {}, setRoom: () => {}, setLinked: (value: boolean) => { linked = value; },
            setRoomParty: (value: unknown[]) => { party = value; },
            setOriginFor: (value: any) => { originFor = typeof value === "function" ? value(originFor) : value; },
            setSheet: (value: string) => { sheet = value; },
            retry: () => { retries++; net.current = null; conn.close(); }, note: () => {}, resetRunInput: () => {},
            stateRef: { current: null }, deserialize: (state: unknown) => state, setState: () => {}, guestKey: () => "guest",
            savedNick: () => "손님", loadChest: () => null,
            PEER_PREFIX: "test-", ORIGINS: { knight: {} }, cleanNick: (value: string) => value,
        };
        await runInNewContext(script, { ...context });
        assert.equal(peerOptions.config, iceConfig, "발급된 중계 설정을 실제 게스트 Peer에 적용하지 않았다");
        assert.equal(sheet, "origins", "방장 응답 전에는 직업 화면이 전혀 안 열린다");
        const selection = originFor;
        openConnection();
        assert.equal((sent[0] as { t: string }).t, "peek", "선택 전에 방장 정보를 묻지 않는다");
        connEvents.emit("data", { t: "room", party: [{ origin: "knight", nick: "방장" }] });
        assert.equal(party.length, 1, "방장 정보를 선택 화면에 반영하지 않는다");
        assert.equal(originFor, selection, "방장 응답이 오면 선택 화면을 다시 초기화한다");
        receiveHeartbeats(32000);
        assert.equal(retries, 0, "방장 정보를 받은 뒤에도 입장 시간 초과로 재시도한다");
        peerEvents.get("error")!({ type: "peer-unavailable" });
        assert.equal(status, "peer-unavailable", "방 번호 오류를 연결 중으로 숨긴다");
        assert.equal(retries, 1, "방 번호 오류 후 재시도하지 않는다");

        await runInNewContext(script, { ...context });
        openConnection();
        receiveHeartbeats(28000);
        assert.equal(status, "방장 정보를 받는 중…", "방장 정보를 받기 전에 시간 제한보다 일찍 재시도한다");
        receiveHeartbeats(2000);
        assert.equal(status, "room-timeout", "heartbeat만 오고 방 정보가 안 와도 무한 대기한다");
        assert.equal(retries, 2, "입장 시간 초과 뒤 재시도하지 않는다");
        assert.equal(ticks.size, 0, "입장 시간 초과 뒤에 기존 연결 점검이 남는다");

        saved = "rogue";
        sheet = "none";
        await runInNewContext(script, { ...context });
        assert.equal(sheet, "none", "이미 직업을 고른 재접속자에게도 다시 선택을 묻는다");
        openConnection();
        connEvents.emit("data", { t: "init", state: { phase: "playing", heroes: [] } });
        receiveHeartbeats(32000);
        assert.equal(linked, true, "판을 받은 뒤에도 입장 시간 초과로 연결이 끊긴다");
        assert.equal(retries, 2, "판을 받은 뒤에도 입장 시간 초과로 재시도한다");
        net.current = null;
        conn.close();

        const pendingNet = { current: null };
        const attempt = { current: 0 };
        let finishConfig!: (value: { config: {}; relay: boolean }) => void;
        const pending = runInNewContext(script, {
            ...context, net: pendingNet, netAttempt: attempt,
            loadOnlineConfig: () => new Promise((resolve) => { finishConfig = resolve; }),
        });
        attempt.current++; // 중계 설정을 불러오는 동안 선택창을 닫았다.
        finishConfig({ config: {}, relay: false });
        await pending;
        assert.equal(pendingNet.current, null, "나간 뒤 늦게 받은 설정으로 연결을 다시 열었다");
    }

    // ── ① 규약에 물음과 답이 둘 다 있다
    //
    // 정원이 늘며 답(`room`)이 **방장 하나**가 아니라 **지금 있는 모두**를 실어야 한다 —
    // 셋째로 들어오는 사람은 방장뿐 아니라 먼저 온 둘도 보고 고른다.
    {
        assert.match(SRC, /\|\s*\{\s*t:\s*"peek"\s*\}/, "규약에 `peek` 이 없다 — 물어볼 길이 없으면 고르는 화면이 방장을 모른다");
        assert.match(SRC, /\|\s*\{\s*t:\s*"room";\s*party:\s*\{\s*origin:\s*HeroOrigin[^}]*\}\[\]\s*\}/, "규약에 답(`room`)이 없다");
    }

    // ── ② 방장은 `peek` 에 **지금 있는 모두**로 답하되, **자리는 안 준다**
    {
        const at = SRC.indexOf('m?.t === "peek"');
        assert.ok(at > 0, "방장이 `peek` 을 안 듣는다");
        const body = SRC.slice(at, SRC.indexOf('m?.t === "hello"', at));
        assert.match(body, /send\(\{\s*t:\s*"room",\s*party:/, "물어봤는데 지금 있는 사람들을 안 준다");
        assert.ok(!/joinGame|setLinked\(true\)/.test(body), "물어보기만 했는데 자리에 앉혔다 — 고르기 전에 동료가 선다");
    }

    // ── ③ 손님은 **직업이 없으면** 인사 대신 물음을 보낸다
    {
        const open = SRC.indexOf('conn.on("open", () => {', SRC.indexOf("const joinRoom"));
        assert.ok(open > 0, "손님이 잇는 자리를 못 찾았다");
        const body = SRC.slice(open, SRC.indexOf('conn.on("data"', open));
        // **클로저의 `origin` 만 보면 안 된다** — 붙은 뒤에 고르고서 끊기면 그 값은 여전히
        // 비어 있어서, 다시 이을 때마다 고르기 창이 뜬다. 적어 둔 것을 같이 본다.
        assert.match(body, /const mine = origin \?\? savedOrigin\(code\)/, "보낼 때 적어 둔 직업을 안 읽는다");
        assert.match(body, /conn\.send\(\s*mine\b/, "손님이 고른 직업 유무로 갈라 보내지 않는다");
        assert.match(body, /t:\s*"hello",\s*origin: mine/, "고른 뒤에 보내는 인사가 없다");
        assert.match(body, /t:\s*"peek"/, "안 골랐을 때 보내는 물음이 없다");
    }

    // ── ④ **판을 받아야 이어진 것**이다 — `open` 만으로 `linked` 를 세우지 않는다
    {
        const open = SRC.indexOf('conn.on("open", () => {', SRC.indexOf("const joinRoom"));
        assert.ok(open > 0, "손님이 잇는 자리를 못 찾았다");
        const body = SRC.slice(open, SRC.indexOf('conn.on("data"', open));
        assert.ok(
            !/setLinked\(true\)/.test(body),
            "붙자마자 이어졌다고 친다 — 아직 자리도 없는데 키가 먹어 방장이 없는 영웅을 움직인다",
        );
        const init = SRC.indexOf('m?.t === "init"', open);
        assert.ok(init > 0, "손님이 판을 받는 자리를 못 찾았다");
        assert.match(
            SRC.slice(init, SRC.indexOf('m?.t === "cmd"', init)),
            /setLinked\(true\)/,
            "판을 받고도 이어졌다고 안 친다",
        );
    }

    // ── ⑤ **판을 받기 전에는 남의 걸음을 안 듣는다**
    //
    // 물어보기만 하는 동안에도 줄은 열려 있어서, 방장이 제 걸음을 실어 보내는 `cmd` 가
    // 그대로 날아온다. 거르지 않으면 **아직 손님도 아닌 사람의 제 저장 판**이 남의
    // 걸음으로 굴러간다.
    {
        assert.match(SRC, /m\?\.t === "cmd" && m\.cmd && joined/, "판을 받기 전에 온 명령을 그대로 적용한다");
        const init = SRC.indexOf('m?.t === "init"', SRC.indexOf("const joinRoom"));
        assert.match(
            SRC.slice(init, SRC.indexOf('m?.t === "cmd"', init)),
            /joined = true/,
            "판을 받고도 문이 안 열린다 — 손님이 영영 멈춘다",
        );
    }

    // ── ⑥ **이미 고른 사람에게는 다시 안 묻는다**
    //
    // 고른 뒤에 끊기면 다시 잇는 길도 `joinRoom` 을 지나는데, 그때 넘어오는 `origin` 은
    // **처음 붙을 때의 값**이라 비어 있다. 적어 둔 것을 안 보면 끊길 때마다 고르기 창이
    // 뜨고, 이미 판에 앉아 있는 사람에게 그 창은 아무 뜻이 없다.
    {
        assert.match(SRC, /function savedOrigin\(code: string\)/, "적어 둔 직업을 읽는 자리가 없다");
        // 다시 이을 때 **적어 둔 것을 덮어쓰지 않는다**.
        assert.match(
            SRC,
            /const chosen = origin \?\? savedOrigin\(code\);/,
            "다시 이으면서 적어 둔 직업을 빈 값으로 덮는다 — 고른 것이 날아간다",
        );
        const at = SRC.indexOf('m?.t === "room"', SRC.indexOf("const joinRoom"));
        assert.ok(at > 0, "손님이 방장의 답을 듣는 자리를 못 찾았다");
        const body = SRC.slice(at, SRC.indexOf('m?.t === "init"', at));
        assert.match(body, /const already = savedOrigin\(code\);/, "답을 받고도 이미 고른 것을 안 본다");
        assert.match(body, /if \(already\) \{[\s\S]*?t: "hello"/, "이미 골랐는데 인사 대신 고르기 창을 띄운다");
    }

    // ── ⑦ 받은 파티를 **고르는 화면에 적는다**
    {
        assert.match(SRC, /setRoomParty\(/, "받은 파티를 어디에도 안 담는다");
        assert.match(SRC, /방장은 /, "고르는 화면에 방장이 누구인지를 안 적는다");
        // 이름과 직업은 **한 자리에서** 그린다(`OriginTag`) — 화면마다 따로 이어 붙이면
        // 어느 날 한 곳만 이름이 빠진다. `roomParty` 를 **돌며** 적어야 방장뿐 아니라
        // 먼저 들어온 손님들도 보인다.
        assert.match(
            SRC,
            /roomParty\.map\(\(p, i\) => \([\s\S]{0,400}OriginTag origin=\{p\.origin\} nick=\{p\.nick\}/,
            "고르는 화면에 지금 파티의 직업과 이름을 같이 안 적는다",
        );
    }
});

test("온라인 방장은 방을 열기 전에 시작 직업을 고른다", () => {
    const at = SRC.indexOf('label: "온라인 방 만들기"');
    assert.ok(at > 0, "온라인 방 만들기 단추가 없다");
    const body = SRC.slice(at, SRC.indexOf('label: "온라인 방 들어가기"', at));
    assert.match(body, /setOriginFor\(\{ t: "host" \}\)/, "방장이 직업 선택 없이 방을 연다");
    assert.doesNotMatch(body, /hostRoom\(\)/, "방 만들기 단추가 직업 선택 전 방을 연다");
    assert.match(SRC, /if \(f\.t === "host"\) \{[\s\S]*?startWithOrigin\(origin\);[\s\S]*?hostRoom\(\)/, "고른 방장 직업으로 새 판과 방을 함께 열지 않는다");
});

test("온라인 다음 판에서는 연결된 모두가 직업을 다시 고른다", () => {
    // ── 방장이 먼저 고르고, 이어진 손님들에게 같은 선택 판을 연다.
    {
        const at = SRC.indexOf("const startWithOrigin = useCallback");
        assert.ok(at > 0, "직업을 골라 새 판을 여는 자리가 없다");
        const body = SRC.slice(at, SRC.indexOf("const restart = useCallback", at));
        assert.match(body, /online === "host" && beginRematch\(origin\)/, "방장이 손님들의 다음 직업 선택을 열지 않는다");
        assert.doesNotMatch(body, /closeRoom\(/, "새 판을 열면서 온라인 방을 닫는다");
    }

    assert.match(SRC, /\{ t: "rematch"; round: number; origin\?: HeroOrigin; party\?:/, "다음 판 직업 선택 메시지가 없다");
    assert.match(SRC, /broadcast\(\{ t: "init", state: serialize\(next\) \}\)[\s\S]*?broadcast\(\{ t: "rematch", round, party:/, "방장이 새 판을 먼저 열고 손님에게 직업 선택을 알리지 않는다");
    assert.match(SRC, /conn\.send\(\{ t: "rematch", round: f\.round, origin \}/, "손님이 고른 직업을 방장에게 보내지 않는다");
    assert.match(SRC, /plan\.picks\.set\(key, m\.origin\)[\s\S]*?joinGame\(current, m\.origin!, guest\.nick, guest\.chest, guest\.guestKey\)/, "새 판에 새로 고른 손님 직업을 적용하지 않는다");
    assert.match(SRC, /broadcast\(\{ t: "rematch", round: plan\.round, party:/, "다른 손님의 직업 선택 현황을 알리지 않는다");
    assert.doesNotMatch(SRC, /const live = new Set\(n\.guests\.values\(\)\);[\s\S]*?beginRematch/, "새 판 초대 명단을 현재 연결된 손님으로만 제한한다");
    assert.match(SRC, /returningToRematch = plan\?\.guests\.some[\s\S]*?conn\.send\(\{ t: "rematch"/, "새 판 직전에 끊긴 손님에게 재접속 후 선택 라운드를 다시 보내지 않는다");

    // ── 손님은 독자적으로 판을 열거나 방을 나가지 않고 방장의 새 판을 기다린다.
    const at = SRC.indexOf("const restart = useCallback");
    assert.ok(at > 0, "새 판을 여는 자리가 없다");
    const body = SRC.slice(at, SRC.indexOf("const copySeedLink", at));
    assert.match(
        body,
        /if \(online === "guest"\) \{[\s\S]*?note\("방장이 새 판을 열기를 기다린다\."\);[\s\S]*?return;/,
        "손님이 방을 유지한 채 방장의 새 판을 기다리지 않는다",
    );
    assert.doesNotMatch(body, /closeRoom\(/, "손님의 새 판 대기가 방을 닫는다");
});

test("같은 방의 새 판 init은 손님의 남은 입력 모드를 비운다", () => {
    const at = SRC.indexOf('m?.t === "init"', SRC.indexOf("const joinRoom"));
    assert.ok(at > 0, "손님이 방장의 init을 받는 자리가 없다");
    const body = SRC.slice(at, SRC.indexOf('m?.t === "cmd"', at));
    assert.match(
        body,
        /stateRef\.current\?\.phase !== "playing" && s\.phase === "playing"\) resetRunInput\(\)/,
        "게임 오버 뒤 새 판을 받아도 손님의 남은 입력 상태를 비우지 않는다",
    );
    assert.match(SRC, /const resetRunInput[\s\S]*?stopAllHolds\(\)[\s\S]*?setModes\(\["none", "none"\]\)[\s\S]*?setSheet\("none"\)/, "새 판에서 키 반복·책상·패널 상태를 함께 비우지 않는다");
});
