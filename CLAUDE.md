# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Behavioral Guidelines

**Do not write comments in code.** Express intent through names, structure, and tests. Do not add code comments when creating or changing files.

**Always think in English.** Regardless of the language used in the request, reason and think in English.

**Explain results in Korean.** While thinking in English, write explanations and responses to the user in Korean.

**Read the UI rules before UI work.** Before creating or changing financial screen layouts, headers, buttons, spacing, or collapsible panels, read [반복 UI 수정 방지 규칙](cf-idiotquant/docs/ui-request-rules.md) and apply it alongside existing design guidelines. Preserve these rules during later UI changes; update the relevant rule when the user repeats a design correction. New explicit user requests take precedence.

**Show an example image before coding.** 코드를 고치기 전에 결과물 예시 사진부터 보여주고 사용자의 확인을 받는다. 화면 변경은 실행 중인 앱에 스타일·요소를 임시로 주입하거나 버리는 HTML 목업을 만들어 캡처한다. 화면이 없는 작업은 바뀐 뒤의 출력·응답 예시를 보여준다. 예시는 저장소에 커밋하지 않고, 확인을 받은 뒤에 실제 코드를 고친다(2026-12-02 직접 요청).

**Do not print diffs.** To save tokens, never output `git diff` contents in progress updates or final responses. Report only a file + line-count summary (`git diff --stat`) and reference relevant code as `path:line`. Show a full diff only when the user explicitly asks for it.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

### 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

### 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

### 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

### 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

## Commands

All commands run inside `cf-idiotquant/`:

| Command | Purpose |
|---|---|
| `npm run dev` | Local dev server (`next dev`) |
| `npm run build` | Production build |
| `npx tsc --noEmit` | Type check (pre-push) |
| `npm test` | 단위 테스트 (`test/*.test.ts`, node --test) |

## Folder Structure

```
cf-idiotquant/
├── app/                        # Next.js App Router 페이지
│   ├── (algorithm-trade)/      # 자동매매 / NCAV 스크리너
│   ├── (search)/               # 종목 검색
│   └── api/proxy/[...path]/    # Cloudflare Worker 프록시
├── lib/
│   ├── features/               # Redux Toolkit slices + API 함수
│   │   ├── algorithmTrade/     # 자동매매 상태 (slice + API)
│   │   ├── koreaInvestment/    # KIS 국내 시장 slice
│   │   └── koreaInvestmentUsMarket/ # KIS 미국 시장 slice
│   ├── store.ts                # Redux store
│   ├── hooks.ts                # typed dispatch / selector hooks
│   └── createAppSlice.ts       # createAppSlice wrapper
├── components/                 # 공통 컴포넌트
│   └── utils/financeCalc.ts    # NCAV 비율 계산 유틸
└── public/data/                # 종목 코드 JSON (validCorpCode, usStockSymbols)
```

## Architecture

