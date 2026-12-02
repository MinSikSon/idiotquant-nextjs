"use client";

import { PageShareTools, type ScreenShare } from "@/components/page-share";
import { cn } from "@/lib/utils";
import { CONTROL_FOCUS_CLS, CONTROL_DISABLED_CLS } from "@/lib/ui-controls";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useMobilePageHeader } from "@/components/mobile-page-header";

/* 페이지 제목·메타·작업 버튼은 공통 내비게이션의 슬롯으로 보낸다.
   핵심 작업은 상단에, 보조 작업은 더 보기 메뉴에, 탭은 상단바 바로 아래에 표시한다.
   검색은 상단 검색 메뉴로 보내고 필터(children)는 본문과 함께 스크롤한다.
   슬롯이 없는 독립 화면에서는 자체 헤더로 표시한다. */

/* 본문 폭 — 화면 성격에 따라 둘 중 하나다.
   하나로 밀면 표가 많은 화면이 답답해지고 읽는 화면은 한 줄이 너무 길어진다.
   좌우 패딩은 어느 쪽이든 같다 — 페이지를 옮길 때 본문 시작선이 흔들리지
   않으려면 여기가 갈리면 안 된다.

   헤더와 본문이 **같은 프리셋**을 써야 한다. 페이지에서 <main> 을 직접 감쌀
   때도 PAGE_WIDTH[width] 를 그대로 가져다 쓴다. */
export const PAGE_WIDTH = {
  content: "service-container service-container-reading",  // 읽는 화면 — 프로필 · 관리자 · 약관
  data: "service-container",     // 표 · 그리드 화면 — 분석 · 비교 · 발굴 · 계산기 · 백테스트 · 가계부 · 잔고
} as const;

export type PageWidth = keyof typeof PAGE_WIDTH;

/* 검색·제목 헤더는 중성 표면과 얇은 아래 구분선만 공유한다. */
export const PAGE_HEADER_CHROME =
  "bg-white dark:bg-surface-dark-canvas " +
  "border-b border-neutral-200 dark:border-surface-dark-border";

// 헤더 우측 액션 버튼 — 세 화면이 같은 모양을 쓰도록 클래스를 한 곳에 둔다
export const PAGE_ACTION_CLS =
  "service-button inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium " +
  "border border-neutral-500 dark:border-neutral-500 bg-transparent " +
  "text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-surface-dark-hover " +
  "shrink-0 " + CONTROL_FOCUS_CLS + " " + CONTROL_DISABLED_CLS;

// 입력·추가·저장처럼 작업을 진행하는 동작에 쓴다. 새로고침·공유·닫기는 PAGE_ACTION_CLS.
// 다크 채움은 흰 글자 4.5:1과 캔버스 대비 3:1을 함께 확보한다.
export const PAGE_PRIMARY_ACTION_CLS =
  "service-button inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold " +
  "bg-brand text-brand-on hover:bg-brand-hover " +
  CONTROL_FOCUS_CLS + " " + CONTROL_DISABLED_CLS;

