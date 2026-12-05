import type { Metadata } from "next";
import { readMailingPreference } from "@/lib/mailingPreferences";
import MemberMailingSettings from "./MemberMailingSettings";

export const metadata: Metadata = { title: "무료 종목 메일" };
export const runtime = "edge";

export default async function MailingPage({ searchParams }: {
    searchParams: Promise<{ confirm?: string | string[]; preference?: string | string[]; plan?: string | string[] }>;
}) {
    const { confirm, preference, plan } = await searchParams;
    return <MemberMailingSettings plan={plan === "free" || plan === "monthly" ? plan : null} initialPreference={readMailingPreference(preference)} confirmToken={typeof confirm === "string" && /^[a-f0-9-]{36}$/.test(confirm) ? confirm : null} />;
}
