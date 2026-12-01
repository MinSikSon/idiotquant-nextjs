import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import BillingManagement from "./BillingManagement";

export const runtime = "edge";
export const metadata: Metadata = { title: "회원·구독 관리 | Admin" };

export default async function AdminBillingPage() {
    const session = await auth();
    if (!session?.user?.id) redirect("/login");
    if ((session.user as { role?: string }).role !== "admin") redirect("/");
    return <BillingManagement />;
}
