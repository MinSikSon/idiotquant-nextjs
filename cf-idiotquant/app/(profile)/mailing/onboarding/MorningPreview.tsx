"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, Coins, Mail, Minus, Plus, Scale, Sunrise, Tags } from "lucide-react";
import {
    EMPTY_BUILD, SKILLS, TRIAL_POINTS, buildFilters, canRaise, isUnlocked, lower, maxLevel, raise, spentPoints,
} from "@/app/(screener)/screener/build";
import { useBuildText } from "@/app/(screener)/screener/buildText";
import { mailingPreference } from "@/lib/mailingPreferences";
import styles from "./MorningPreview.module.css";
import mailing from "./mailing.module.css";

const previewPoints = TRIAL_POINTS.guest;
const skills = SKILLS.filter(skill => skill.tree === "value");
const initialBuild = { ...EMPTY_BUILD, pbr: 2, per: 1 };
const examples = [
    { name: "samsung", pbr: 0.94, per: 13.5, ncav: 0.34 },
    { name: "hyundai", pbr: 0.53, per: 6.8, ncav: 0.81 },
    { name: "hynix", pbr: 1.85, per: 7.7, ncav: 0.24 },
    { name: "kia", pbr: 0.62, per: 10.4, ncav: 0.63 },
    { name: "woori", pbr: 0.42, per: 12.6, ncav: 0.51 },
    { name: "mobis", pbr: 0.48, per: 4.2, ncav: 1.1 },
    { name: "samyang", pbr: 2.1, per: 11.1, ncav: 0.15 },
    { name: "kb", pbr: 0.51, per: 4.6, ncav: 0.91 },
    { name: "hankook", pbr: 0.39, per: 4.8, ncav: 1.57 },
    { name: "dongwon", pbr: 0.34, per: 4.3, ncav: 1.6 },
    { name: "soil", pbr: 0.83, per: 16.8, ncav: 0.25 },
    { name: "lg", pbr: 0.88, per: 7.5, ncav: 0.42 },
] as const;

export default function MorningPreview({ signedIn, focusHeading }: {
    signedIn: boolean;
    focusHeading: (heading: HTMLHeadingElement | null) => void;
}) {
    const t = useTranslations("mailingOnboarding");
    const words = useBuildText("KR");
    const [build, setBuild] = useState(initialBuild);
    const [selected, select] = useState(skills[0]);
    const level = build[selected.id];
    const { maxPbr, maxPer, minNcav } = buildFilters(build, "KR");
    const matches = examples.filter(stock => stock.pbr <= maxPbr && (!maxPer || stock.per <= maxPer) && stock.ncav >= minNcav);
    const preview = matches.slice(0, 2);
    const metric = level && (selected.id === "per" || selected.id === "ncav") ? selected.id : "pbr";
    const Seal = { pbr: Tags, per: Coins, ncav: Scale }[metric];
    const settings = signedIn && build === initialBuild;
    const href = settings ? "/mailing" : { pathname: "/mailing", query: { preference: mailingPreference(["KR", "US"], build) } };

    return (
        <div className={styles.layout}>
            <section className={styles.story}>
                <p className={styles.label}><Sunrise aria-hidden />{t("morning.edition")}</p>
                <h1 ref={focusHeading} tabIndex={-1} className="focus:outline-none">
                    {t("morning.headlineLead")}<br />{t("morning.headline")}
                </h1>
                <p>{t("morning.description")}</p>
                <div className={styles.book}>
                    <div className={styles.heading}>
                        <h2>{t("morning.tree")}</h2>
                        <span>{t("morning.points", { left: previewPoints - spentPoints(build), total: previewPoints })}</span>
                    </div>
                    <div className={styles.tree}>
                        {skills.map(skill => {
                            const locked = !isUnlocked(build, skill);
                            return (
                                <button key={skill.id} type="button" disabled={locked} aria-pressed={selected === skill}
                                    onClick={() => select(skill)}>
                                    <b data-active={build[skill.id] > 0}>{skill.icon}</b>
                                    <span className={styles.dots} aria-hidden>
                                        {Array.from({ length: maxLevel(skill) }, (_, i) => <i key={i} data-active={i < build[skill.id]} />)}
                                    </span>
                                    {locked && skill.requires
                                        ? t("morning.requires", { skill: words.icon(skill.requires.id), level: skill.requires.level })
                                        : words.skillName(skill.id)}
                                </button>
                            );
                        })}
                    </div>
                    <div className={styles.adjust}>
                        <button className="service-button" type="button" aria-label={t("morning.lower", { skill: selected.icon })}
                            disabled={level <= (selected.id === "pbr" ? 1 : 0)} onClick={() => setBuild(lower(build, selected.id))}>
                            <Minus aria-hidden />
                        </button>
                        <div aria-live="polite">
                            <strong>{level ? words.levelLabel(selected, level - 1) : t("morning.off", { skill: selected.icon })}</strong>
                            <small>{selected.id === "pbr" && level === 2 && build.ncav > 0
                                ? t("morning.refund") : t("morning.level", { level, max: maxLevel(selected) })}</small>
                        </div>
                        <button className="service-button" type="button" aria-label={t("morning.raise", { skill: selected.icon })}
                            disabled={!canRaise(build, selected.id, previewPoints)}
                            onClick={() => setBuild(raise(build, selected.id, previewPoints))}>
                            <Plus aria-hidden />
                        </button>
                    </div>
                </div>
            </section>
            <article className={styles.envelope} aria-live="polite" aria-atomic="true">
                <div className={styles.back} />
                <div className={styles.letter}>
                    <p><Mail aria-hidden />{t("morning.paperTitle")}</p>
                    <h2>{t("morning.build")} · <mark>{t("morning.count", { count: matches.length })}</mark></h2>
                    <p>{skills.filter(skill => build[skill.id]).map(skill => words.levelLabel(skill, build[skill.id] - 1)).join(" · ")}</p>
                    {preview.map(stock => (
                        <div className={styles.stock} key={stock.name}>
                            <strong>{t(`morning.stocks.${stock.name}`)}</strong>
                            <span>{metric.toUpperCase()} {stock[metric]}</span>
                        </div>
                    ))}
                </div>
                <div className={styles.flap} />
                <span className={styles.seal}><Seal aria-hidden /></span>
                <Image src="/images/onboarding/newsletter-coyote.webp" alt="" width={404} height={440} sizes="140px" preload />
                <small>{t("morning.sample", { total: examples.length, count: preview.length })}</small>
            </article>
            <div className={styles.action}>
                <Link href={href} className={`service-button ${mailing.control} ${mailing.primary}`}>
                    {t(settings ? "mailSettings" : "morning.subscribe")} <ArrowRight aria-hidden />
                </Link>
                {!signedIn && <p>{t("morning.delivery")}</p>}
            </div>
        </div>
    );
}
