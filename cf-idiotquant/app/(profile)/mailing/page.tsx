import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { readMailingPreference } from "@/lib/mailingPreferences";
import MemberMailingSettings from "./MemberMailingSettings";

export async function generateMetadata(): Promise<Metadata> {
    return { title: (await getTranslations("mailingSettings"))("title") };
}
export const runtime = "edge";

export default async function MailingPage({ searchParams }: {
    searchParams: Promise<{ confirm?: string | string[]; preference?: string | string[] }>;
}) {
    const { confirm, preference } = await searchParams;
    return <MemberMailingSettings initialPreference={readMailingPreference(preference)} confirmToken={typeof confirm === "string" && /^[a-f0-9-]{36}$/.test(confirm) ? confirm : null} />;
}
