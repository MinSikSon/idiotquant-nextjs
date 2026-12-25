"use client";

import { useTranslations } from "next-intl";
import { Gauge } from "lucide-react";
import { PAGE_WIDTH, PageHeader } from "@/components/pageHeader";
import UsageCard from "@/components/profile/usageCard";
import { cn } from "@/lib/utils";
import OpenDartUsage from "../OpenDartUsage";
import styles from "../dashboard.module.css";

export default function AdminUsagePage() {
  const title = useTranslations("admin.shell.pages")("usage");
  return <>
    <PageHeader icon={<Gauge size={18} />} title={title} mobileTitleInNavigation />
    <main className={cn(PAGE_WIDTH.data, styles.dashboard)}>
      <section className={styles.panel}><UsageCard /></section>
      <OpenDartUsage />
    </main>
  </>;
}
