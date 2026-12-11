import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import ConfirmPayment from "./ConfirmPayment";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("billing.confirm");
    return { title: t("title"), referrer: "no-referrer" };
}
export const runtime = "edge";

export default async function ConfirmPage({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    if (process.env.NEXT_PUBLIC_TOSS_TEST_CHECKOUT !== "true" && process.env.NEXT_PUBLIC_PADDLE_CHECKOUT !== "true") notFound();

    const t = await getTranslations("billing.confirm");
    const { orderId, paymentKey, amount } = await searchParams;
    const valid = typeof orderId === "string" && /^toss_[a-f0-9]{48}$/.test(orderId) &&
        typeof paymentKey === "string" && /^[a-zA-Z0-9_.=-]{1,200}$/.test(paymentKey) &&
        typeof amount === "string" && /^\d{1,9}$/.test(amount);

    return (
        <main className="mx-auto w-full max-w-2xl space-y-3 px-4 py-6 sm:px-6">
            <h1 className="text-2xl font-semibold">{t("title")}</h1>
            {valid ? <ConfirmPayment orderId={orderId} paymentKey={paymentKey} amount={Number(amount)} /> :
                <p role="alert">{t("invalid")}</p>}
            <Link href="/billing" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-ink">
                {t("back")}
            </Link>
        </main>
    );
}
