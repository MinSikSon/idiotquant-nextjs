# 회원 무료 종목 메일

회원은 스크리너의 원정 창에서 **편지를 메일로도 받기**를 눌러 수신을 신청합니다. Cloudflare 수신 주소 인증이 필요한 회원은 인증 메일의 링크를 엽니다. 수신 설정에서 인증 상태를 확인할 수 있으며, 다음 정기 작업도 인증 완료를 확인합니다. 주소는 한 개만 활성화됩니다. 같은 화면에서 수신을 해제할 수 있습니다.

관리자는 **어드민 대시보드 → 발송 종목 관리**에서 공통 발송 목록과 메일 제목·안내 문구를 관리하고 실제 메일 본문을 미리 볼 수 있습니다. 지정한 주소로 현재 입력 내용의 테스트 메일을 보낼 수 있습니다. 테스트 발송은 정기 발송 이력에 기록되지 않습니다. 저장한 문구는 다음 발송부터 적용됩니다. 미리보기와 정기·테스트 메일은 최근 완료 분기까지 12개 분기의 주가와 S-RIM·PER·NCAV 적정가를 차트로 표시합니다. 발송 시 분기 기록을 다시 조회합니다. 오전 9시(KST) 작업은 활성 수신 주소마다 하루 한 번, 해당 목록의 분기 차트를 발송합니다. 발송 목록이 비어 있으면 건너뛰고, 모든 종목의 분기 주가를 조회하지 못하면 발송 오류를 기록합니다.

## 영웅의 편지

메일은 원정 나간 영웅의 편지로 시작합니다. 결제 Worker가 발송 직전에 프론트의 `GET /api/internal/watchlist-valuation?mode=expeditions&accounts=<회원 최대 4명>&locale=<언어>`로 회원마다 편지 카드를 받습니다. 글은 프론트가 받는 사람 언어로 완성해 주고 Worker는 그대로 그립니다. 카드를 못 받으면 편지 없이 종목 메일만 보냅니다. 영웅 그림은 `public/images/expedition/`의 PNG를 씁니다.

전체 시장 스캔은 약 15일 주기라, 편지와 일지의 등락은 함께 떠난 종목의 일별 종가로 계산합니다.

원정 기록은 D1 `screener_expeditions`에 둡니다(Worker 마이그레이션 `0062_screener_expeditions.sql`). 프론트도 처음 쓸 때 같은 테이블을 만듭니다. 프론트와 Worker는 어느 쪽을 먼저 배포해도 됩니다.

## 운영 적용

1. Worker 저장소의 `idiotquant-backend/`에서 D1 마이그레이션 `0050_member_mailing.sql`과 `0051_member_mailing_format.sql`을 순서대로 적용합니다. 기존 운영 환경에는 Worker 배포 전에 `0051`을 적용합니다.
2. 결제 Worker `idiotquant-billing`에 프론트 주소인 `MEMBER_MAILING_ORIGIN`, 발신 주소인 `WATCHLIST_EMAIL_FROM`, 프론트와 공유하는 `BILLING_INTERNAL_JWT_SECRET`을 설정합니다. Cloudflare 발신 도메인과 `WATCHLIST_EMAIL` 바인딩으로 실제 수신 주소에 발송할 수 있는지 확인합니다. [Cloudflare Email 발송 설정](https://developers.cloudflare.com/email-service/configuration/send-bindings/)
3. 프론트의 `BILLING_WORKER_URL`과 `BILLING_INTERNAL_JWT_SECRET`을 결제 Worker에 맞춰 배포합니다. 무료 종목 메일은 Stripe 설정과 별개로 동작합니다.
4. 분기 차트 적용 시 프론트의 내부 분기 조회 API를 먼저 배포한 뒤 결제 Worker를 배포합니다.
5. 관리자가 발송 종목을 추가한 뒤 테스트 회원으로 가입 이메일 수신 신청, 별도 주소 인증, 발송, 수신 해제를 확인합니다. 로컬 스케줄은 결제 Worker를 `--test-scheduled`로 실행한 뒤 `/__scheduled`에서 호출할 수 있습니다.

Workers 무료 플랜에서는 Cloudflare 계정의 인증된 수신 주소로 발송합니다. 어드민의 **발송 종목 관리 → Cloudflare 수신 주소**에서 계정 전체 등록 및 인증 상태별 건수를 확인할 수 있습니다. **등록 이메일 목록**을 열면 주소별 인증 상태가 표시됩니다. 인증 완료 주소의 **테스트 메일 보내기**를 누르면 현재 입력한 메일 포맷으로 해당 주소에만 테스트 메일을 요청합니다. Worker에 Cloudflare 계정 ID와 Email Routing Addresses 권한이 있는 API 토큰을 설정해야 합니다.
