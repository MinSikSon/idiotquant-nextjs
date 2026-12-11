import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import BillingManagement from "./BillingManagement";

export const runtime = "edge";
export async function generateMetadata(): Promise<Metadata> {
    return { title: (await getTranslations("admin.meta"))("billing") };
}

export default async function AdminBillingPage() {
    const session = await auth();
    if (!session?.user?.id) redirect("/login");
    if ((session.user as { role?: string }).role !== "admin") redirect("/");
    return <BillingManagement />;
}
