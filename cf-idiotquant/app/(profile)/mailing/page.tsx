import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { readMailingNext, readMailingPreference } from "@/lib/mailingPreferences";
import MemberMailingSettings from "./MemberMailingSettings";

export async function generateMetadata(): Promise<Metadata> {
    return { title: (await getTranslations("mailingSettings"))("title") };
}
export const runtime = "edge";

export default async function MailingPage({ searchParams }: {
    searchParams: Promise<{ confirm?: string | string[]; preference?: string | string[]; subscribe?: string | string[]; next?: string | string[] }>;
}) {
    const { confirm, preference, subscribe, next } = await searchParams;
    const confirmToken = typeof confirm === "string" && /^[a-f0-9-]{36}$/.test(confirm) ? confirm : null;
    const signedIn = Boolean((await auth())?.user);
    // 인증 링크는 로그인한 계정에서만 확인할 수 있다.
    if (confirmToken && !signedIn) redirect(`/login?${new URLSearchParams({ callbackUrl: `/mailing?confirm=${confirmToken}` })}`);
    return <MemberMailingSettings signedIn={signedIn} initialPreference={readMailingPreference(preference)} confirmToken={confirmToken}
        autoSubscribe={subscribe === "1"} next={readMailingNext(next)} />;
}
