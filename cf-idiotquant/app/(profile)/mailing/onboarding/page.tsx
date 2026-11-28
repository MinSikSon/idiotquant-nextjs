import type { Metadata } from "next";
import { auth } from "@/auth";
import MailingOnboarding from "./MailingOnboarding";

export const metadata: Metadata = { title: "아침 종목 메일" };
export const runtime = "edge";

export default async function MailingOnboardingPage() {
    const session = await auth();
    return <MailingOnboarding signedIn={Boolean(session?.user)} email={session?.user?.email ?? null} />;
}
