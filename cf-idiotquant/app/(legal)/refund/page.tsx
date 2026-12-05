import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "환불정책",
    robots: { index: true, follow: true },
    alternates: { canonical: '/refund' },
};

const EFFECTIVE_DATE = "2026년 12월 12일";
const SELLER_NAME = "MINSIK SON";
const CONTACT_EMAIL = "funkydj1@naver.com";

export default function RefundPage() {
    return (
        <div className="text-neutral-700 dark:text-neutral-300">
            <h1 className="text-2xl font-black text-neutral-900 dark:text-white mb-1.5">환불정책</h1>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mb-8">시행일: {EFFECTIVE_DATE}</p>

            <Section title="제1조 (판매자 및 결제 대행)">
                <List items={[
                    `IDIOTQUANT는 ${SELLER_NAME}이 운영합니다.`,
                    "주문 처리와 결제는 온라인 판매 대행자인 Paddle.com이 수행합니다. Paddle.com은 모든 주문의 판매자(Merchant of Record)로서 결제, 세금, 환불과 결제 관련 문의를 처리합니다.",
                    "카드 명세서에는 PADDLE.NET 등 Paddle 명의로 표시될 수 있습니다.",
                ]} />
            </Section>

            <Section title="제2조 (환불 기간)" highlight>
                <List items={[
                    "결제일로부터 14일 이내에 요청하면 해당 결제 금액 전액을 환불합니다.",
                    "첫 결제와 월간·연간 자동 갱신 결제 모두 각 결제일로부터 14일 이내에 환불을 요청할 수 있습니다.",
                ]} />
            </Section>

            <Section title="제3조 (환불 요청 방법)">
                <List items={[
                    "결제 후 받은 Paddle 영수증 메일의 안내 또는 paddle.net 에서 주문을 조회해 환불을 요청할 수 있습니다.",
                    `또는 결제에 사용한 이메일 주소를 적어 ${CONTACT_EMAIL} 으로 요청할 수 있습니다.`,
                ]} />
            </Section>

            <Section title="제4조 (환불 처리)">
                <List items={[
                    "환불은 결제에 사용한 수단으로 돌려드리며, 카드사·결제수단에 따라 반영까지 영업일 기준 5~10일이 걸릴 수 있습니다.",
                    "환불이 완료되면 해당 결제로 제공된 이용권은 종료됩니다.",
                ]} />
            </Section>

            <Section title="제5조 (구독 해지)">
                <List items={[
                    "구독은 언제든지 프로필의 ‘이용권 관리’ 또는 Paddle 고객 포털에서 해지할 수 있습니다.",
                    "해지하면 다음 결제가 청구되지 않으며, 이미 결제한 기간이 끝날 때까지 서비스를 이용할 수 있습니다.",
                ]} />
            </Section>

            <p className="mt-8 pt-6 border-t border-neutral-100 dark:border-border-subtle-dark text-xs text-neutral-400 dark:text-neutral-500">
                부칙: 본 정책은 {EFFECTIVE_DATE}부터 시행합니다.
            </p>
        </div>
    );
}

function Section({ title, children, highlight }: { title: string; children: React.ReactNode; highlight?: boolean }) {
    return (
        <section className="mb-7">
            <h2 className={`text-base font-bold mb-2.5 ${highlight ? "text-brand-ink" : "text-neutral-900 dark:text-white"}`}>
                {title}
            </h2>
            <div className="text-sm leading-relaxed space-y-2">{children}</div>
        </section>
    );
}

function List({ items }: { items: string[] }) {
    return (
        <ol className="list-decimal pl-5 space-y-1.5 marker:text-neutral-400 dark:marker:text-neutral-500">
            {items.map((item, i) => (
                <li key={i} className="pl-1">{item}</li>
            ))}
        </ol>
    );
}
