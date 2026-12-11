import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { SKILLS, buildCode, buildConditions, buildDigits, buildName, buildTreeView, readBuildCode, spentPoints, type Build } from "@/app/(screener)/screener/build";
import { buildWords, type BuildTranslate } from "@/app/(screener)/screener/buildWords";
import type { Locale } from "@/i18n/locales";
import { loadMailingScan, mailingPicks } from "@/lib/server/mailingScan";
import { BuildTree } from "@/app/(profile)/mailing/onboarding/BuildTree";
import mail from "@/app/(profile)/mailing/onboarding/mailing.module.css";
import styles from "./build.module.css";
import { ShareLink } from "./ShareLink";

export const runtime = "edge";

type Props = { searchParams: Promise<{ b?: string | string[]; share?: string | string[] }> };

const readShared = async ({ searchParams }: Props) => {
    const { b } = await searchParams;
    return readBuildCode(typeof b === "string" ? b : null);
};

/** 빌드 이름·조건 문구·스킬 트리. 한국어는 build.ts 원문, 다른 언어는 메일과 같이 investmentBuild 사전에서 읽는다. */
async function buildText(build: Build, country: "KR" | "US", locale: Locale) {
    const trees = buildTreeView(build);
    if (locale === "ko") return { name: buildName(build, country), conditions: buildConditions(build, country), trees };
    const words = buildWords(await getTranslations("investmentBuild") as unknown as BuildTranslate, country);
    return {
        name: words.buildName(build),
        conditions: SKILLS.filter(skill => build[skill.id] > 0).map(skill => words.levelLabel(skill, build[skill.id] - 1)),
        trees: trees.map(tree => ({ ...tree, ...words.tree(tree.id),
            tiers: tree.tiers.map(tier => tier.map(node => ({ ...node, icon: words.icon(node.id) }))) })),
    };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
    const shared = await readShared(props);
    const t = await getTranslations("build");
    if (!shared) return { title: t("title") };
    const text = await buildText(shared.build, shared.country, await getLocale() as Locale);
    const title = t("metaTitle", { name: text.name });
    const description = text.conditions.join(" · ") || t("noConditions");
    return { title, description, robots: { index: false }, openGraph: { title, description }, twitter: { title, description } };
}

/** 공유받은 투자 빌드. 로그인 없이 메일 구독자와 같은 조건(상위 5종목)으로 보여 주고, 빌드를 바꾸거나 더 보려면 가입하게 한다. */
export default async function SharedBuildPage(props: Props) {
    const shared = await readShared(props);
    if (!shared) notFound();
    const { country, build } = shared;
    const { share } = await props.searchParams;
    const t = await getTranslations("build");
    const locale = await getLocale() as Locale;
    const text = await buildText(build, country, locale);
    // 메일 발송과 같은 계정으로 읽는다. 받는 사람이 보는 종목은 구독자가 메일로 받는 종목과 같다.
    const picks = await loadMailingScan(country, "member-mailing").then(rows => mailingPicks(rows, country, build, locale)).catch(() => null);
    const signup = `/mailing?${new URLSearchParams({ preference: `${country}:${buildDigits(build)}` })}`;
    const rest = picks ? picks.count - picks.stocks.length : 0;
    return (
        <div className="mx-auto w-full max-w-xl space-y-4 px-4 py-6">
            {share === "1" && <ShareLink path={`/build?b=${buildCode(country, build)}`} />}
            <div>
                <p className={styles.kicker}>{t("kicker")}</p>
                <h1 className={styles.name}><mark>{text.name}</mark></h1>
                <p className={styles.kicker}>{t("summary", { points: spentPoints(build), market: t(`markets.${country}`) })}{picks && t("candidates", { count: picks.count })}</p>
            </div>
            <section aria-label={t("title")} className={`${mail.chartMail} ${styles.card}`}>
                <BuildTree trees={text.trees} />
                <ul className={styles.conditions}>
                    {text.conditions.map(condition => <li key={condition}>{condition}</li>)}
                </ul>
            </section>
            <section aria-labelledby="shared-picks" className={`${mail.chartMail} ${styles.card}`}>
                <div className={styles.picksHead}><h2 id="shared-picks">{t("picksHeading")}</h2><span>{t("byScore")}</span></div>
                {!picks && <p className={styles.note}>{t("loadFailed")}</p>}
                {picks && picks.stocks.length === 0 && <p className={styles.note}>{t("noPicks")}</p>}
                {picks && picks.stocks.length > 0 && <ol className={styles.picks}>
                    {picks.stocks.map((stock, index) => <li key={stock.ticker}>
                        <b data-first={index === 0}>{index + 1}</b>
                        <span>{stock.name} <small>{stock.ticker}</small></span>
                        {stock.score !== null && <em>{t.rich("score", { score: stock.score, strong: chunks => <strong>{chunks}</strong> })}</em>}
                    </li>)}
                </ol>}
                {rest > 0 && <p className={styles.note}>{t("rest", { count: rest })}</p>}
            </section>
            <Link href={signup} className="service-button flex min-h-12 items-center justify-center bg-brand text-base font-extrabold text-brand-on">{t("subscribe")}</Link>
            <Link href={signup} className="service-button flex min-h-11 items-center justify-center text-sm font-semibold">{t("edit")}</Link>
            <p className={styles.foot}>{t("foot")}</p>
        </div>
    );
}
