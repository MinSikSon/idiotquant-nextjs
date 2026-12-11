"use client";

import { useCallback, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

const INPUTS = 'input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="email"], input[type="url"], input[type="tel"], textarea';
const ANALYZE_INPUT = '[data-analyze-search] [data-page-input]';

function visible(element: HTMLElement) {
  return element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden" && !element.closest('[inert], [aria-hidden="true"]');
}

function editing(element: Element | null) {
  return element instanceof HTMLElement && (element.matches("input, textarea, select") || element.isContentEditable);
}

function modalOpen() {
  return Array.from(document.querySelectorAll<HTMLElement>('dialog[open], [role="dialog"], [role="alertdialog"]')).some(visible);
}

export default function PageInputShortcuts({ className, children }: { className: string; children: ReactNode }) {
  const pathname = usePathname();
  const t = useTranslations("common");

  const bindMain = useCallback((main: HTMLElement | null) => {
    if (!main) return;
    let release: (() => void) | undefined;
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.hasAttribute('download') || link.target && link.target !== '_self') return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== '/analyze' || url.searchParams.get('ticker')) return;
      if (!window.matchMedia('(pointer: coarse)').matches) return;

      release?.();
      link.closest<HTMLDialogElement>('#mobile-service-menu[open]')?.close();
      const searchInput = () => {
        if (window.location.pathname !== '/analyze') return null;
        const target = document.querySelector<HTMLInputElement>(ANALYZE_INPUT);
        return target && visible(target) ? target : null;
      };
      const target = searchInput();
      if (target) {
        target.focus();
        return;
      }
      // iOS에서는 페이지 로딩 후 focus()만 호출하면 키보드가 열리지 않는다.
      // 클릭 중 입력 세션을 시작하고 검색창이 준비될 때까지 유지한다.
      const input = document.createElement('input');
      input.setAttribute('aria-label', t('searchPreparing'));
      input.setAttribute('autocomplete', 'off');
      input.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0.01;font-size:16px;pointer-events:none;';
      document.body.append(input);
      input.focus({ preventScroll: true });

      const transfer = () => {
        if (window.location.pathname !== '/analyze') return;
        const target = searchInput();
        if (!target) return;
        // 느린 페이지 이동 중 먼저 입력한 글자도 실제 검색창에 전달한다.
        if (input.value) {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(target, input.value);
          target.dispatchEvent(new Event('input', { bubbles: true }));
        }
        target.focus({ preventScroll: true });
        release?.();
      };
      const observer = new MutationObserver(transfer);
      const cancel = () => release?.();
      release = () => {
        observer.disconnect();
        document.removeEventListener('pointerdown', cancel, true);
        input.removeEventListener('blur', cancel);
        input.remove();
        release = undefined;
      };
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
      // 검색창이 끝내 안 나오면 사용자가 화면을 누르거나 키보드를 내릴 때(blur) 그만 기다린다.
      document.addEventListener('pointerdown', cancel, true);
      input.addEventListener('blur', cancel);
      transfer();
    };
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      release?.();
    };
  }, [t]);

  const bindRouteShortcuts = useCallback((anchor: HTMLSpanElement | null) => {
    // 게임은 자체 키보드 조작을 사용한다.
    if (!anchor || /^\/games?(\/|$)/.test(pathname)) return;
    const main = anchor.closest("main");
    if (!main) return;

    function focusInput(preventScroll = false) {
      const candidates = main!.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(`[data-page-input], ${INPUTS}`);
      const available = Array.from(candidates).filter(element => !element.matches(":disabled, [readonly]") && visible(element));
      const target = available.find(element => element.hasAttribute("data-page-input")) ?? available[0];
      if (!target) return false;
      target.focus({ preventScroll });
      return document.activeElement === target;
    }

    // 기다림은 찾았을 때, 사용자가 누르거나 키를 치거나 다른 곳에 초점을 줄 때, 페이지를 떠날 때 끝난다.
    let observer: MutationObserver | undefined;
    function stopWaiting() {
      observer?.disconnect();
    }
    function waitForInput(preventScroll: boolean) {
      stopWaiting();
      observer = new MutationObserver(() => {
        if (modalOpen() || editing(document.activeElement)) { stopWaiting(); return; }
        if (focusInput(preventScroll)) stopWaiting();
      });
      observer.observe(main!, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "hidden", "class"] });
    }

    function onKeyDown(event: KeyboardEvent) {
      stopWaiting();
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey || modalOpen()) return;
      const active = document.activeElement;
      if (event.key === "Escape" && editing(active) && main!.contains(active)) {
        (active as HTMLElement).blur();
        return;
      }
      if (event.key !== "/" || event.shiftKey || event.repeat || editing(active)) return;
      if (main!.querySelector(ANALYZE_INPUT) && focusInput()) { event.preventDefault(); return; }
      const triggers = Array.from(document.querySelectorAll<HTMLElement>("[data-page-search-trigger]"));
      const search = triggers.find(visible) ?? triggers[0];
      if (search) {
        event.preventDefault();
        search.click();
        return;
      }
      if (focusInput()) { event.preventDefault(); return; }
      // 페이지 도구는 상단바로 이동하며 좁은 화면에서는 닫힌 메뉴 안에 있다.
      const trigger = document.querySelector<HTMLButtonElement>("[data-page-actions] [data-page-input-trigger], main [data-page-input-trigger]");
      const tools = trigger?.closest<HTMLElement>("details, [data-page-tools-panel]");
      if (trigger && !trigger.disabled && (visible(trigger) || tools && (visible(tools) || tools.id === "mobile-page-tools"))) {
        event.preventDefault();
        waitForInput(false);
        trigger.click();
      }
    }

    let mounted = true;
    queueMicrotask(() => {
      if (!mounted) return;
      const params = new URLSearchParams(window.location.search);
      if (pathname === "/analyze" && params.get("search") === "1") {
        const openSearch = () => {
          if (!params.get("ticker")) {
            const input = document.querySelector<HTMLInputElement>(ANALYZE_INPUT);
            if (!input || !visible(input)) return false;
            input.focus();
            return true;
          }
          const trigger = document.querySelector<HTMLButtonElement>("button[data-page-search-trigger]");
          if (!trigger || !visible(trigger)) return false;
          // Let the modal finish its own synchronous focus first.
          if (trigger.getAttribute("aria-expanded") !== "true") queueMicrotask(() => {
            if (mounted && trigger.isConnected && trigger.getAttribute("aria-expanded") !== "true") trigger.click();
          });
          return true;
        };
        if (!openSearch()) {
          observer = new MutationObserver(() => { if (openSearch()) stopWaiting(); });
          observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
        }
      }

      // 지연 렌더링되는 검색창도 기다리되, 사용자가 조작하면 자동 포커스를 취소한다.
      if (pathname === "/calculator" && window.matchMedia("(hover: hover) and (pointer: fine)").matches && !modalOpen() && !editing(document.activeElement)) {
        if (!focusInput(true)) waitForInput(true);
      }
    });
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", stopWaiting, true);
    document.addEventListener("focusin", stopWaiting);
    return () => {
      mounted = false;
      stopWaiting();
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", stopWaiting, true);
      document.removeEventListener("focusin", stopWaiting);
    };
  }, [pathname]);

  return <main className={className} ref={bindMain}>
    <span hidden ref={bindRouteShortcuts} />
    {children}
  </main>;
}
