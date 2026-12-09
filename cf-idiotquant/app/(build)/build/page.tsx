import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildCode, buildConditions, buildDigits, buildName, buildTreeView, readBuildCode, spentPoints, BUILD_POINTS } from "@/app/(screener)/screener/build";
import { loadMailingScan, mailingPicks } from "@/lib/server/mailingScan";
import { BuildTree } from "@/app/(profile)/mailing/onboarding/BuildTree";
import mail from "@/app/(profile)/mailing/onboarding/mailing.module.css";
import styles from "./build.module.css";
import { ShareLink } from "./ShareLink";

export const runtime = "edge";

type Props = { searchParams: Promise<{ b?: string | string[]; share?: string | string[] }> };
const marketNames = { KR: "국내", US: "미국" } as const;

const readShared = async ({ searchParams }: Props) => {
    const { b } = await searchParams;
    return readBuildCode(typeof b === "string" ? b : null);
};

export async function generateMetadata(props: Props): Promise<Metadata> {
    const shared = await readShared(props);
    if (!shared) return { title: "투자 빌드" };
    const title = `${buildName(shared.build, shared.country)} · 투자 빌드`;
    const description = buildConditions(shared.build, shared.country).join(" · ") || "조건을 찍지 않은 빌드";
    return { title, description, robots: { index: false }, openGraph: { title, description }, twitter: { title, description } };
}

/** 공유받은 투자 빌드. 로그인 없이 메일 구독자와 같은 조건(상위 5종목)으로 보여 주고, 빌드를 바꾸거나 더 보려면 가입하게 한다. */
export default async function SharedBuildPage(props: Props) {
    const shared = await readShared(props);
    if (!shared) notFound();
    const { country, build } = shared;
    const { share } = await props.searchParams;
    // 메일 발송과 같은 계정으로 읽는다. 받는 사람이 보는 종목은 구독자가 메일로 받는 종목과 같다.
    const picks = await loadMailingScan(country, "member-mailing").then(rows => mailingPicks(rows, country, build)).catch(() => null);
    const signup = `/mailing?${new URLSearchParams({ preference: `${country}:${buildDigits(build)}` })}`;
    const rest = picks ? picks.count - picks.stocks.length : 0;
    return (
        <div className="mx-auto w-full max-w-xl space-y-4 px-4 py-6">
            {share === "1" && <ShareLink path={`/build?b=${buildCode(country, build)}`} />}
            <div>
                <p className={styles.kicker}>친구가 공유한 투자 빌드</p>
                <h1 className={styles.name}><mark>{buildName(build, country)}</mark></h1>
                <p className={styles.kicker}>찍은 포인트 {spentPoints(build)} / {BUILD_POINTS} · {marketNames[country]}{picks && ` · 오늘 후보 ${picks.count.toLocaleString("ko-KR")}종목`}</p>
            </div>
            <section aria-label="투자 빌드" className={`${mail.chartMail} ${styles.card}`}>
                <BuildTree trees={buildTreeView(build)} />
                <ul className={styles.conditions}>
                    {buildConditions(build, country).map(condition => <li key={condition}>{condition}</li>)}
                </ul>
            </section>
            <section aria-labelledby="shared-picks" className={`${mail.chartMail} ${styles.card}`}>
                <div className={styles.picksHead}><h2 id="shared-picks">오늘 이 빌드의 상위 종목</h2><span>빌드 점수 순</span></div>
                {!picks && <p className={styles.note}>종목을 불러오지 못했습니다. 잠시 후 다시 열어 주세요.</p>}
                {picks && picks.stocks.length === 0 && <p className={styles.note}>오늘은 이 빌드에 맞는 종목이 없습니다.</p>}
                {picks && picks.stocks.length > 0 && <ol className={styles.picks}>
                    {picks.stocks.map((stock, index) => <li key={stock.ticker}>
                        <b data-first={index === 0}>{index + 1}</b>
                        <span>{stock.name} <small>{stock.ticker}</small></span>
                        {stock.score !== null && <em>빌드 점수 <strong>{stock.score}</strong></em>}
                    </li>)}
                </ol>}
                {rest > 0 && <p className={styles.note}>나머지 {rest.toLocaleString("ko-KR")}종목은 가입하면 볼 수 있어요.</p>}
            </section>
            <Link href={signup} className="service-button flex min-h-12 items-center justify-center bg-brand text-base font-extrabold text-brand-on">이 빌드로 무료 메일 받기</Link>
            <Link href={signup} className="service-button flex min-h-11 items-center justify-center text-sm font-semibold">빌드를 고쳐서 받기</Link>
            <p className={styles.foot}>매일 오전 9시(한국 시간), 빌드 점수 상위 5종목을 차트와 함께 보내 드려요. 빌드를 바꾸거나 종목을 더 보려면 가입이 필요해요.</p>
        </div>
    );
}
