import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import BillingRequests from "./BillingRequests";

export const runtime = "edge";
export async function generateMetadata(): Promise<Metadata> {
    return { title: (await getTranslations("admin.meta"))("requests") };
}

export default async function AdminBillingRequestsPage({ searchParams }: { searchParams: Promise<{ account?: string | string[] }> }) {
    const session = await auth();
    if (!session?.user?.id) redirect("/login");
    if ((session.user as { role?: string }).role !== "admin") redirect("/");
    const { account } = await searchParams;
    return <BillingRequests accountId={typeof account === "string" && account ? account : null} />;
}
