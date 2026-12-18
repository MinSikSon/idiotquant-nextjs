import { redirect } from "next/navigation";
import { auth } from "@/auth";

export const runtime = "edge";

export default async function MailingPage({ searchParams }: { searchParams: Promise<{ confirm?: string | string[] }> }) {
    const { confirm } = await searchParams;
    const confirmToken = typeof confirm === "string" && /^[a-f0-9-]{36}$/.test(confirm) ? confirm : null;
    if (confirmToken && !(await auth())?.user) redirect(`/login?${new URLSearchParams({ callbackUrl: `/mailing?confirm=${confirmToken}` })}`);
    redirect(`/screener?${new URLSearchParams({ mailing: "1", ...confirmToken && { confirm: confirmToken } })}`);
}
