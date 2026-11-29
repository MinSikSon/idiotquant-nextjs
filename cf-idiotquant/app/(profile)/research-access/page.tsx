import Image from "next/image";
import Link from "next/link";
import { getCurrentResearchAccess } from "@/lib/server/researchAccess";
import { redirect } from "next/navigation";
import { researchDetailPath } from "@/lib/researchPreview";
import { PageHeader, PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS } from "@/components/pageHeader";
import styles from "./research-access.module.css";
import { ArrowRight, Lock } from "lucide-react";

const featureDetails: Record<string, { title: string; description: string }> = {
    "/analyze": { title: "상세 분석", description: "현재가와 기본 지표에서 한 걸음 더 들어가 종목의 상세 분석을 살펴볼 수 있습니다." },
    "/screener": { title: "전체 발굴 결과와 상세 필터", description: "선택한 조건의 전체 결과를 보고, 상세 필터로 관심 종목을 좁힐 수 있습니다." },
    "/compare": { title: "날짜별 종목 비교", description: "선택한 두 종목의 기본 지표에 이어 날짜별 비교를 볼 수 있습니다." },
};

export const metadata = { title: "종목 서비스 이용권", robots: { index: false, follow: false } };

export default async function ResearchAccessPage({ searchParams }: {
    searchParams: Promise<{ returnTo?: string; status?: string }>;
}) {
    const { returnTo, status } = await searchParams;
    const retry = researchDetailPath(returnTo);
    const billing = retry ? `/billing?${new URLSearchParams({ research: retry })}` : "/billing";
    const preview = retry ? new URL(retry, "https://example.invalid") : null;
    preview?.searchParams.delete("detail");
    const feature = preview ? featureDetails[preview.pathname] : undefined;
    const access = await getCurrentResearchAccess();
    if (access === "granted" && retry) redirect(retry);
    const unavailable = status === "unavailable" || access === "unavailable";
    const signedOut = access === "signed-out";
    const actionHref = unavailable ? retry ?? "/" : signedOut
        ? `/login?${new URLSearchParams({ callbackUrl: retry ?? "/" })}`
        : billing;
    return <>
        <PageHeader title={unavailable ? "구독 상태를 확인할 수 없습니다" : "유료 구독이 필요한 기능입니다"}
            icon={<Lock size={20} aria-hidden="true" />} />
        <main className="service-container service-content">
            <section className={styles.panel}>
                <div className={styles.content}>
                    <h2>{unavailable ? "잠시 후 다시 시도해 주세요." : feature?.title ?? "종목 서비스 이용권"}</h2>
                    {!unavailable && <p>{feature?.description ?? "상세 분석, 전체 발굴 결과와 상세 필터, 날짜별 종목 비교를 볼 수 있습니다."}</p>}
                    <div className={styles.actions}>
                        {(unavailable || signedOut || process.env.NEXT_PUBLIC_PADDLE_CHECKOUT === "true") && <Link className={PAGE_PRIMARY_ACTION_CLS} href={actionHref} prefetch={false}>
                            {unavailable ? "다시 확인하기" : signedOut ? "로그인" : "이용권 관리"}
                            <ArrowRight size={16} aria-hidden="true" />
                        </Link>}
                        <Link className={PAGE_ACTION_CLS} href={preview ? preview.pathname + preview.search : "/"}>
                            {preview ? "미리보기로 돌아가기" : "홈으로"}
                        </Link>
                    </div>
                </div>
                {!unavailable && <div className={styles.illustration}>
                    <Image src="/images/onboarding/newsletter-coyote.webp" alt="" width={404} height={440} sizes="272px" />
                </div>}
            </section>
        </main>
    </>;
}
