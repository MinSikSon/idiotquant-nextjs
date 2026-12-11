"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Search, Home, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface NotFoundProps {
  warnText?: string;
}

export default function NotFound({ warnText = "Oops! Not Found!" }: NotFoundProps) {
  const t = useTranslations("notFound");
  return (
    <div className="min-h-[80vh] flex items-center justify-center p-6 bg-surface-canvas dark:bg-surface-dark-canvas transition-colors duration-300">
      <div className="max-w-md w-full flex flex-col items-center text-center">
        
        {/* Animated Icon Section */}
        <div className="relative mb-8">
          <div className="absolute inset-0 bg-brand/20 blur-[60px] rounded-full animate-pulse" />
          <div className="relative flex items-center justify-center w-24 h-24 rounded-3xl bg-surface-card dark:bg-surface-dark-card border border-neutral-200 dark:border-border-subtle-dark shadow-xl">
            <Search className="w-10 h-10 text-green-50 animate-bounce" />
            <AlertCircle className="absolute -top-1 -right-1 w-6 h-6 text-red-500 fill-white dark:fill-neutral-900" />
          </div>
        </div>

        {/* Text Section */}
        <h1 className="text-3xl md:text-4xl font-black text-neutral-900 dark:text-white tracking-tighter mb-4">
          {t("title")}
        </h1>
        
        <div className="space-y-6 mb-10">
          <p className="text-neutral-500 dark:text-neutral-400 font-medium break-keep">
            {t("description")} <br />
            {t("checkAddress")}
          </p>

          <div className="inline-block px-4 py-2 rounded-lg bg-neutral-200/50 dark:bg-surface-dark-muted/50 border border-neutral-300 dark:border-surface-dark-elevated">
            <code className="text-sm font-mono font-bold text-neutral-700 dark:text-neutral-300 tracking-tight">
              {warnText}
            </code>
          </div>
        </div>

        {/* Action Button */}
        <Link href="/" className="group relative">
          <div className="absolute -inset-0.5 bg-gradient-to-r from-brand to-emerald-400 rounded-xl blur opacity-30 group-hover:opacity-100 transition duration-300" />
          <button className="relative flex items-center justify-center gap-2 px-8 py-4 bg-surface-card dark:bg-surface-dark-card text-neutral-900 dark:text-white rounded-xl font-bold border border-neutral-200 dark:border-border-subtle-dark transition-all hover:scale-[1.02] active:scale-[0.98]">
            <Home className="w-4 h-4 text-green-50" />
            {t("backHome")}
          </button>
        </Link>

        {/* Footer info for system feel */}
        <div className="mt-16 pt-8 border-t border-dashed border-neutral-200 dark:border-border-subtle-dark w-full">
          <p className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.3em]">
            System Error Code: 404_NOT_FOUND
          </p>
        </div>
      </div>
    </div>
  );
}