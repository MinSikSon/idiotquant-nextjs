# 투자 빌드

투자 빌드는 스크리너 필터를 스킬 트리로 고르는 기능이다. 사용자는 포인트 10개를 스킬 11개에 나눠 찍는다. 찍은 레벨은 기존 스크리너 필터값으로 바뀐다. 같은 빌드를 스크리너와 무료 종목 메일(`/mailing`)이 함께 쓴다.

화면 규칙은 [반복 UI 수정 방지 규칙](ui-request-rules.md)의 투자 빌드 항목에 있다.

## 데이터 모양

모든 것은 `app/(screener)/screener/build.ts` 한 파일에서 정한다.

- `Build`는 `Record<SkillId, number>`다. 값은 스킬마다 찍은 레벨이고, 0은 찍지 않았다는 뜻이다.
- `SKILLS` 배열이 스킬의 정의이자 순서다. 이 순서가 저장 형식의 자리 순서다.
- `BUILD_POINTS = 10`이 포인트 한도다.
- 레벨의 `patch`는 `ScreenerFilters`의 일부다. 레벨 값은 상세 필터의 프리셋과 같다. 그래서 빌드를 적용한 뒤 상세 필터를 열어도 같은 칩이 켜져 있다.

## 스킬

| 순서 | `id` | 트리 | 단 | 선행 조건 | 레벨 | 필터 | 줄 세우기 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `pbr` | 가치 | 1 | 없음 | PBR 1.0, 0.7, 0.5배 이하 | `maxPbr` | 낮을수록 위 |
| 2 | `per` | 가치 | 2 | `pbr` 1 | PER 15, 10, 5배 이하 | `maxPer` | 낮을수록 위 |
| 3 | `ncav` | 가치 | 3 | `pbr` 2 | NCAV 비율 0.7, 1.0, 1.5 이상 | `minNcav` | 높을수록 위 |
| 4 | `profit` | 수익 | 1 | 없음 | 적자 제외 | `excludeDeficit` | 없음 |
| 5 | `roe` | 수익 | 2 | `profit` 1 | ROE 5, 10, 15% 이상 | `minRoe` | 높을수록 위 |
| 6 | `cash` | 수익 | 3 | `roe` 2 | 현금 소진 제외 | `excludeCashBurn` | 없음 |
| 7 | `clean` | 안전 | 1 | 없음 | 관리·정지·상폐 예정 제외 | `excludeManaged`, `excludeHalted`, `excludeDelisting` | 없음 |
| 8 | `mktcap` | 안전 | 2 | `clean` 1 | 국내 500억, 1,000억, 5,000억 이상. 미국 50M, 100M, 500M달러 이상 | `minMarketCap` | 없음 |
| 9 | `liquid` | 안전 | 2 | `clean` 1 | 거래대금 국내 3억 원, 미국 10만 달러 미만 제외 | `excludeLowLiquidity` | 없음 |
| 10 | `w52` | 안전 | 3 | `mktcap` 1 | 52주 위치 50, 25, 10% 이하 | `maxW52Pos` | 낮을수록 위 |
| 11 | `outlier` | 안전 | 3 | `liquid` 1 | PER 2배 미만, PBR 0.1배 미만, ROE 50% 초과 제외 | `excludeOutliers` | 없음 |

`outlier`의 기준값은 `filters.ts`의 `hasOutlierValue`에 있다. 이 기준값은 실제 데이터로 검증하지 않았다.

## 규칙을 지키는 함수

화면과 서버는 아래 함수만 거쳐 빌드를 바꾸거나 읽는다.

| 함수 | 하는 일 |
| --- | --- |
| `raise(build, id)` | 선행 조건, 최대 레벨, 포인트 한도를 모두 지킬 때만 한 레벨 올린다. |
| `lower(build, id)` | 한 레벨 내린다. 그 때문에 잠기는 아래 스킬은 0으로 돌린다. |
| `buildFilters(build, country)` | 빌드를 필터값으로 바꾼다. 찍지 않은 스킬의 필터는 끈다. |
| `buildName(build, country)` | 트리마다 가장 높이 찍은 스킬의 `tag`를 이어 이름을 만든다. |
| `readBuildDigits(digits)` | 저장된 숫자를 검사해 `Build`로 되돌린다. 규칙을 어기면 `null`이다. |
| `funnelSteps(build)` | 전체에서 트리를 하나씩 더한 빌드 목록이다. 결과 줄의 단계별 종목 수에 쓴다. |
| `buildVariants(build)` | 화면이 종목 수를 물을 수 있는 빌드를 모두 모은다. 빌드 자신, `funnelSteps`, 스킬별 모든 레벨이 들어간다. |
| `scoreByBuild(rows, build)` | 통과한 종목에 빌드 점수(0~100)와 뽑힌 이유를 매겨 높은 순서로 세운다. 줄 세울 스킬을 찍지 않았으면 `null`이다. |
| `buildTreeView(build)` | 메일에 그릴 줄인 트리다. 트리마다 1~3단, 단마다 왼쪽부터 스킬의 레벨과 잠김을 담는다. |
| `buildConditions(build, country)` | 찍은 레벨의 조건 문구 목록이다. 예: `PBR 1배 이하`. |