- **Pages** — `app/` 하위 route별 `page.tsx`. `"use client"` 컴포넌트에서 Redux dispatch.
- **Proxy** — `app/api/proxy/[...path]/route.ts` 가 모든 백엔드 호출을 `NEXT_PUBLIC_WORKER_BASE_URL`로 포워딩.
- **Redux pattern** — `createAppSlice` + `create.asyncThunk`. fulfilled/rejected 핸들러에서 `result?.success === false` 시 throw해서 rejected 상태로 전환.
- **D1 NCAV section** — `algorithmTrade` slice의 `ncavDailyList` / `ncavDailyDates` 상태. `/ncav/daily` 배포된 엔드포인트 사용. `/ncav/daily/dates` 미배포 시 `reqDiscoverNcavDates` thunk로 클라이언트 자동 탐색.
- **로그인** — NextAuth(JWT 세션) + D1 어댑터. 제공자는 **카카오·구글 둘**이며 `auth.config.ts` 한 곳에서 정한다. 둘 다 `allowDangerousEmailAccountLinking: true` — **한쪽만 켜면 같은 이메일로 두 번째 제공자를 눌렀을 때 로그인이 막힌다**(OAuthAccountNotLinked). 구글 자격증명은 **이미 있던 `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` 을 먼저 읽고**, 없으면 next-auth 규약(`AUTH_GOOGLE_ID`/`AUTH_GOOGLE_SECRET`)으로 떨어진다 — 같은 값을 두 이름으로 두지 않기 위해서다. 새 제공자를 붙일 때는 환경변수, 로그인 버튼(`components/authButton.tsx`), 개인정보 처리방침의 수집항목·위탁 목록을 함께 고친다. 재가입 쿨다운(`/user/withdraw-status`)은 워커가 `kakaoId` 로만 조회하므로 **지금은 카카오만 막는다**. **이름(`NEXT_PUBLIC_MASTER`)으로 권한을 판단하지 말 것** — 프로필 이름은 본인이 바꿀 수 있고 같은 이름의 다른 계정도 있다. 이름은 `realAdmin` 과 **함께** 써서 "여러 관리자 중 그 한 명" 을 가리는 데만 쓴다(`isMasterUser`).
- **화면 번역** — 브라우저에는 `i18n/client-messages.ts` 에 적은 묶음만 보낸다. 공통 화면 몫은 `shellNamespaces`, 페이지 몫은 `routeNamespaces` 이고 각 페이지 `layout.tsx` 의 `<RouteMessages route>` 가 더한다. 클라이언트 컴포넌트에서 새 `useTranslations` 묶음을 쓰면 여기에도 적는다. 빠지면 `test/client-messages.test.ts` 가 실패한다. 클라이언트로 가는 `lib/` 코드에서 `ko.json` 을 통째로 넘기지 말고 `{ strategies: ko.strategies }` 처럼 쓰는 묶음만 넘긴다.
- **Admin 미리보기** — `lib/viewAsUser.ts` (localStorage + 커스텀 이벤트). 관리자가 일반 사용자에게 보이는 메뉴를 확인하는 모드로, **표시만 접고 권한은 건드리지 않는다**. `middleware.ts` 는 이 값을 모르고 `/admin`·`/balance`·`/compare`·`/screener/legacy` 는 그대로 열린다. 예전 `/backtest`·`/etfs` 주소는 화면을 지웠고 middleware 가 `/screener` 로 보낸다. `/compare`(종목 비교)와 `/screener/legacy`(기존 스크리너)는 관리자 전용이며 일반 사용자에게는 버튼·링크도 숨긴다. 일반 사용자의 예전 스크리너 공유 링크는 `/build`(빌드 코드가 있을 때) 또는 `/screener` 로 보낸다. 역할로 잠근 동작(회원 탈퇴 차단 등)은 미리보기가 아니라 **실제 역할**(`realAdmin`)로 판단할 것.

## PR 생성 규칙

작업 완료 후 PR을 만들기 전에 항상 기존 PR 상태를 확인한다.

1. `mcp__github__list_pull_requests` (state: `all`, head: 현재 브랜치)로 기존 PR을 조회한다.
2. **PR이 없거나 open 상태**이면 현재 브랜치에서 바로 PR을 생성한다.
3. **PR이 이미 merged**이면 (`merged_at` 값이 있으면 merged로 판단):
   - `git fetch origin main` 후 `git rebase origin/main` 으로 브랜치를 main tip에 맞춘다.
   - `git push -u origin <branch> --force-with-lease` 로 푸시한다.
   - 미반영 커밋(`git log origin/main..HEAD`)이 있으면 새 PR을 생성한다.
   - 미반영 커밋이 없으면 PR 생성 없이 사용자에게 알린다.
4. PR base는 항상 `main`으로 한다.

## 모델별 특화 가이드

모델별 프롬프팅 지침은 분리된 파일을 참고하세요:
- **[CLAUDE-opus.md](CLAUDE-opus.md)** — Opus 4.8 프롬프팅 가이드
- **[CLAUDE-fable.md](CLAUDE-fable.md)** — Fable 5 프롬프팅 가이드
