"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import styles from "./build.module.css";

export function ShareLink({ path }: { path: string }) {
    const t = useTranslations("sharedBuild");
    const [url, setUrl] = useState("");
    const [copied, setCopied] = useState(false);
    const copy = (link: string) => navigator.clipboard.writeText(link).then(() => setCopied(true), () => undefined);
    const open = useCallback((node: HTMLElement | null) => {
        if (!node) return;
        const link = `${location.origin}${path}`;
        setUrl(link);
        void copy(link);
    }, [path]);

    return <section ref={open} aria-label={t("shareTitle")} className={styles.share}>
        <h2>{t("shareTitle")}</h2>
        <p className={styles.shareUrl}>{url}</p>
        {copied
            ? <p role="status" className={styles.shareDone}>{t("copied")}</p>
            : <button type="button" onClick={() => copy(url)} className="service-button mt-2 min-h-11 w-full bg-brand text-sm font-extrabold text-brand-on">{t("copy")}</button>}
    </section>;
}
