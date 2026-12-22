"use client";

import { useTranslations } from "next-intl";
import { Camera, ChevronDown, Copy, Download, Link2, MoreHorizontal, Share2, X } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { NavigationPopover } from "@/components/navigation-popover";
import { captureScreen } from "@/lib/share/capture";
import { createScreenLink, createSnapshotLink } from "@/lib/share/client";
import type { ResultSnapshot } from "@/lib/share/snapshot";
import { CONTROL_FOCUS_CLS } from "@/lib/ui-controls";
import { cn } from "@/lib/utils";

const TOOL = "inline-flex min-h-11 min-w-11 items-center gap-1.5 rounded px-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-surface-dark-hover " + CONTROL_FOCUS_CLS;
const MENU_ITEM = cn(TOOL, "w-full justify-start px-3 text-base md:text-sm");

export type ScreenShare = { path: string } | { getSnapshot: () => ResultSnapshot };

type ShareContent =
  | { kind: "link"; url?: string }
  | { kind: "image"; capture?: Awaited<ReturnType<typeof captureScreen>>; preview?: string };

export function PageShareTools({ share, mobileButton, children }: {
  share?: ScreenShare;
  mobileButton?: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations("sharing");
  const hasMenu = Boolean(children);
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement | null>(null);
  const request = useRef<AbortController | null>(null);
  const preview = useRef("");
  const [content, setContent] = useState<ShareContent | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const releaseShare = useCallback(() => {
    request.current?.abort();
    request.current = null;
    if (preview.current) URL.revokeObjectURL(preview.current);
    preview.current = "";
  }, []);

  const attachDialog = useCallback((node: HTMLDialogElement | null) => {
    dialog.current = node;
    if (!node) return;
    return () => {
      dialog.current = null;
      releaseShare();
    };
  }, [releaseShare]);

  function close() {
    releaseShare();
    setContent(null);
  }

  async function open(kind: ShareContent["kind"]) {
    if (dialog.current?.open) return;
    const controller = new AbortController();
    request.current = controller;
    setNotice("");
    setError("");
    setContent({ kind });
    dialog.current?.showModal();

    try {
      if (kind === "image") {
        const capture = await captureScreen();
        if (controller.signal.aborted) return;
        preview.current = URL.createObjectURL(capture.file);
        setContent({ kind, capture, preview: preview.current });
      } else {
        const { origin, search, hash } = window.location;
        let path = pathname;
        if (share && "path" in share) path = share.path;
        else if (pathname === "/share") path += search + hash;
        else if (pathname === "/balance" && new URLSearchParams(search).get("country") === "us") path += "?country=us";
        const url = share && "getSnapshot" in share
          ? await createSnapshotLink(share.getSnapshot(), origin, controller.signal)
          : await createScreenLink(path, origin, controller.signal);
        if (!controller.signal.aborted) setContent({ kind, url });
      }
    } catch {
      if (!controller.signal.aborted) setError(kind === "link" ? t("linkFailed") : t("captureFailed"));
    }
  }

  async function copy() {
    const current = request.current;
    try {
      if (content?.kind === "link" && content.url) await navigator.clipboard.writeText(content.url);
      if (content?.kind === "image" && content.capture) await navigator.clipboard.write([new ClipboardItem({ "image/png": content.capture.file })]);
      if (current?.signal.aborted) return;
      setError("");
      setNotice(content?.kind === "link" ? t("linkCopied") : t("imageCopied"));
    } catch {
      if (!current?.signal.aborted) {
        setNotice("");
        setError(content?.kind === "link" ? t("copyManually") : t("useDownload"));
      }
    }
  }

  const shareData: ShareData | undefined = content?.kind === "link" && content.url
    ? { url: content.url }
    : content?.kind === "image" && content.capture ? { files: [content.capture.file] } : undefined;
  const canShare = !!shareData && typeof navigator.share === "function"
    && (!shareData.files || navigator.canShare?.(shareData));
  const title = content?.kind === "image" ? t("captureScreen") : t("shareLink");
  const link = shareData?.url ? new URL(shareData.url) : null;
  const expires = link?.pathname === "/share" && link.searchParams.has("id");

  async function shareNative() {
    const current = request.current;
    try { await navigator.share(shareData); }
    catch (error) {
      if (!current?.signal.aborted && (!(error instanceof Error) || error.name !== "AbortError")) {
        setNotice("");
        setError(t("shareFailed"));
      }
    }
  }

  const menuItems = <>
    <div className="flex flex-col">
      <button type="button" onClick={() => void open("link")} className={MENU_ITEM} aria-haspopup="dialog"><Link2 size={17} aria-hidden="true" /> {t("shareLink")}</button>
      <button type="button" onClick={() => void open("image")} className={cn(MENU_ITEM, "md:hidden")} aria-haspopup="dialog"><Camera size={17} aria-hidden="true" /> {t("captureScreen")}</button>
    </div>
    {children}
  </>;

  return <>
    <div data-share-controls className="flex shrink-0 items-center">
      <button type="button" onClick={() => void open("image")} className={TOOL + " service-button hidden justify-center md:inline-flex"} aria-haspopup="dialog">
        <Camera size={17} aria-hidden="true" /> {t("capture")}
      </button>
      {!children && <button type="button" onClick={() => void open("link")} className={TOOL + " service-button hidden justify-center md:inline-flex"} aria-label={t("shareLink")} aria-haspopup="dialog">
        <Link2 size={17} aria-hidden="true" /> {t("share")}
      </button>}
      {mobileButton && <button type="button" onClick={() => void open("link")} className={cn(TOOL, "justify-center md:hidden")} aria-label={t("shareLink")} aria-haspopup="dialog">
        <Share2 size={19} aria-hidden="true" />
      </button>}
      <NavigationPopover label={t("pageTools")} className="page-share-menu" trigger={
        <button type="button" aria-label={t("pageTools")} className={cn(TOOL, "justify-center", !hasMenu && "md:hidden")}>
          <MoreHorizontal size={20} className={hasMenu ? "md:hidden" : undefined} aria-hidden="true" />
          {hasMenu && <><span className="hidden md:inline">{t("tools")}</span><ChevronDown size={14} className="hidden md:block" aria-hidden="true" /></>}
        </button>
      }>
        {menuItems}
      </NavigationPopover>
    </div>
    <dialog ref={attachDialog} onClose={close} aria-label={title} data-screen-share data-html2canvas-ignore
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_32px)] max-w-lg overflow-auto rounded-lg border border-neutral-200 bg-surface-canvas p-4 text-neutral-900 backdrop:bg-black/50 dark:border-neutral-700 dark:bg-surface-dark-canvas dark:text-neutral-100">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        <button type="button" onClick={() => dialog.current?.close()} aria-label={t("close")} className={TOOL + " justify-center"}><X size={18} aria-hidden="true" /></button>
      </div>
      {content?.kind === "link" && content.url && <>
        <input aria-label={t("link")} readOnly value={content.url} onFocus={event => event.target.select()} className={`mb-2 min-h-11 w-full rounded border border-neutral-300 bg-transparent px-3 text-base dark:border-neutral-600 ${CONTROL_FOCUS_CLS}`} />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void copy()} className={TOOL}><Copy size={16} aria-hidden="true" /> {t("copyLink")}</button>
          {canShare && <button type="button" onClick={() => void shareNative()} className={TOOL}><Share2 size={16} aria-hidden="true" /> {t("shareLink")}</button>}
        </div>
        {expires && <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">{t("expires")}</p>}
      </>}
      {content?.kind === "image" && content.capture && content.preview && <>
        <Image unoptimized src={content.preview} alt={t("imageAlt")} width={content.capture.width} height={content.capture.height} className="h-auto max-h-[55dvh] w-full rounded object-contain" />
        <div className="mt-2 flex flex-wrap gap-2">
          <a href={content.preview} download={content.capture.file.name} className={TOOL}><Download size={16} aria-hidden="true" /> {t("saveImage")}</a>
          {typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function" && <button type="button" onClick={() => void copy()} className={TOOL}><Copy size={16} aria-hidden="true" /> {t("copyImage")}</button>}
          {canShare && <button type="button" onClick={() => void shareNative()} className={TOOL}><Share2 size={16} aria-hidden="true" /> {t("shareImage")}</button>}
        </div>
      </>}
      {content && !shareData && !error && <p role="status" className="py-3 text-sm">{content.kind === "link" ? t("preparingLink") : t("capturing")}</p>}
      {notice && <p role="status" className="mt-2 text-sm text-brand-ink">{notice}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    </dialog>
  </>;
}
