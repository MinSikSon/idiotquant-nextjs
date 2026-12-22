import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buildWords } from "@/app/(screener)/screener/buildWords";
import { BuildSky } from "@/app/(screener)/screener/components/BuildSky";
import { discoveryTranslator, loadMailingScan, type MailingLocale } from "@/lib/server/mailingScan";
import { BuildTree } from "@/app/(profile)/mailing/onboarding/BuildTree";
import mail from "@/app/(profile)/mailing/onboarding/mailing.module.css";
import styles from "./build.module.css";
import { readSharedBuild } from "./sharedBuild";
import { ShareLink } from "./ShareLink";

export const runtime = "edge";

type Props = { searchParams: Promise<{ r?: string | string[]; b?: string | string[]; share?: string | string[] }> };

export async function generateMetadata(props: Props): Promise<Metadata> {
    const t = await getTranslations("sharedBuild");
    const shared = readSharedBuild(await props.searchParams);
    if (!shared) return { title: t("title") };
    const { name, conditions } = shared.picks([], await getLocale() as MailingLocale);
    const title = `${name} · ${t("title")}`;
    const description = conditions.join(" · ") || t("noConditions");
    return { title, description, robots: { index: false }, openGraph: { title, description }, twitter: { title, description } };
}

export default async function SharedBuildPage(props: Props) {
    const params = await props.searchParams;
    const shared = readSharedBuild(params);
    if (!shared) notFound();
    const { country, recipe, trees } = shared;
    const t = await getTranslations("sharedBuild");
    const locale = await getLocale() as MailingLocale;
    const rows = await loadMailingScan(country, "member-mailing").catch(() => null);
    const { name, points, conditions, count, stocks } = shared.picks(rows ?? [], locale);
    const shown = (value: number) => value.toLocaleString(locale);
    const { icon } = buildWords(discoveryTranslator(locale), country);
    const rest = count - stocks.length;
    return (
        <div className={styles.layout}>
            <section aria-label={t("title")} className={styles.sky}>
                {recipe ? <>
                    <BuildSky className={styles.skyNarrow} recipe={recipe} width={366} height={260} label={icon} />
                    <BuildSky className={styles.skyWide} recipe={recipe} width={900} height={640} dot={7} label={icon} />
                </> : <div className={mail.chartMail}><BuildTree trees={trees!} /></div>}
            </section>
            <div className={styles.info}>
                {params.share === "1" && <ShareLink path={shared.path} />}
                <div className={styles.about}>
                    <p className={styles.kicker}>{t("kicker")}</p>
                    <h1 className={styles.name}><mark>{name}</mark></h1>
                    <p className={styles.kicker}>{t(`market${country}`)} · {t("points", { points })}{rows && ` · ${t("count", { count: shown(count) })}`}</p>
                </div>
                {conditions.length > 0 && <ul className={styles.conditions}>
                    {conditions.map(condition => <li key={condition}>{condition}</li>)}
                </ul>}
                <section aria-labelledby="shared-picks" className={styles.picks}>
                    <div className={styles.picksHead}><h2 id="shared-picks">{t("picks")}</h2><span>{t("byScore")}</span></div>
                    {!rows && <p className={styles.note}>{t("failed")}</p>}
                    {rows && stocks.length === 0 && <p className={styles.note}>{t("empty")}</p>}
                    {stocks.length > 0 && <ol>
                        {stocks.map((stock, index) => <li key={stock.ticker}>
                            <b>{index + 1}</b>
                            <span>{stock.name} <small>{stock.ticker}</small></span>
                            {stock.score !== null && <em>{t("score", { score: stock.score })}</em>}
                        </li>)}
                    </ol>}
                    {rest > 0 && <p className={styles.note}>{t("rest", { count: shown(rest) })}</p>}
                </section>
                <div className={styles.actions}>
                    <Link href={shared.start} className="service-button flex min-h-12 items-center justify-center bg-brand text-base font-extrabold text-brand-on">{t(recipe ? "start" : "mail")}</Link>
                    {recipe && <Link href="/screener?mailing=1" className="service-button flex min-h-11 items-center justify-center text-sm font-semibold">{t("mail")}</Link>}
                    <p className={styles.foot}>{t("foot")}</p>
                </div>
            </div>
        </div>
    );
}
