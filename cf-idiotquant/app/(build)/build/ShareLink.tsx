"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import mail from "@/app/(profile)/mailing/onboarding/mailing.module.css";
import styles from "./build.module.css";

/** 메일의 「투자 빌드 공유하기」로 연 화면. 메일 안에서는 복사할 수 없어 여기서 링크를 보여 주고 복사한다.
 *  사파리처럼 누르지 않으면 복사를 막는 브라우저에서는 복사 버튼을 남긴다. */
export function ShareLink({ path }: { path: string }) {
    const t = useTranslations("build");
    const [url, setUrl] = useState("");
    const [copied, setCopied] = useState(false);
    const copy = (link: string) => navigator.clipboard.writeText(link).then(() => setCopied(true), () => undefined);
    const open = useCallback((node: HTMLElement | null) => {
        if (!node) return;
        const link = `${location.origin}${path}`;
        setUrl(link);
        void copy(link);
    }, [path]);

    return <section ref={open} aria-label={t("share")} className={`${mail.chartMail} ${styles.share}`}>
        <h2>{t("share")}</h2>
        <p className={styles.shareUrl}>{url}</p>
        {copied
            ? <p role="status" className={styles.shareDone}>{t("copied")}</p>
            : <button type="button" onClick={() => copy(url)} className="service-button mt-2 min-h-11 w-full bg-brand text-sm font-extrabold text-brand-on">{t("copy")}</button>}
    </section>;
}
