import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "환불정책",
    robots: { index: true, follow: true },
    alternates: { canonical: '/refund' },
};

const EFFECTIVE_DATE = "2026년 12월 12일";
const SELLER_NAME = "MINSIK SON";

export default function RefundPage() {
    return (
        <div className="text-neutral-700 dark:text-neutral-300">
            <h1 className="text-2xl font-black text-neutral-900 dark:text-white mb-1.5">환불정책</h1>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mb-8">시행일: {EFFECTIVE_DATE}</p>

            <Section title="제1조 (판매자 및 결제 대행)">
                <List items={[
                    `IDIOTQUANT의 이용권은 ${SELLER_NAME}이 판매합니다.`,
                    "결제는 전자지급결제대행사인 주식회사 유디아이디(페이앱)가 대행합니다. 카드 명세서 등에는 페이앱 명의로 표시될 수 있습니다.",
                ]} />
            </Section>

            <Section title="제2조 (환불 기간)" highlight>
                <List items={[
                    "결제일로부터 14일 이내에 요청하면 해당 결제 금액 전액을 환불합니다.",
                    "1개월·3개월·12개월 이용권 모두 같으며, 이용권을 여러 번 구매한 경우 결제마다 각 결제일로부터 14일 이내에 요청할 수 있습니다.",
                ]} />
            </Section>

            <Section title="제3조 (환불 요청 방법)">
                <ol className="list-decimal pl-5 space-y-1.5 marker:text-neutral-400 dark:marker:text-neutral-500">
                    <li className="pl-1">결제한 계정으로 로그인한 뒤 <Link href="/billing" className="font-semibold text-brand-ink underline underline-offset-4">이용권 관리</Link>의 결제 내역에서 해당 결제의 ‘환불 요청’을 선택해 주세요.</li>
                    <li className="pl-1">환불 금액을 확인하고 요청하면 결제 내역에서 처리 상태를 확인할 수 있습니다.</li>
                </ol>
            </Section>

            <Section title="제4조 (환불 처리)">
                <List items={[
                    "환불은 결제에 사용한 수단으로 돌려드리며, 환불 완료 후 카드사·결제수단에 따라 반영까지 영업일 기준 5~10일이 걸릴 수 있습니다.",
                    "판매자 정산이 끝난 결제는 PayApp의 반환 절차로 처리 시간이 더 걸릴 수 있습니다.",
                    "환불이 완료되면 해당 결제로 제공된 이용권은 종료되며, 그 뒤에 이어 구매한 이용권의 기간은 앞당겨집니다.",
                ]} />
            </Section>

            <Section title="제5조 (자동 갱신 없음)">
                <List items={[
                    "이용권은 한 번 결제하는 상품이며 자동으로 갱신되거나 다시 청구되지 않습니다.",
                    "이용 기간이 끝나면 별도의 해지 절차 없이 이용권이 종료됩니다.",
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
