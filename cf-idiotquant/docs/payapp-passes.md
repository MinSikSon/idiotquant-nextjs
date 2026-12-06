# 페이앱 이용권

페이앱은 비사업자 개인도 가입할 수 있지만 정기결제를 쓸 수 없다. 그래서 종목 분석은 자동 갱신 없는 단건 이용권으로 판다.

| 이용권 | 금액 | 기간 |
|---|---|---|
| 1개월 | 13,900원 | 30일 |
| 3개월 | 37,900원 | 90일 |
| 12개월 | 139,000원 | 365일 |

- 결제 금액은 Billing Worker(`src/services/payappCheckout.js`)가 정한다. 프론트의 `app/(profile)/billing/PassPlanPricing.tsx` 는 표시용이라 두 곳을 함께 바꾼다.
- 이용 중에 다시 사면 기존 만료일 뒤에 이어 붙는다. 환불(승인취소)되면 Supabase `restack_payapp_passes` 가 남은 이용권의 기간을 결제 순서대로 다시 계산한다.
- 결제 흐름: `/billing` → Worker `POST /billing/checkout`(provider `payapp`) 가 `payapp_` 주문을 만든다 → 페이앱 JS 결제창(현재 창 이동) → 페이앱이 Worker `/billing/payapp/feedback` 로 통보 → `/billing?session_id=payapp_...` 로 돌아와 결제 확인을 기다린다.
- 휴대전화 결제는 받지 않는다(`openpaytype`). 페이앱 계약상 휴대전화 결제는 당월에만 취소되고 통신비 미납분이 정산에서 차감돼, 14일 환불 약속을 지키기 어렵다.
- 휴대전화번호와 카드 정보는 페이앱 결제창이 받는다. 서비스는 주문번호, 금액, 일시, 페이앱 결제번호(`mul_no`)만 저장한다.
- 환불은 페이앱 판매자 관리 사이트에서 결제를 취소한다. 취소 통보가 오면 이용권이 자동으로 끝난다.

## 켜는 순서

1. Supabase에 Worker 저장소의 `supabase/migrations/20261206090000_payapp_passes.sql` 을 적용한다.
2. Billing Worker Secret에 `PAYAPP_USERID`·`PAYAPP_LINKKEY`·`PAYAPP_LINKVAL`·`PAYAPP_REQUESTKEY` 를 넣고 배포한다.
3. Pages 환경변수 `NEXT_PUBLIC_PAYAPP_CHECKOUT=true` 를 넣고 다시 빌드한다. 이 값이 켜지면 Paddle 화면 대신 이용권 화면이 열리고, 회원 테스트(Paddle Sandbox) 모드는 꺼진다.

## 얼리액세스 (무료 기간)

페이앱 심사가 끝나기 전에는 Pages 환경변수 `NEXT_PUBLIC_EARLY_ACCESS=true` 로 종목 분석을 무료로 연다.

- 로그인한 회원은 결제 확인 없이 종목 검색·발굴·분석·비교·백테스트를 쓴다(`lib/server/researchAccess.ts`). 비로그인 사용자는 그대로 로그인 안내를 본다.
- `/billing` 과 홈 요금제 선택창은 구매 대신 무료 안내를 보여 준다. 관리자(실제 역할 `admin`)는 `/billing` 에서 그대로 페이앱 결제를 시험할 수 있다. 일반 사용자 화면 보기를 켜면 회원과 같은 무료 안내를 본다.
- 종목 분석 화면을 연 회원은 D1 `user_early_access` 에 처음 쓴 시각이 남고, 내 프로필에 얼리액세스 배지가 뜬다. 테이블은 앱이 처음 쓸 때 만든다. 배지는 값을 끈 뒤에도 남는다.
- 끄려면 값을 지우고 다시 빌드한다.
