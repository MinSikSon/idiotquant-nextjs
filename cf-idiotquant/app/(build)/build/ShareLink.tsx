"use client";

import { useCallback, useState } from "react";
import mail from "@/app/(profile)/mailing/onboarding/mailing.module.css";
import styles from "./build.module.css";

export function ShareLink({ path }: { path: string }) {
    const [url, setUrl] = useState("");
    const [copied, setCopied] = useState(false);
    const copy = (link: string) => navigator.clipboard.writeText(link).then(() => setCopied(true), () => undefined);
    const open = useCallback((node: HTMLElement | null) => {
        if (!node) return;
        const link = `${location.origin}${path}`;
        setUrl(link);
        void copy(link);
    }, [path]);

    return <section ref={open} aria-label="투자 빌드 공유하기" className={`${mail.chartMail} ${styles.share}`}>
        <h2>투자 빌드 공유하기</h2>
        <p className={styles.shareUrl}>{url}</p>
        {copied
            ? <p role="status" className={styles.shareDone}>✓ 링크를 복사했어요. 카톡이나 문자에 붙여 넣으세요.</p>
            : <button type="button" onClick={() => copy(url)} className="service-button mt-2 min-h-11 w-full bg-brand text-sm font-extrabold text-brand-on">링크 복사</button>}
    </section>;
}