빌드 점수는 다음 순서로 계산한다.

1. `rank`가 있고 레벨을 찍은 스킬마다 종목을 줄 세운다. 값이 없는 종목은 그 스킬에서 0점이다.
2. 1등은 1, 꼴찌는 0이 되도록 순위를 0에서 1 사이로 바꾼다.
3. 그 값에 찍은 레벨을 곱해 더하고, 찍은 레벨의 합으로 나눠 0~100으로 바꾼다.
4. 점수가 같으면 들어온 순서를 지킨다. 메일은 `ncav_ratio` 내림차순으로 넣는다.

뽑힌 이유는 스킬마다 후보 안 순위다. 후보가 10개 이상이면 `상위 8%`, 10개 미만이면 `2위`로 적는다. `w52`는 순위 대신 `바닥에서 18%`처럼 52주 위치를 적는다.

## 저장 형식

빌드는 서버 저장소 없이 숫자 문자열로 옮긴다.

- `buildDigits(build)`는 `SKILLS` 순서대로 레벨을 한 자리씩 이은 11자리다. 예: `21011012000`.
- 공유 코드 `buildCode`는 시장 한 글자(`k` 또는 `u`)와 11자리다. 스크리너 주소 `/screener?b=k21011012000`이 이 빌드를 연다.
- 메일 설정은 `시장:11자리`다. 시장은 `KR`, `US`, `KR,US` 중 하나다. 기본값은 `KR,US:00000000000`이다(`lib/mailingPreferences.ts`).

한 자리에 레벨 하나를 담으므로 최대 레벨은 9를 넘을 수 없다.

## 화면

`app/(screener)/screener/components/InvestmentBuild.tsx`가 트리, 스킬 시트, 결과 줄, 사용법 안내를 그린다. 스타일은 같은 폴더의 `build.module.css`에 있다. 밝은 화면은 연구 노트, 어두운 화면은 별자리로 그린다.

컴포넌트는 종목을 직접 세지 않는다. 부모가 `countFor(build)`로 종목 수를 준다. `null`을 주면 `—`를 표시하고 적용 버튼을 잠근다.

| 쓰는 곳 | `countFor`가 세는 방법 | 적용 버튼 |
| --- | --- | --- |
| 스크리너 `ScreenerScreen.tsx` | 받아 둔 스캔 목록에 `applyFilters(baseList, { ...filters, ...buildFilters(build, country) })` | `이 빌드로 발굴`. 기존 필터 상태로 옮기고 목록으로 돌아간다. |
| 메일 설정 `app/(profile)/mailing/MemberMailingSettings.tsx` | `/api/mailing-preview`가 `buildVariants` 전체를 세어 준 값 | `빌드 적용`. 설정 폼을 제출한다. 후보 수를 누르면 내일 받을 메일을 연다(모바일 시트, 데스크톱 옆 칸). |

사용법 안내는 처음 한 번 자동으로 열린다. 본 적이 있는지는 `localStorage`에 둔다. 다시 보기 메뉴는 없다.

메일 설정 화면의 미리보기는 시장 하나만 센다. 두 시장을 모두 고르면 국내 기준이다.

## 메일

무료 종목 메일은 시장마다 빌드 점수 상위 5개만 싣는다. 나머지는 같은 빌드를 연 스크리너 링크로 보낸다.

1. 결제 Worker(`idiotquant-worker` 저장소의 `idiotquant-backend/src/services/memberMailingDigest.js`)가 구독자 설정을 모아 시장별로 빌드 목록을 만든다.
2. Worker가 프론트 내부 API `GET /api/internal/watchlist-valuation?mode=mailing-picks&market=KR&builds=<11자리>,<11자리>`를 부른다. 한 번에 빌드를 100개까지 보낸다.
3. 프론트는 스캔을 한 번만 불러 빌드마다 `mailingPicks`(`lib/server/mailingScan.ts`)를 계산한다. 규칙에 어긋난 빌드는 응답에서 빠진다. 응답은 빌드마다 아래 모양이다.

	```
	{ count, screener, name, points, conditions, trees, funnel,
	  stocks: [{ ticker, name, score, reasons: [{ label, text }] }] }
	```

4. Worker는 빠진 빌드를 0개로 다룬다. 빌드 정보가 빠지거나 모양이 다른 답은 `validPicks`가 거부하고, 그 회원에게는 메일을 보내지 않는다.
5. Worker의 `memberMailingMessage`(`memberMailingChart.js`)가 메일을 그린다. 빌드 이름 제목, 줄인 트리와 단계별 수가 있는 빌드 카드, 순위·빌드 점수·뽑힌 이유가 붙은 종목 카드, `나머지 M개 보기` 버튼 순서다.