export function PageHeader({
  icon,
  title,
  mobileTitle,
  mobileTitleOnScroll = false,
  description,
  meta,
  compactMeta,
  compactMetaOnScrollOnly = false,
  actions,
  share,
  primaryAction,
  primaryActionInMenu = false,
  tabs,
  children,
  width = "data",
  mobileCompact = false,
  mobileTitleInNavigation = false,
  containerClassName,
  className,
}: {
  /** nav 가 이모지 대신 lucide 아이콘을 쓰는 화면용. emoji 와 같은 자리에 들어간다. */
  icon?: React.ReactNode;
  title: React.ReactNode;
  /** 고정 상단바에 사용할 짧은 제목. 생략하면 본문 제목을 그대로 쓴다. */
  mobileTitle?: string;
  /** 본문 제목이 화면 위로 사라지면 모바일 고정 상단바에도 표시한다. */
  mobileTitleOnScroll?: boolean;
  description?: React.ReactNode;
  meta?: React.ReactNode;
  /** 모바일 헤더에 남길 핵심 정보(예: 현재가). */
  compactMeta?: React.ReactNode;
  /** 모바일에서 요약을 스크롤 후 고정 상단바에만 표시한다. */
  compactMetaOnScrollOnly?: boolean;
  actions?: React.ReactNode;
  share?: ScreenShare;
  /** 상단 한 줄에 표시할 핵심 작업 하나. */
  primaryAction?: React.ReactNode;
  /** 핵심 작업을 상단 바로가기 대신 페이지 도구 메뉴에 표시할 때 사용한다. */
  primaryActionInMenu?: boolean;
  /** 상단바 바로 아래에 고정할 한 줄의 내용 전환 탭. */
  tabs?: React.ReactNode;
  /** 검색·필터처럼 본문과 함께 스크롤할 도구. */
  children?: React.ReactNode;
  /** 본문 폭 프리셋. 페이지의 <main> 도 같은 값을 써야 한다. */
  width?: PageWidth;

  /** 좁은 화면에서 제목·요약·아이콘을 짧은 헤더로 배치한다. */
  mobileCompact?: boolean;
  /** 모바일 상단바가 페이지명을 표시하면 반복되는 제목을 시각적으로 접는다. 종목명 등 대상 제목은 유지한다. */
  mobileTitleInNavigation?: boolean;
  /** 프리셋 밖의 폭이 필요할 때만. (예: 초대 수락 같은 좁은 단일 폼) */
  containerClassName?: string;
  className?: string;
}) {
  const slots = useMobilePageHeader();
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const titleTarget = slots?.titleTarget;
  const actionsTarget = slots?.actionsTarget;
  const toolsTarget = slots?.toolsTarget;
  const integrated = !!titleTarget && !!actionsTarget;
  const visibleMeta = compactMeta != null ? mobile ? compactMeta : meta ?? compactMeta : undefined;
  const menuPrimaryAction = primaryActionInMenu ? primaryAction : undefined;
  const mobilePrimaryActionTarget = mobile ? slots?.primaryActionTarget : null;
  const inlinePrimaryAction = primaryAction && !menuPrimaryAction ? <div data-page-actions data-primary-action>{primaryAction}</div> : null;
  const pageTools = (menuPrimaryAction || actions || description || meta) && <>
    <div data-page-secondary-actions className="flex flex-col gap-2">{menuPrimaryAction}{actions}</div>
    {(description || meta) && <div className="p-3 text-xs leading-6 md:text-sm md:leading-6">{description}{meta && <div>{meta}</div>}</div>}
  </>;
  const setActive = slots?.setActive;
  useEffect(() => {
    setActive?.(integrated);
    return () => setActive?.(false);
  }, [integrated, setActive]);

  const renderTitle = (titleMeta: React.ReactNode) => (<div data-page-title className="flex min-w-0 items-center gap-2">
      {icon && <span className="flex shrink-0 items-center [&>div]:!h-7 [&>div]:!w-7">{icon}</span>}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base font-semibold tracking-tight text-neutral-900 dark:text-white md:text-sm">{mobile ? mobileTitle ?? title : title}</h1>
        {titleMeta && <div data-page-title-meta className="flex max-h-4 items-center gap-1.5 overflow-hidden whitespace-nowrap text-[11px] leading-4 text-neutral-600 dark:text-neutral-400">{titleMeta}</div>}
      </div>
    </div>);

  return (
    <>
    {integrated && createPortal(renderTitle(mobile && compactMetaOnScrollOnly ? undefined : visibleMeta), titleTarget!)}
    {integrated && mobile && mobileTitleOnScroll && slots?.scrollTitleTarget && createPortal(renderTitle(visibleMeta), slots.scrollTitleTarget)}
    {integrated && mobilePrimaryActionTarget && inlinePrimaryAction && createPortal(inlinePrimaryAction, mobilePrimaryActionTarget)}
    {integrated && !mobilePrimaryActionTarget && inlinePrimaryAction && createPortal(inlinePrimaryAction, actionsTarget!)}
    {integrated && (toolsTarget
      ? pageTools && createPortal(<div>{pageTools}</div>, toolsTarget)
      : createPortal(<PageShareTools share={share}>
        {pageTools && <div className="mt-2 border-t border-neutral-200 pt-2 dark:border-neutral-700">{pageTools}</div>}
      </PageShareTools>, actionsTarget!))}
    {slots?.tabsTarget && tabs && createPortal(<div data-page-tabs>{tabs}</div>, slots.tabsTarget)}
    <header
      data-page-header
      data-mobile-integrated={mobile && integrated || undefined}
      data-integrated={integrated || undefined}
      data-title-in-navigation={mobileTitleInNavigation || undefined}
      data-header-title-only={mobileTitleInNavigation && !actions && !compactMeta || undefined}
      className={cn(
        PAGE_HEADER_CHROME,
        integrated && !children && "hidden",
        className
      )}
    >
      {!integrated && <div data-header-main className={cn(containerClassName ?? PAGE_WIDTH[width], "py-2.5")}>
        <div data-header-row className={cn(
          "flex flex-col sm:flex-row sm:items-end justify-between gap-3",
          mobileCompact && "flex-row items-center gap-2 sm:items-end sm:gap-3"
        )}>
          <div className="min-w-0 flex-1">
            <div data-header-title className="flex items-center gap-2">
              {icon && <span className="shrink-0 text-neutral-500 flex items-center">{icon}</span>}
              <h1 className={cn("text-xl font-semibold tracking-[-0.04em] text-neutral-900 dark:text-white truncate", mobileCompact && "text-base sm:text-xl")}>
                {title}
              </h1>
            </div>
            {description && <p data-header-detail className="mt-1.5 max-w-2xl text-sm leading-6 text-neutral-600 dark:text-neutral-300">{description}</p>}
            {meta && (
              <div data-header-detail className={cn(
                "mt-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 flex items-center flex-wrap gap-x-1.5 gap-y-1",
                mobileCompact && "mt-1 sm:mt-1.5"
              )}>
                {meta}
              </div>
            )}
            {compactMeta && <div data-header-compact-meta className="hidden mt-1 text-xs font-medium">{compactMeta}</div>}
          </div>
          {!integrated && (actions || primaryAction) && <div className={cn("flex items-center gap-2 shrink-0", mobileCompact && "gap-1 sm:gap-2")}>{primaryAction}{actions}</div>}
        </div>
      </div>}
      {children}
      {!slots?.tabsTarget && tabs && <div data-page-tabs>{tabs}</div>}
    </header>
    </>
  );
}

/* 얇은 컨텍스트 줄 — 헤더 위에 얹어 "어디서 왔고 어디로 돌아가는지"를 항상 열어둔다.
   발굴 → 분석으로 넘어간 뒤 돌아올 길이 없으면 왕복 사용성이 끊긴다. */
export function ContextBar({
  emoji,
  label,
  right,
  width = "data",
  containerClassName,
}: {
  emoji?: string;
  label: string;
  right?: React.ReactNode;
  width?: PageWidth;
  containerClassName?: string;
}) {
  return (
    <div className="bg-white dark:bg-surface-dark-canvas border-b border-neutral-100 dark:border-border-subtle-dark/60">
      <div className={cn(containerClassName ?? PAGE_WIDTH[width], "py-2.5 flex items-center justify-between gap-2")}>
        <div className="flex items-center gap-1.5 min-w-0">
          {emoji && <span className="text-[11px] leading-none shrink-0" aria-hidden>{emoji}</span>}
          <span className="text-[10px] font-extrabold text-neutral-600 dark:text-neutral-400 uppercase tracking-[0.12em] truncate">
            {label}
          </span>
        </div>
        {right}
      </div>
    </div>
  );
}
