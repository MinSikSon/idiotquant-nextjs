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

            <Section title="제2조 (환불 금액)" highlight>
                <List items={[
                    "결제 금액 중 사용한 날을 뺀 남은 일수만큼의 금액을 환불하며, 10원 미만은 버립니다. 사용하지 않았다면 전액을 환불합니다.",
                    "사용한 일수는 이용 기간이 시작된 시각부터 다 채운 24시간만 셉니다.",
                    "결제일 다음 날부터 7일째 되는 날이 끝난 뒤(한국 시간)에는 중도 해지로 보고, 남은 일수 금액에서 해지 수수료 10%를 더 빼고 10원 미만은 버립니다. 예: 12월 1일에 결제했다면 12월 8일 밤 12시 전까지는 해지 수수료가 없습니다.",
                    "예: 1개월 이용권(13,900원, 30일)을 7일 사용하고 결제 후 7일 이내에 환불하면 남은 23일 금액 10,650원을 환불합니다.",
                    "예: 12개월 이용권(139,000원, 365일)을 96일 사용하고 해지하면 남은 269일 금액 102,440원에서 10,250원을 빼고 92,190원을 환불합니다.",
                    "이어서 구매해 아직 시작하지 않은 이용권은 이용 기간 전체를 남은 기간으로 봅니다. 이용 기간이 끝난 이용권은 환불할 금액이 없습니다.",
                    "1개월·3개월·12개월 이용권 모두 같으며, 이용권을 여러 번 구매한 경우 결제마다 따로 계산합니다.",
                ]} />
            </Section>

            <Section title="제3조 (환불 요청 방법)">
                <ol className="list-decimal pl-5 space-y-1.5 marker:text-neutral-400 dark:marker:text-neutral-500">
                    <li className="pl-1">결제한 계정으로 로그인한 뒤 <Link href="/billing" className="font-semibold text-brand-ink underline underline-offset-4">이용권 관리</Link>의 결제 내역에서 해당 결제의 ‘환불 요청’(결제 후 7일 이내) 또는 ‘중도 해지’(그 이후)를 선택해 주세요.</li>
                    <li className="pl-1">‘환불 요청’ 또는 ‘중도 해지’를 누르면 환불 금액과 계산 내역이 표시됩니다. 확인 후 요청하면 결제 내역에서 처리 상태를 확인할 수 있습니다.</li>
                </ol>
            </Section>

            <Section title="제4조 (환불 처리)">
                <List items={[
                    "환불은 결제에 사용한 수단으로 돌려드리며, 환불 완료 후 카드사·결제수단에 따라 반영까지 영업일 기준 5~10일이 걸릴 수 있습니다.",
                    "판매자 정산이 끝난 결제는 PayApp의 반환 절차로 처리 시간이 더 걸릴 수 있습니다.",
                    "중도 해지는 결제에 사용한 수단으로 환불 금액만큼 부분 취소합니다.",
                    "환불이 완료되면 해당 결제로 제공된 이용권은 종료되며, 그 뒤에 이어 구매한 이용권의 기간은 앞당겨집니다.",
                    "결제 후 7일 이내에 환불받은 경우, 환불 요청일로부터 30일 동안 같은 계정으로 이용권을 다시 구매할 수 없습니다.",
                ]} />
            </Section>

            <Section title="제5조 (더 긴 이용권으로 바꾸기)">
                <List items={[
                    "결제일 다음 날부터 7일째 되는 날이 끝나기 전(한국 시간)에는 그 이용권을 더 긴 이용권으로 바꿀 수 있습니다. 이용권 관리의 ‘기간 연장하기’에서 더 긴 기간을 골라 결제해 주세요.",
                    "새 이용권은 정가로 결제하며, 결제가 확인되면 기존 이용권은 자동으로 환불되고 종료됩니다. 환불 금액은 제2조와 같이 사용한 날을 뺀 남은 일수 금액이며 해지 수수료는 없습니다.",
                    "예: 1개월 이용권(13,900원)을 결제하고 하루 뒤 3개월 이용권(37,900원)으로 바꾸면 사용한 1일을 뺀 13,430원을 환불합니다.",
                    "기존 이용권이 종료되면 새 이용권의 기간은 그만큼 앞당겨집니다.",
                    "이용권을 바꾸며 받은 환불은 제4조의 30일 재구매 제한에 해당하지 않습니다.",
                ]} />
            </Section>

            <Section title="제6조 (자동 갱신 없음)">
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