메일은 메일 앱이 지우는 그림자, 그라디언트, SVG를 쓰지 않는다. 트리와 막대는 표와 테두리로 그린다. 어두운 화면용 메일은 따로 없다.

옛 4자리 조건은 D1 마이그레이션 `0056_member_mailing_build.sql`이 11자리로 옮겼다.

## 스킬을 바꿀 때 함께 고칠 곳

스킬 개수나 순서를 바꾸면 저장된 모든 숫자의 뜻이 바뀐다. 기존 스킬 사이에 끼우지 말고 `SKILLS` 끝에 붙인다. 아래 위치는 자릿수를 따로 적어 두었으므로 함께 고친다.

| 위치 | 자릿수를 적은 곳 |
| --- | --- |
| 프론트 `build.ts` | `readBuildDigits`는 `SKILLS.length`를 쓴다. 고칠 것 없음. |
| 프론트 `lib/mailingPreferences.ts` | `buildDigits(EMPTY_BUILD)`를 쓴다. 고칠 것 없음. |
| Worker `memberMailingDigest.js` | `MEMBER_MAILING_PREFERENCE`의 `\d{11}`, 기본값 `KR,US:00000000000`, 응답 검사의 `[ku]\d{11}` |
| Worker `migrations/` | 저장된 설정 끝에 `0`을 붙이는 새 마이그레이션 |
| 테스트 | 프론트 `test/screener-build.test.ts`, `test/screener-filters.test.ts`, `test/screener-guest.test.ts`, `test/watchlist-valuation.test.ts`. Worker `test/member-mailing.test.js`, `test/stripe-checkout.test.js` |

자릿수가 바뀌면 이전에 공유한 스크리너 링크는 열리지 않는다. `readBuildDigits`가 길이가 다른 코드를 버린다.

새 스킬의 필터는 `ScreenerFilters`에 먼저 있어야 한다. `BuildFilters`, `BUILD_OFF`, 상세 필터 화면에도 같은 필터를 넣는다. `excludeOutliers`를 넣은 커밋이 예시다.

## 원정과 빌드 지도의 경계

원정은 떠날 때 종목·빌드 이름·조건 문장·영웅 모습을 `screener_expeditions.trip`에 그대로 적어 둔다. 날짜 계산, 편지, 일지(`lib/expedition.ts`, `lib/server/expedition.ts`)는 이 기록과 일별 종가만 읽고 땅·스킬·코드 모양을 모른다.

빌드 지도를 아는 파일은 `lib/server/expeditionBuild.ts` 하나다. 지도를 바꾸거나 NCAV와 시총을 묶는 조건을 넣을 때는 이 파일의 네 가지만 새 지도에 맞춘다.

| 이름 | 하는 일 |
| --- | --- |
| `openExpeditionBuild` | 저장한 코드를 연다. 못 읽는 세대면 `null` |
| `pick` | 스캔에서 함께 떠날 종목과 이름·조건 문장을 고른다 |
| `brokenRules` | 새 가격에서 벗어난 조건의 문장. 모두 맞으면 `null` |
| `form` | 영웅 모습 |

세대(`SCREENER_BUILD_GENERATION`)를 올려도 이미 떠난 원정은 끝까지 간다. 그때는 ‘조건 밖으로 나갔어요’ 편지만 빠지고, 예전 일지는 ‘다시 입기’ 없이 기록으로 남는다. `test/expedition.test.ts`가 이를 확인한다.

`brokenRules`는 떠난 날 스캔 값에 새 가격을 반영해 시총·PBR·PER·NCAV 비율을 다시 계산한다. 새 조건이 가격에 따라 변하는 다른 값을 쓰면 `repriced`에 더한다.

## 정해 두었지만 만들지 않은 것

아래는 사용자와 정한 다음 단계다. 아직 코드가 없다.

- 포인트는 활동 경험치로 오르는 레벨에서 나온다. 레벨 하나에 포인트 1개다.
- 제안한 레벨 표는 Lv1부터 Lv10까지 누적 0, 20, 50, 100, 170, 260, 370, 500, 650, 820 경험치다.
- 대중적인 빌드를 처음부터 고를 수 있게 프리셋으로 둔다. 후보는 `흑자 기업`(1포인트), `저PBR 흑자`(2), `청산가치 이하`(3), `싸고 버는 회사`(3), `우량 가치`(4), `안전한 바닥권`(5)이다.
- 유료 회원은 10포인트, 기존 메일 구독자는 Lv.3에서 시작한다.
- 지금은 모두 `BUILD_POINTS = 10`으로 고정이다.
