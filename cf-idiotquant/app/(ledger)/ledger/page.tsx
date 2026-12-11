"use client";

import { SecondarySection } from "@/components/secondary-section";
import { useCallback, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ChevronDown, Plus, X, Pencil, Users, Link2, Check } from "lucide-react";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { cn } from "@/lib/utils";
import { PageHeader, PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS } from "@/components/pageHeader";
import type { LedgerEntry, NewLedgerEntry } from "@/lib/features/ledger/ledgerAPI";
import {
    setLedgerMonth, reqGetLedger, reqAddLedgerEntry, reqUpdateLedgerEntry, reqDeleteLedgerEntry,
    reqReorderLedgerEntries,
    reqGetLedgerCategories, reqAddLedgerCategory, reqRenameLedgerCategory, reqDeleteLedgerCategory,
    setActiveOwner, clearLedgerInvite, reqGetLedgerAccess, reqCreateLedgerInvite,
    reqGetLedgerBalances, reqPutLedgerBalance, reqDeleteLedgerBalance,
    selectLedgerMonth, selectLedgerEntries, selectLedgerState, selectLedgerCategories,
    selectActiveOwner, selectLedgerAccess, selectLedgerMembers, selectLedgerInviteToken,
    selectLedgerMutating, selectLedgerError, selectLedgerBalances,
    currentMonthKst,
} from "@/lib/features/ledger/ledgerSlice";
import {
    categoriesOf, catKey, KIND_ORDER, KIND_STYLE,
    type LedgerKind, type StoredCategory,
} from "@/lib/features/ledger/categories";
import type { Locale } from "@/i18n/locales";
import { compactCell, localizedCategoryLabel, monthParams, weekdays, wonIn } from "./format";
import { useEntryDrag } from "./useEntryDrag";
import { BalancePanel } from "./BalancePanel";
import AssetGoalPanel from "./AssetGoalPanel";
import { DEFAULT_BALANCE_RANGE, netWorth } from "@/lib/features/ledger/balances";

/* ─── 공통 클래스 ──────────────────────────────────────────────── */
const CTL_CLS =
    "w-full px-3 min-h-[44px] bg-surface-canvas dark:bg-surface-dark-canvas border border-neutral-200 dark:border-border-subtle-dark " +
    "rounded-xl text-sm font-bold text-neutral-900 dark:text-white " +
    "focus:outline-none focus:ring-1 focus:ring-brand-ink focus:border-brand-ink";

const FIELD_LABEL_CLS =
    "text-[10px] font-black text-neutral-400 dark:text-neutral-500 uppercase tracking-widest";

const CARD_CLS =
    "bg-surface-card dark:bg-surface-dark-card border border-neutral-200 dark:border-border-subtle-dark rounded-2xl";

const CHIP_CLS =
    "min-h-[40px] px-3.5 rounded-xl border text-[13px] font-bold transition-colors";

/* ─── 날짜 유틸 — 사용자가 보는 달·오늘은 KST 기준이다 ─────────── */
const todayKst = () => new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);

function shiftDay(date: string, delta: number) {
    const [y, m, d] = date.split("-").map(Number);
    const t = new Date(Date.UTC(y, m - 1, d + delta));
    return t.toISOString().slice(0, 10);
}

function shiftMonth(month: string, delta: number) {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("ko-KR")}`;

/** 그 달의 달력 칸. 앞뒤 빈칸은 null — 일요일 시작. */
function monthGrid(month: string): (string | null)[] {
    const [y, m] = month.split("-").map(Number);
    const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();

    const cells: (string | null)[] = Array(lead).fill(null);
    for (let d = 1; d <= last; d++) {
        cells.push(`${month}-${String(d).padStart(2, "0")}`);
    }
    while (cells.length % 7) cells.push(null);
    return cells;
}

/** 모바일에서 0 을 여섯 번 치는 게 가장 성가시다. 지금 값에 더한다. */
const QUICK_ADD = [10000, 50000, 100000];

/** 초대 링크. 카톡으로 그대로 붙여넣을 수 있게 절대 주소로 만든다. */
const inviteUrl = (token: string) =>
    `${typeof window === "undefined" ? "" : window.location.origin}/ledger/join/${token}`;

export default function LedgerPage() {
    const t = useTranslations("ledger");
    const locale = useLocale() as Locale;
    const won = (n: number) => wonIn(n, locale);
    const kindLabel = (kind: LedgerKind) => t(`kind.${kind}`);
    const catLabel = (kind: LedgerKind, key: string) =>
        localizedCategoryLabel(t as never, kind, key, customCategories);
    /** 'YYYY-MM-DD' → '25일 (화)'. 요일이 있어야 "주말에 얼마 썼나"가 눈에 들어온다. */
    const dayLabel = (date: string) => {
        const [y, m, d] = date.split("-").map(Number);
        return t("dayLabel", { day: d, weekday: weekdays(locale)[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] });
    };
    /** epoch 초 → '8월 20일'. 워커는 UTC 로 도니 보는 사람 기준으로 9시간 당겨 읽는다. */
    const stampKst = (sec: number) => {
        const d = new Date((sec + 9 * 60 * 60) * 1000);
        return t("stampDate", { monthName: (t as never as (k: string) => string)(`monthName.${d.getUTCMonth() + 1}`), day: d.getUTCDate() });
    };
    const bold = (chunks: React.ReactNode) => <b className="text-neutral-700 dark:text-neutral-300">{chunks}</b>;
    const { data: session, status } = useSession();
    const dispatch = useAppDispatch();

    const month = useAppSelector(selectLedgerMonth);
    const entries = useAppSelector(selectLedgerEntries);
    const loadState = useAppSelector(selectLedgerState);
    const customCategories = useAppSelector(selectLedgerCategories);
    const activeOwner = useAppSelector(selectActiveOwner);
    const ledgers = useAppSelector(selectLedgerAccess);
    const members = useAppSelector(selectLedgerMembers);
    const inviteToken = useAppSelector(selectLedgerInviteToken);
    const mutating = useAppSelector(selectLedgerMutating);
    const error = useAppSelector(selectLedgerError);
    const balances = useAppSelector(selectLedgerBalances);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    const goalStorageKey = userId ? `ledger_asset_goal_v1:${encodeURIComponent(userId)}:${encodeURIComponent(activeOwner ?? userId)}` : null;
    const goalBalance = balances.find(balance => balance.month === month);

    const [barKind, setBarKind] = useState<LedgerKind>("income");
    /** 잔액 차트가 보는 달 수. 「1년 / 2년 / 전체」를 고르면 바뀐다. */
    const [balanceRange, setBalanceRange] = useState<number>(DEFAULT_BALANCE_RANGE);
    const [calendarOpen, setCalendarOpen] = useState(false);
    const [shareOpen, setShareOpen] = useState(false);
    const [copied, setCopied] = useState(false);

    /* 시트 — editingId 가 null 이면 기입, 값이 있으면 그 줄을 수정한다 */
    const [sheetOpen, setSheetOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [askDelete, setAskDelete] = useState(false);
    const [fDate, setFDate] = useState(todayKst());
    const [fKind, setFKind] = useState<LedgerKind>("income");
    const [fCategory, setFCategory] = useState("salary");
    const [fAmount, setFAmount] = useState("");
    const [fMemo, setFMemo] = useState("");
    const [formError, setFormError] = useState<string | null>(null);
    const amountRef = useRef<HTMLInputElement>(null);

    // 항목 만들기 — 시트 안에서 칩 줄 아래로 펼친다
    const [newCatOpen, setNewCatOpen] = useState(false);
    const [newCatLabel, setNewCatLabel] = useState("");
    /** null 이면 새로 만드는 중, 값이 있으면 그 항목의 이름을 고치는 중 — 입력 줄은 하나다. */
    const [catEditId, setCatEditId] = useState<number | null>(null);
    // 입력줄이 붙는 순간 이름을 통째로 고른다 — 고치려고 연 것이니 지우고 치기부터 한다.
    const selectNewCat = useCallback((input: HTMLInputElement | null) => input?.select(), []);

    // 시트가 목록을 가리므로 저장 결과는 시트 위에 뜨는 토스트로 알린다.
    const [toast, setToast] = useState<string | null>(null);
    const [justAddedId, setJustAddedId] = useState<number | null>(null);

    // 아래로 끌어서 닫기. 손잡이를 그려놓고 안 잡히면 잡아당겨보고 실망한다.
    const [dragY, setDragY] = useState(0);
    const dragStartRef = useRef<number | null>(null);

    const thisMonth = currentMonthKst();
    const editing = editingId !== null;
    const editingEntry = editingId === null ? null : entries.find(e => e.id === editingId) ?? null;

    /* 기록자를 보여줄 이유는 "누가 넣었지"를 물을 사람이 있을 때뿐이다.
       혼자 쓰는 가계부에서는 답이 언제나 나 하나라 줄만 늘어난다. */
    const shared = activeOwner !== null || members.length > 0;

    const requestedLedger = useRef<{ userId: string; owner: typeof activeOwner; month: string; range: number } | null>(null);
    const loadLedger = useCallback(async (signal: AbortSignal) => {
        if (signal.aborted) return;
        if (status !== "authenticated" || !userId) {
            requestedLedger.current = null;
            return;
        }
        const previous = requestedLedger.current;
        requestedLedger.current = { userId, owner: activeOwner, month, range: balanceRange };
        const accountChanged = previous?.userId !== userId;
        const ledgerChanged = accountChanged || previous?.owner !== activeOwner;
        const monthChanged = ledgerChanged || previous?.month !== month;
        if (monthChanged) dispatch(reqGetLedger(month));
        if (monthChanged || previous?.range !== balanceRange) {
            // 잔액은 이웃한 달의 기록과 함께 한 번에 읽는다.
            dispatch(reqGetLedgerBalances({ month, months: balanceRange }));
        }
        if (ledgerChanged) dispatch(reqGetLedgerCategories());
        if (accountChanged) dispatch(reqGetLedgerAccess());
    }, [dispatch, status, userId, month, activeOwner, balanceRange]);
    useClientQuery(loadLedger);

    // Esc — 삭제 확인이 떠 있으면 그것부터, 아니면 시트를 닫는다.
    const bindEntrySheet = useCallback((sheet: HTMLDivElement | null) => {
        if (!sheet) return;
        function onKey(ev: KeyboardEvent) {
            if (ev.key !== "Escape") return;
            if (askDelete) { setAskDelete(false); return; }
            if (sheetOpen) { setSheetOpen(false); setDragY(0); dragStartRef.current = null; }
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [askDelete, sheetOpen]);

    /* 요약·항목별 — 그 달 내역이 이미 전부 있으므로 여기서 한 번 접는다.
       저축은 쓴 돈이 아니라 옮긴 돈이라 소비와 따로 세지만, 지갑에서는 똑같이
       나가므로 남은 돈에서는 둘 다 뺀다. */
    const totals = useMemo(() => {
        const sums: Record<LedgerKind, number> = { income: 0, expense: 0, saving: 0 };
        for (const e of entries) sums[e.kind] += e.amount;
        return sums;
    }, [entries]);

    const { income, expense, saving } = totals;
    const net = income - expense - saving;
    /* 저축률은 번 돈 중 얼마를 남겼는가다 — 수입이 없는 달엔 뜻이 없어 감춘다. */
    const savingRate = income > 0 ? Math.round((saving / income) * 100) : null;

    const buckets = useMemo(() => {
        const total = totals[barKind];
        if (!total) return [];
        /* 지운 항목으로 적어둔 내역도 막대에 나와야 한다 — 목록을 돌지 않고
           내역에 실제로 쓰인 키를 모아 접는다. */
        const sums = new Map<string, number>();
        for (const e of entries) {
            if (e.kind !== barKind) continue;
            sums.set(e.category, (sums.get(e.category) ?? 0) + e.amount);
        }
        return [...sums]
            .map(([key, sum]) => ({
                label: catLabel(barKind, key),
                sum,
                pct: Math.round((sum / total) * 100),
            }))
            .sort((a, b) => b.sum - a.sum);
    }, [entries, barKind, totals, customCategories, locale]); // eslint-disable-line react-hooks/exhaustive-deps

    /* 달력 한 칸에 얹을 그날 구분별 합. 그 달 내역이 이미 전부 있어 요청이 더 필요 없다. */
    const byDay = useMemo(() => {
        const map = new Map<string, Record<LedgerKind, number>>();
        for (const e of entries) {
            const cur = map.get(e.entry_date) ?? { income: 0, expense: 0, saving: 0 };
            cur[e.kind] += e.amount;
            map.set(e.entry_date, cur);
        }
        return map;
    }, [entries]);

    /* 날짜로 묶는다 — entries 가 이미 날짜 내림차순이라 Map 삽입 순서가 곧 표시 순서다. */
    const days = useMemo(() => {
        const map = new Map<string, LedgerEntry[]>();
        for (const e of entries) {
            const bucket = map.get(e.entry_date);
            if (bucket) bucket.push(e);
            else map.set(e.entry_date, [e]);
        }
        return [...map].map(([date, items]) => ({
            date,
            items,
            net: items.reduce((s, e) => s + (e.kind === "income" ? e.amount : -e.amount), 0),
        }));
    }, [entries]);

    /* ─── 끌어 옮기기 ─────────────────────────────────────────── */
    async function handleReorder(date: string, ids: number[]) {
        const result = await dispatch(reqReorderLedgerEntries({ date, ids }));
        if (result.meta.requestStatus === "fulfilled") return;

        // 낙관적으로 옮겨둔 자리는 되돌릴 수가 없다 — 그 달을 다시 읽어 서버 순서로 맞춘다.
        dispatch(reqGetLedger(month));

        // 그리고 왜 돌아왔는지 말한다. 말없이 제자리로 가면 끌기가 고장 난 것처럼 보인다 —
        // 실제로는 워커가 거절했거나 아직 그 경로를 모르는 것이다.
        const reason = (result as unknown as { error?: { message?: string } }).error?.message;
        setToast(t("reorderFailed", { reason: reason ?? t("retryLater") }));
    }

    const { dragId, dropTarget, rowProps, dayProps, consumeDragClick, bindDragSurface } =
        useEntryDrag({ days, onDrop: handleReorder });

    /* ─── 시트 열고 닫기 ───────────────────────────────────────── */
    function changeKind(kind: LedgerKind, keep?: string) {
        setFKind(kind);
        closeCatForm();
        const list = categoriesOf(kind, customCategories);
        setFCategory(keep && list.some(c => c.key === keep) ? keep : list[0].key);
    }

    function closeCatForm() {
        setNewCatOpen(false);
        setNewCatLabel("");
        setCatEditId(null);
    }

    function openCatForm(edit?: { id: number; label: string }) {
        setCatEditId(edit?.id ?? null);
        setNewCatLabel(edit?.label ?? "");
        setNewCatOpen(true);
    }

    /** 입력 줄 하나가 만들기와 이름 고치기를 겸한다 — 열려 있는 동안 무엇을 하는지는 catEditId 가 안다. */
    async function handleSaveCategory() {
        const label = newCatLabel.trim();
        if (!label) return;

        if (catEditId !== null) {
            const result = await dispatch(reqRenameLedgerCategory({ id: catEditId, label }));
            if (result.meta.requestStatus !== "fulfilled") return;
            // 내역은 이 항목의 id 를 가리키고 있어 목록·막대의 이름이 저절로 따라온다.
            closeCatForm();
            setToast(t("toast.renamed"));
            return;
        }

        const result = await dispatch(reqAddLedgerCategory({ kind: fKind, label }));
        if (result.meta.requestStatus !== "fulfilled") return;
        // 방금 만든 항목을 바로 고른 상태로 둔다 — 만들고 또 눌러야 하면 두 번 일하는 셈이다.
        const created = (result.payload as { data?: StoredCategory } | undefined)?.data;
        if (created) setFCategory(catKey(created.id));
        closeCatForm();
    }

    async function handleDeleteCategory(id: number, label: string) {
        const result = await dispatch(reqDeleteLedgerCategory({ id, label }));
        if (result.meta.requestStatus !== "fulfilled") return;
        // 고른 항목이 사라졌으면 첫 칸으로 되돌린다.
        if (fCategory === catKey(id)) setFCategory(categoriesOf(fKind, [])[0].key);
        closeCatForm();
        setToast(t("toast.categoryDeleted"));
    }

    function openAdd(date?: string) {
        setEditingId(null);
        setAskDelete(false);
        setFDate(date ?? (month === thisMonth ? todayKst() : `${month}-01`));
        changeKind("income");
        setFAmount("");
        setFMemo("");
        setFormError(null);
        setSheetOpen(true);
    }

    /* 달력에서 날짜를 누르면 — 기록이 있으면 그 줄로 데려가고, 없으면 그 날짜로 기입을 연다.
       빈 칸을 눌렀을 때 아무 일도 안 하면 달력이 읽기 전용 그림이 되어버린다. */
    function pickDay(date: string) {
        setCalendarOpen(false);
        if (byDay.has(date)) {
            requestAnimationFrame(() => {
                document.getElementById(`ledger-day-${date}`)
                    ?.scrollIntoView({ behavior: "smooth", block: "center" });
            });
            return;
        }
        openAdd(date);
    }

    function openEdit(entry: LedgerEntry) {
        setEditingId(entry.id);
        setAskDelete(false);
        setFDate(entry.entry_date);
        changeKind(entry.kind, entry.category);
        setFAmount(entry.amount.toLocaleString("ko-KR"));
        setFMemo(entry.memo ?? "");
        setFormError(null);
        setSheetOpen(true);
    }

    const amountValue = () => Number(fAmount.replace(/[^\d]/g, ""));
    const setAmountNumber = (n: number) => setFAmount(n ? n.toLocaleString("ko-KR") : "");

    function closeSheet() {
        setSheetOpen(false);
        setDragY(0);
        dragStartRef.current = null;
    }

    /* 손잡이·제목 줄에서만 잡는다 — 본문은 스크롤 영역이라 여기서 잡으면 둘이 싸운다.
       90px 넘게 내리면 닫고, 덜 내리면 제자리로 돌아온다. */
    const CLOSE_AT = 90;

    function onDragStart(e: React.PointerEvent) {
        // 데스크톱에서는 가운데 뜨는 대화상자라 끌어내릴 이유가 없다.
        if (window.matchMedia("(min-width: 640px)").matches) return;
        dragStartRef.current = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
    }

    function onDragMove(e: React.PointerEvent) {
        if (dragStartRef.current === null) return;
        setDragY(Math.max(0, e.clientY - dragStartRef.current));
    }

    function onDragEnd() {
        if (dragStartRef.current === null) return;
        dragStartRef.current = null;
        if (dragY > CLOSE_AT) closeSheet();
        else setDragY(0);
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        const amount = amountValue();
        // "0" 은 입력값이 있는 상태라 저장 버튼이 열려 있다. 조용히 되돌아가면
        // 눌러도 아무 일이 없는 것처럼 보이므로 이유를 적어준다.
        if (!amount) {
            setFormError(t("amountPositive"));
            return;
        }
        setFormError(null);

        const payload: NewLedgerEntry = {
            entry_date: fDate,
            kind: fKind,
            category: fCategory,
            amount,
            memo: fMemo.trim() || undefined,
        };
        const entered = fDate.slice(0, 7);

        if (editingId !== null) {
            // 수정은 한 건만 고치러 들어온 흐름이라 저장하면 닫는다.
            const result = await dispatch(reqUpdateLedgerEntry({ id: editingId, entry: payload }));
            if (result.meta.requestStatus !== "fulfilled") return;
            closeSheet();
            setToast(t("toast.edited"));
            if (entered !== month) dispatch(setLedgerMonth(entered));
            return;
        }

        const result = await dispatch(reqAddLedgerEntry(payload));
        if (result.meta.requestStatus !== "fulfilled") return;

        // 기입은 한 번에 여러 건을 넣는다. 금액·메모만 비우고 열어둔 채 금액으로 돌아간다.
        setFAmount("");
        setFMemo("");
        setJustAddedId((result.payload as { data?: { id?: number } })?.data?.id ?? null);
        setToast(t("toast.saved"));
        amountRef.current?.focus();

        if (entered !== month) dispatch(setLedgerMonth(entered));
    }

    async function handleDelete() {
        if (editingId === null) return;
        const result = await dispatch(reqDeleteLedgerEntry(editingId));
        if (result.meta.requestStatus !== "fulfilled") return;
        closeSheet();
        setToast(t("toast.deleted"));
    }

    // 미들웨어가 로그아웃 상태를 막아주지만, 보고 있는 사이 세션이 만료되면 여기로 떨어진다.
    const signedOut = status === "unauthenticated";
    const loading = status === "loading" || (loadState === "pending" && entries.length === 0);

    /* 남의 가계부를 보고 있으면 그 사실이 제목에 드러나야 한다 —
       어느 장부에 적고 있는지 모르면 잘못 적는다. */
    const activeLedger = ledgers.find(l => l.owner_user_id === activeOwner);
    const viewingShared = activeOwner !== null;

    const header = (
        <PageHeader
            title={viewingShared ? t("sharedTitle", { name: activeLedger?.owner_name ?? t("sharedFallback") }) : t("title")}
            mobileTitleInNavigation={!viewingShared}
            meta={
                viewingShared
                    ? <><span>{t("metaShared1")}</span><span aria-hidden>·</span><span>{t("metaShared2")}</span></>
                    : members.length > 0
                        ? <><span>{t("metaMembers", { count: members.length })}</span><span aria-hidden>·</span><span>{t("metaMembers2")}</span></>
                        : <><span>{t("metaOwn1")}</span><span aria-hidden>·</span><span>{t("metaOwn2")}</span></>
            }
            containerClassName="service-container"
            actions={
                <button
                    type="button"
                    onClick={() => { setShareOpen(true); setCopied(false); dispatch(clearLedgerInvite()); }}
                    className={PAGE_ACTION_CLS}
                >
                    <Users size={14} />
                    {t("inviteManage")}
                </button>
            }
        />
    );

    if (signedOut) {
        return (
            <div className="min-h-screen bg-surface-canvas dark:bg-surface-dark-canvas">
                {header}
                <div className="service-container py-6">
                    <div className={cn(CARD_CLS, "py-12 px-4 text-center")}>
                        <p className="text-[13px] font-bold text-neutral-700 dark:text-neutral-300">
                            {t("signInPrompt")}
                        </p>
                        <p className="mt-1.5 text-xs text-neutral-400 dark:text-neutral-500">
                            {t("signInNote")}
                        </p>
                        <Link
                            href="/login?callbackUrl=/ledger"
                            className="inline-block service-button mt-4 px-5 py-2.5 bg-brand hover:bg-brand-hover text-brand-on text-xs font-black"
                        >
                            {t("signInAgain")}
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div ref={bindDragSurface} className="min-h-screen bg-surface-canvas dark:bg-surface-dark-canvas">
            {header}

            {toast && (
                <div
                    key={toast}
                    role="status"
                    className="expire fixed top-[60px] md:top-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full bg-brand text-brand-on text-xs font-black shadow-lg shadow-brand/30"
                    // "저장했습니다" 는 스쳐도 되지만, 무엇이 잘못됐다는 말은 읽을 시간이 있어야 한다.
                    style={{ "--expire-ms": toast.length > 20 ? "3200ms" : "1600ms" } as React.CSSProperties}
                    onAnimationEnd={() => setToast(null)}
                >
                    {toast}
                </div>
            )}

            <div className="service-container desktop-panel-grid py-6 space-y-6 lg:space-y-0">

                {/* ⓪ 가계부 전환 — 볼 수 있는 가계부가 둘 이상일 때만 나온다.
                    혼자 쓰는 사람에게는 없던 UI 가 생기지 않는다. */}
                {ledgers.length > 1 && (
                    <div className={cn(CARD_CLS, "flex gap-1.5 p-1.5 overflow-x-auto")}>
                        {ledgers.map(l => {
                            const on = l.is_mine ? activeOwner === null : activeOwner === l.owner_user_id;
                            return (
                                <button
                                    key={l.owner_user_id}
                                    type="button"
                                    onClick={() => dispatch(setActiveOwner(l.is_mine ? null : l.owner_user_id))}
                                    aria-pressed={on}
                                    className={cn(
                                        "shrink-0 min-h-[40px] px-3.5 rounded-xl text-[13px] font-bold transition-colors",
                                        on
                                            ? "bg-brand text-brand-on"
                                            : "bg-surface-canvas dark:bg-surface-dark-canvas text-neutral-600 dark:text-neutral-400 hover:bg-surface-muted-hover dark:hover:bg-surface-dark-hover"
                                    )}
                                >
                                    {l.is_mine ? t("myLedger") : t("ownerTab", { name: l.owner_name ?? t("sharedFallback") })}
                                </button>
                            );
                        })}
                    </div>
                )}

                  <div className={cn(CARD_CLS, "sticky top-[var(--topbar-h)] z-30 md:static md:z-auto lg:col-span-2")}>
                    <div className="flex items-center justify-center gap-1 p-1.5">
                        <button
                            type="button"
                            onClick={() => dispatch(setLedgerMonth(shiftMonth(month, -1)))}
                            className="w-11 h-11 rounded-xl flex items-center justify-center text-neutral-600 dark:text-neutral-400 hover:bg-surface-muted-hover dark:hover:bg-surface-dark-hover transition-colors"
                            aria-label={t("prevMonth")}
                        >
                            <ChevronLeft size={18} strokeWidth={2.4} />
                        </button>

                        <button
                            type="button"
                            onClick={() => setCalendarOpen(v => !v)}
                            aria-expanded={calendarOpen}
                            className="flex-1 sm:flex-none sm:min-w-[150px] h-11 flex items-center justify-center gap-1.5 rounded-xl text-[15px] font-black tracking-[-0.02em] text-neutral-900 dark:text-white hover:bg-surface-muted-hover dark:hover:bg-surface-dark-hover transition-colors"
                        >
                            {t("yearMonth", monthParams(t as never, month))}
                            <ChevronDown
                                size={13} strokeWidth={2.6}
                                className={cn("text-neutral-400 transition-transform", calendarOpen && "rotate-180")}
                            />
                        </button>

                        <button
                            type="button"
                            onClick={() => dispatch(setLedgerMonth(shiftMonth(month, 1)))}
                            disabled={month >= thisMonth}
                            className="w-11 h-11 rounded-xl flex items-center justify-center text-neutral-600 dark:text-neutral-400 hover:bg-surface-muted-hover dark:hover:bg-surface-dark-hover disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors"
                            aria-label={t("nextMonth")}
                        >
                            <ChevronRight size={18} strokeWidth={2.4} />
                        </button>
                    </div>

                    {calendarOpen && (
                        <div className="max-h-[calc(100dvh-184px)] overflow-y-auto overscroll-contain md:max-h-none md:overflow-visible px-2 pb-2.5 border-t border-neutral-100 dark:border-border-subtle-dark">
                            <div className="grid grid-cols-7 pt-2 pb-1">
                                {weekdays(locale).map((w, i) => (
                                    <div key={w} className={cn(
                                        "text-center text-[10px] font-black",
                                        i === 0 ? "text-red-400" : i === 6 ? "text-sky-400" : "text-neutral-400"
                                    )}>
                                        {w}
                                    </div>
                                ))}
                            </div>

                            <div className="grid grid-cols-7 gap-y-0.5">
                                {monthGrid(month).map((date, i) => {
                                    if (!date) return <div key={`pad-${i}`} />;
                                    const day = byDay.get(date);
                                    const isToday = date === todayKst();
                                    const future = date > todayKst();
                                    /* 칸 하나에 숫자는 하나뿐이다 — '사용금액'이 먼저고,
                                       없으면 수입, 그것도 없으면 저축을 보여준다. */
                                    const shown = day && (["expense", "income", "saving"] as LedgerKind[])
                                        .find(k => day[k] > 0);
                                    const kinds = day ? KIND_ORDER.filter(k => day[k] > 0).length : 0;
                                    return (
                                        <button
                                            key={date}
                                            type="button"
                                            onClick={() => pickDay(date)}
                                            className={cn(
                                                "flex flex-col items-center justify-start gap-0.5 py-1 rounded-lg min-h-[44px] transition-colors",
                                                "hover:bg-surface-muted-hover dark:hover:bg-surface-dark-hover",
                                                future && "opacity-40"
                                            )}
                                            aria-label={day && shown ? t("calDayAria", { day: Number(date.slice(8)), kind: kindLabel(shown), amount: won(day[shown]) }) : t("calDayEmpty", { day: Number(date.slice(8)) })}
                                        >
                                            <span className={cn(
                                                "w-6 h-[18px] flex items-center justify-center rounded-full text-[11px] font-black tabular-nums",
                                                isToday
                                                    ? "bg-brand text-brand-on"
                                                    : i % 7 === 0 ? "text-red-500"
                                                        : i % 7 === 6 ? "text-sky-500"
                                                            : "text-neutral-700 dark:text-neutral-300"
                                            )}>
                                                {Number(date.slice(8))}
                                            </span>

                                            {day && shown ? (
                                                <span className={cn(
                                                    "text-[9px] font-black tabular-nums leading-none",
                                                    shown === "expense" ? "text-red-500 dark:text-red-400" : KIND_STYLE[shown].amount
                                                )}>
                                                    {compactCell(day[shown], locale)}
                                                </span>
                                            ) : (
                                                <span className="h-[9px]" />
                                            )}

                                            {/* 한 날에 구분이 둘 이상이면 가려진 것이 있다는 뜻으로 점 하나 */}
                                            <span className={cn(
                                                "w-1 h-1 rounded-full",
                                                kinds > 1 ? "bg-brand" : "bg-transparent"
                                            )} />
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="flex items-center justify-between gap-2 mt-1.5 pt-2 border-t border-neutral-100 dark:border-border-subtle-dark">
                                <span className="text-[10px] text-neutral-400 dark:text-neutral-500">
                                    {t("calendarHint")}
                                </span>
                                {/* 몇 해 전으로 가려고 ◀ 를 스무 번 누르게 두지 않는다 */}
                                <label className="relative shrink-0 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-surface-dark-border text-[11px] font-bold text-neutral-500 dark:text-neutral-400 cursor-pointer hover:bg-surface-muted-hover dark:hover:bg-surface-dark-hover transition-colors">
                                    {t("otherMonth")}
                                    <input
                                        type="month"
                                        value={month}
                                        max={thisMonth}
                                        onChange={e => { if (e.target.value) dispatch(setLedgerMonth(e.target.value)); }}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                        aria-label={t("otherMonthPick")}
                                    />
                                </label>
                            </div>
                        </div>
                    )}
                </div>

                {/* ④ 자산·부채 — 아래 내역은 **흐름**(이 달 들어오고 나간 돈)이고
                    이 칸은 **잔고**(달이 끝난 시점에 가진 것과 갚을 것)다.
                    흐름을 아무리 더해도 잔고가 안 나오므로 따로 적는다.
                    달마다 가장 먼저 챙기는 칸이라 달 고르개 바로 밑에 펼쳐 둔다.
                    데스크톱 두 열에서는 달 고르개와 함께 두 열에 걸친다 — 한 열에만 두면
                    펼친 이 칸의 높이만큼 옆 열이 비어 요약이 첫 화면 밖으로 밀린다. */}
                <SecondarySection title={t("balanceSection")} defaultOpen className="lg:col-span-2">
                <BalancePanel
                    month={month}
                    thisMonthKst={thisMonth}
                    balances={balances}
                    mutating={mutating}
                    range={balanceRange}
                    onRange={setBalanceRange}
                    onMonth={(m) => dispatch(setLedgerMonth(m))}
                    onSave={async (assets, liabilities, items) => {
                        // **결과를 돌려준다.** 예전에는 던지고 잊어서, 워커가 404 를 내도
                        // 폼이 닫히고 값은 그대로였다 — 「저장했는데 반영이 안 된다」의 정체다.
                        const r = await dispatch(reqPutLedgerBalance({ month, assets, liabilities, items }));
                        const failed = (r as unknown as { error?: { message?: string } }).error;
                        return failed ? (failed.message ?? t("unknownError")) : null;
                    }}
                    onClear={() => dispatch(reqDeleteLedgerBalance(month))}
                />

                </SecondarySection>

                {/* ② 요약 — 남은 돈을 크게 한 줄, 아래에 수입·소비·저축 세 칸.
                    소비와 저축을 한 칸에 묶으면 "이번 달 얼마 썼나"를 다시 셈해야 한다. */}
                <div className={CARD_CLS}>
                    <div className="px-4 pt-3.5 pb-3 text-center border-b border-neutral-100 dark:border-border-subtle-dark">
                        <div className={FIELD_LABEL_CLS}>{t("leftover")}</div>
                        <div className={cn(
                            "mt-0.5 text-[27px] font-black tracking-[-0.03em] tabular-nums",
                            net < 0 ? "text-red-600 dark:text-red-400" : "text-brand-ink"
                        )}>
                            {loading ? "—" : `${net > 0 ? "+" : ""}${won(net)}`}
                        </div>
                        {!loading && savingRate !== null && (
                            <div className="mt-1 text-[11px] font-bold text-neutral-400 dark:text-neutral-500 tabular-nums">
                                {t("savingRate", { rate: savingRate })}
                            </div>
                        )}
                    </div>
                    <div className="grid grid-cols-3 divide-x divide-neutral-100 dark:divide-border-subtle-dark">
                        {(["income", "expense", "saving"] as LedgerKind[]).map(k => (
                            <div key={k} className="py-3 px-2 text-center">
                                <div className={FIELD_LABEL_CLS}>
                                    {k === "expense" ? t("kind.spending") : kindLabel(k)}
                                </div>
                                <div className={cn(
                                    "mt-1 text-[15px] sm:text-[17px] font-black tracking-[-0.02em] tabular-nums",
                                    k === "expense" ? "text-red-600 dark:text-red-400" : KIND_STYLE[k].amount
                                )}>
                                    {loading ? "—" : won(totals[k])}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ⑤ 기입 — 데스크톱은 흐름 안의 버튼, 모바일은 아래 고정 FAB */}
                <button
                    type="button"
                    onClick={() => openAdd()}
                    className={cn(PAGE_PRIMARY_ACTION_CLS, "hidden w-full py-3.5 sm:flex")}
                >
                    <Plus size={15} strokeWidth={2.6} />
                    {t("addEntry")}
                </button>

                {/* ⑥ 내역 */}
                <section className={cn(CARD_CLS, "overflow-hidden")}>
                    <div className="flex items-center justify-between px-4 pt-3 pb-2.5 border-b border-neutral-100 dark:border-border-subtle-dark">
                        <h2 className={FIELD_LABEL_CLS}>{t("entries")}</h2>
                        <div className="flex items-baseline gap-2">
                            {/* 손잡이를 줄마다 붙이면 목록이 시끄러워진다 — 한 줄로 알린다 */}
                            {entries.length > 1 && (
                                <span className="text-[11px] font-bold text-neutral-300 dark:text-neutral-600">
                                    <span className="sm:hidden">{t("dragHintShort")}</span>
                                    <span className="hidden sm:inline">{t("dragHintLong")}</span>
                                </span>
                            )}
                            {entries.length > 0 && (
                                <span className="text-[11px] font-bold text-neutral-400">{t("entryCount", { count: entries.length })}</span>
                            )}
                        </div>
                    </div>

                    {loading ? (
                        <div className="divide-y divide-neutral-50 dark:divide-border-subtle-dark/40">
                            {[0, 1, 2].map(i => (
                                <div key={i} className="h-[56px] bg-neutral-200 dark:bg-surface-dark-elevated animate-pulse" />
                            ))}
                        </div>
                    ) : entries.length === 0 ? (
                        <div className="py-10 px-4 text-center text-[13px] text-neutral-400 dark:text-neutral-500">
                            <span className="block text-2xl mb-2 opacity-60" aria-hidden>📭</span>
                            {t("emptyMonth1")}
                            <br />{t("emptyMonth2")}
                        </div>
                    ) : (
                        <div>
                            {days.map(day => (
                                <div key={day.date}>
                                    <div
                                        id={`ledger-day-${day.date}`}
                                        {...dayProps(day.date)}
                                        className={cn(
                                            "flex items-baseline justify-between gap-3 px-4 py-1.5 bg-surface-canvas dark:bg-surface-dark border-y border-neutral-100 dark:border-border-subtle-dark scroll-mt-20",
                                            // 머리글 위에 놓으면 그 날 맨 위로 간다 — 그 사실을 색으로 알린다
                                            dropTarget?.date === day.date && dropTarget.index === 0 && "bg-brand-light dark:bg-brand-muted/60"
                                        )}
                                    >
                                        <span className="text-[11px] font-black text-neutral-500 dark:text-neutral-400 tabular-nums">
                                            {dayLabel(day.date)}
                                        </span>
                                        <span className={cn(
                                            "text-[11px] font-black tabular-nums",
                                            day.net < 0 ? "text-red-600 dark:text-red-400" : "text-brand-ink"
                                        )}>
                                            {signed(day.net)}
                                        </span>
                                    </div>

                                    <div className="divide-y divide-neutral-50 dark:divide-border-subtle-dark/40">
                                        {day.items.map((e, i) => {
                                            const style = KIND_STYLE[e.kind];
                                            const lifted = dragId === e.id;
                                            // 놓을 자리는 줄 사이의 선이다 — i 앞, 그리고 마지막이면 뒤에도.
                                            const lineBefore = dropTarget?.date === day.date && dropTarget.index === i && i > 0;
                                            const lineAfter =
                                                dropTarget?.date === day.date &&
                                                dropTarget.index === i + 1 &&
                                                i === day.items.length - 1;
                                            return (
                                                /* 줄 전체가 수정 진입점 — 작은 아이콘을 겨눌 필요가 없다.
                                                   꾹 누르면 들려서 순서·날짜를 바꾼다(useEntryDrag). */
                                                <button
                                                    key={e.id}
                                                    type="button"
                                                    {...rowProps(e.id, day.date)}
                                                    onClick={() => { if (!consumeDragClick()) openEdit(e); }}
                                                    onAnimationEnd={ev => { if (ev.target === ev.currentTarget) setJustAddedId(null); }}
                                                    className={cn(
                                                        "w-full grid grid-cols-[auto_1fr_auto_auto] items-center gap-2.5 px-3 sm:px-4 py-2.5 min-h-[56px] text-left transition-colors select-none",
                                                        lineBefore && "shadow-[inset_0_2px_0_0_#16a34a]",
                                                        lineAfter && "shadow-[inset_0_-2px_0_0_#16a34a]",
                                                        lifted
                                                            ? "opacity-45 bg-surface-muted-hover dark:bg-surface-dark-hover"
                                                            : justAddedId === e.id
                                                                ? "expire [--expire-ms:1600ms] bg-brand-light/70 dark:bg-brand-muted/40"
                                                                : "hover:bg-surface-muted-hover dark:hover:bg-surface-dark-hover"
                                                    )}
                                                    aria-label={t("entryAria", { date: e.entry_date, category: catLabel(e.kind, e.category), amount: won(e.amount) })}
                                                >
                                                    <span className={cn(
                                                        "text-[11px] font-black px-2 py-0.5 rounded-md whitespace-nowrap",
                                                        style.badge
                                                    )}>
                                                        {catLabel(e.kind, e.category)}
                                                    </span>
                                                    <span className={cn(
                                                        "text-xs truncate",
                                                        e.memo ? "text-neutral-500 dark:text-neutral-400" : "text-neutral-300 dark:text-neutral-600 italic"
                                                    )}>
                                                        {e.memo || t("noMemo")}
                                                    </span>
                                                    <span className={cn(
                                                        "text-[13px] font-black tabular-nums whitespace-nowrap",
                                                        style.amount
                                                    )}>
                                                        {e.kind === "income" ? "+" : "−"}{e.amount.toLocaleString("ko-KR")}
                                                    </span>
                                                    <ChevronRight size={15} strokeWidth={2.4} className="text-neutral-300 dark:text-neutral-600" />
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* ③ 항목별 막대 */}
                <SecondarySection title={t("byCategorySection")}>
                <section className={CARD_CLS}>
                    <div className="flex items-center justify-between px-4 pt-3 pb-2.5 border-b border-neutral-100 dark:border-border-subtle-dark">
                        <h2 className={FIELD_LABEL_CLS}>{t("byCategory")}</h2>
                        <div className="flex rounded-lg border border-neutral-200 dark:border-border-subtle-dark overflow-hidden">
                            {KIND_ORDER.map(k => (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => setBarKind(k)}
                                    aria-pressed={barKind === k}
                                    className={cn(
                                        "px-3 min-h-[34px] text-[11px] font-black transition-colors",
                                        barKind === k
                                            ? KIND_STYLE[k].solid
                                            : "bg-surface-card dark:bg-surface-dark-card text-neutral-500 hover:bg-neutral-50 dark:hover:bg-surface-dark-muted"
                                    )}
                                >
                                    {kindLabel(k)}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="px-4 py-3.5 flex flex-col gap-3">
                        {buckets.length === 0 ? (
                            <div className="py-3 text-center text-xs text-neutral-400 dark:text-neutral-500">
                                {t("noneInKind", { kind: kindLabel(barKind) })}
                            </div>
                        ) : buckets.map(b => (
                            /* 이름과 막대를 위아래로 — "주식 배당" 같은 긴 이름이 잘리지 않는다 */
                            <div key={b.label} className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-1">
                                <span className="text-xs font-bold text-neutral-600 dark:text-neutral-400">{b.label}</span>
                                <span className="text-xs font-black tabular-nums text-neutral-800 dark:text-neutral-200 whitespace-nowrap">
                                    {b.sum.toLocaleString("ko-KR")}
                                    <span className="ml-1.5 text-[11px] font-medium text-neutral-400">{b.pct}%</span>
                                </span>
                                <span className="col-span-2 h-2 rounded-full bg-neutral-100 dark:bg-surface-dark-hover overflow-hidden">
                                    <span
                                        className={cn("block h-full rounded-full transition-all duration-300", KIND_STYLE[barKind].bar)}
                                        style={{ width: `${Math.max(b.pct, 2)}%` }}
                                    />
                                </span>
                            </div>
                        ))}
                    </div>
                </section>
                </SecondarySection>

                {goalStorageKey && (
                    <SecondarySection title={t("goalSection")}>
                    <AssetGoalPanel key={goalStorageKey} storageKey={goalStorageKey} month={month}
                        current={goalBalance ? netWorth(goalBalance) : null} />
                    </SecondarySection>
                )}

                {loadState === "rejected" && !sheetOpen && (
                    <p className="text-center text-xs font-bold text-red-600 dark:text-red-400">
                        {t("loadFailed", { error: error ?? "" })}
                    </p>
                )}
            </div>

            {/* 모바일 FAB — 하단 탭바(64px) 위에 떠 있어 어디까지 스크롤해도 닿는다 */}
            {!sheetOpen && (
                <button
                    type="button"
                    onClick={() => openAdd()}
                    className={cn(PAGE_PRIMARY_ACTION_CLS, "fixed right-4 bottom-[76px] z-40 min-h-[52px] rounded-full px-5 text-sm sm:hidden")}
                >
                    <Plus size={18} strokeWidth={2.8} />
                    {t("fabAdd")}
                </button>
            )}

            {/* ── 공유 시트 ── */}
            {shareOpen && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
                    <div className="absolute inset-0 bg-neutral-900/45" onClick={() => setShareOpen(false)} aria-hidden />
                    <div className="relative w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-surface-card dark:bg-surface-dark-card border-t sm:border border-neutral-200 dark:border-border-subtle-dark rounded-t-3xl sm:rounded-2xl px-4 pt-2 pb-5 sm:pb-4 shadow-2xl">
                        <div className="sm:hidden w-9 h-1 rounded-full bg-neutral-200 dark:bg-surface-dark-muted mx-auto mt-1 mb-3" aria-hidden />
                        <h2 className="text-[15px] font-black tracking-[-0.02em] text-neutral-900 dark:text-white mb-1">
                            {t("shareTitle")}
                        </h2>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">
                            {t.rich("shareIntro", { b: bold })}
                        </p>

                        {/* 지금 들어와 있는 사람 */}
                        <div className="flex flex-col gap-1.5 mb-4">
                            <span className={FIELD_LABEL_CLS}>{t("members")}</span>
                            {members.length === 0 ? (
                                <p className="text-xs text-neutral-400 dark:text-neutral-500 py-1">{t("noMembers")}</p>
                            ) : (
                                <div className="flex flex-col gap-1">
                                    {members.map(m => (
                                        <div key={m.user_id} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-canvas dark:bg-surface-dark-canvas">
                                            <span className="w-6 h-6 rounded-full bg-neutral-200 dark:bg-surface-dark-elevated flex items-center justify-center text-[10px] font-black text-neutral-700 dark:text-neutral-200">
                                                {m.name?.[0] ?? "?"}
                                            </span>
                                            <span className="text-[13px] font-bold text-neutral-700 dark:text-neutral-300">
                                                {m.name ?? t("noName")}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* 초대 링크 */}
                        <div className="flex flex-col gap-1.5">
                            <span className={FIELD_LABEL_CLS}>{t("inviteLink")}</span>
                            {inviteToken ? (
                                <>
                                    <div className="px-3 py-2.5 rounded-xl bg-surface-canvas dark:bg-surface-dark-canvas border border-neutral-200 dark:border-border-subtle-dark text-[11px] font-mono break-all text-neutral-600 dark:text-neutral-400">
                                        {inviteUrl(inviteToken)}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            await navigator.clipboard?.writeText(inviteUrl(inviteToken));
                                            setCopied(true);
                                            setToast(t("toast.linkCopied"));
                                        }}
                                        className="service-button min-h-[48px] bg-brand hover:bg-brand-hover text-brand-on text-sm font-black flex items-center justify-center gap-1.5"
                                    >
                                        {copied ? <Check size={16} strokeWidth={2.6} /> : <Link2 size={16} strokeWidth={2.4} />}
                                        {copied ? t("copied") : t("copyLink")}
                                    </button>
                                    <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
                                        {t("inviteNote")}
                                    </p>
                                </>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => dispatch(reqCreateLedgerInvite())}
                                    disabled={mutating}
                                    className="service-button min-h-[48px] bg-brand hover:bg-brand-hover text-brand-on text-sm font-black flex items-center justify-center gap-1.5 disabled:opacity-50"
                                >
                                    <Link2 size={16} strokeWidth={2.4} />
                                    {mutating ? t("creating") : t("createInvite")}
                                </button>
                            )}
                        </div>

                        {error && (
                            <p role="alert" className="mt-3 text-xs font-bold text-red-600 dark:text-red-400">{error}</p>
                        )}

                        <button
                            type="button"
                            onClick={() => setShareOpen(false)}
                            className="w-full min-h-[48px] mt-3 rounded-xl border border-neutral-200 dark:border-surface-dark-border bg-surface-canvas dark:bg-surface-dark-canvas text-sm font-black text-neutral-600 dark:text-neutral-400"
                        >
                            {t("close")}
                        </button>
                    </div>
                </div>
            )}

            {/* ── 기입·수정 시트 ── */}
            {sheetOpen && (
                <div ref={bindEntrySheet} className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
                    <div
                        className="absolute inset-0 bg-neutral-900/45"
                        // 끄는 만큼 뒷배경이 옅어져 "닫히는 중"이 눈에 보인다
                        style={dragY ? { opacity: Math.max(0, 1 - dragY / 260) } : undefined}
                        onClick={closeSheet}
                        aria-hidden
                    />
                    <form
                        onSubmit={handleSubmit}
                        style={dragY ? { transform: `translateY(${dragY}px)`, transition: "none" } : undefined}
                        className="relative w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-surface-card dark:bg-surface-dark-card border-t sm:border border-neutral-200 dark:border-border-subtle-dark rounded-t-3xl sm:rounded-2xl px-4 pt-2 pb-5 sm:pb-4 shadow-2xl transition-transform duration-200"
                    >
                        {/* 손잡이·제목 줄이 드래그 영역 — 본문은 스크롤이라 여기서만 잡는다 */}
                        <div
                            onPointerDown={onDragStart}
                            onPointerMove={onDragMove}
                            onPointerUp={onDragEnd}
                            onPointerCancel={onDragEnd}
                            className="touch-none select-none sm:touch-auto"
                        >
                            <div className="sm:hidden w-9 h-1 rounded-full bg-neutral-200 dark:bg-surface-dark-muted mx-auto mt-1 mb-3" aria-hidden />

                            <div className="flex items-baseline justify-between gap-3 mb-3">
                                <h2 className="text-[15px] font-black tracking-[-0.02em] text-neutral-900 dark:text-white">
                                    {editing ? t("editHeading") : t("addEntry")}
                                </h2>
                                {editing && (
                                    <span className="text-[11px] text-neutral-400 tabular-nums">
                                        {t("recordOn", { date: fDate.replace(/-/g, ".") })}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* 구분 */}
                        <div className="flex flex-col gap-1.5 mb-3">
                            <span className={FIELD_LABEL_CLS}>{t("kindField")}</span>
                            <div className="flex rounded-xl border border-neutral-200 dark:border-border-subtle-dark overflow-hidden">
                                {KIND_ORDER.map(k => (
                                    <button
                                        key={k}
                                        type="button"
                                        onClick={() => changeKind(k, fCategory)}
                                        aria-pressed={fKind === k}
                                        className={cn(
                                            "flex-1 min-h-[46px] text-sm font-black transition-colors",
                                            fKind === k
                                                ? KIND_STYLE[k].solid
                                                : "bg-surface-canvas dark:bg-surface-dark-canvas text-neutral-500"
                                        )}
                                    >
                                        {kindLabel(k)}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* 금액 — 이 화면에서 가장 자주 치는 값이라 가장 크게 */}
                        <div className="flex flex-col gap-1.5 mb-3">
                            <label htmlFor="f-amt" className={FIELD_LABEL_CLS}>{t("amountField")}</label>
                            <div className="flex items-baseline gap-1.5 px-3.5 py-2.5 rounded-2xl bg-surface-canvas dark:bg-surface-dark-canvas border border-neutral-200 dark:border-border-subtle-dark focus-within:border-brand-ink focus-within:ring-1 focus-within:ring-brand-ink">
                                <input
                                    ref={amountRef}
                                    // 새로 적을 때만 금액부터 — 고치러 열었을 때 키보드가 올라오면 내용을 가린다.
                                    autoFocus={editingId === null}
                                    id="f-amt" type="text" inputMode="numeric" required placeholder="0"
                                    autoComplete="off"
                                    value={fAmount}
                                    onChange={e => {
                                        const digits = e.target.value.replace(/[^\d]/g, "").slice(0, 12);
                                        setFAmount(digits ? Number(digits).toLocaleString("ko-KR") : "");
                                        setFormError(null);
                                    }}
                                    className="flex-1 min-w-0 bg-transparent border-none outline-none text-right text-2xl font-black tabular-nums text-neutral-900 dark:text-white placeholder:text-neutral-300 dark:placeholder:text-neutral-600"
                                />
                                <span className="text-sm font-black text-neutral-400">{t("currencyUnit")}</span>
                            </div>
                            <div className="flex gap-1.5">
                                {QUICK_ADD.map(v => (
                                    <button
                                        key={v}
                                        type="button"
                                        onClick={() => { setAmountNumber(amountValue() + v); setFormError(null); }}
                                        className={cn(CHIP_CLS, "flex-1 border-neutral-200 dark:border-surface-dark-border bg-surface-card dark:bg-surface-dark-card text-neutral-600 dark:text-neutral-400 hover:bg-surface-muted-hover dark:hover:bg-surface-dark-hover")}
                                    >
                                        +{compactCell(v, locale)}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    onClick={() => { setFAmount(""); amountRef.current?.focus(); }}
                                    className={cn(CHIP_CLS, "w-11 px-0 border-neutral-200 dark:border-surface-dark-border bg-surface-card dark:bg-surface-dark-card text-neutral-400 hover:bg-surface-muted-hover dark:hover:bg-surface-dark-hover")}
                                    aria-label={t("clearAmount")}
                                >
                                    ←
                                </button>
                            </div>
                        </div>

                        {/* 항목 — 셀렉트 대신 칩. 한 번 탭으로 고른다 */}
                        <div className="flex flex-col gap-1.5 mb-3">
                            <span className={FIELD_LABEL_CLS}>{t("categoryField")}</span>
                            <div className="flex flex-wrap gap-1.5">
                                {categoriesOf(fKind, customCategories).map(c => {
                                    const on = c.key === fCategory;
                                    const mine = c.id !== undefined;
                                    return (
                                        <span key={c.key} className="inline-flex">
                                            <button
                                                type="button"
                                                onClick={() => setFCategory(c.key)}
                                                aria-pressed={on}
                                                className={cn(
                                                    CHIP_CLS,
                                                    // 내가 만든 항목은 고른 동안만 × 가 붙으므로 오른쪽을 붙여 잇는다
                                                    on && mine && "rounded-r-none border-r-0",
                                                    on
                                                        ? KIND_STYLE[fKind].solid
                                                        : "bg-surface-canvas dark:bg-surface-dark-canvas border-neutral-200 dark:border-border-subtle-dark text-neutral-600 dark:text-neutral-400"
                                                )}
                                            >
                                                {c.id === undefined ? catLabel(fKind, c.key) : c.label}
                                            </button>
                                            {/* 이름 고치기·지우기는 고른 항목에만 — 칩마다 붙으면 고르다가 누른다.
                                                이름을 바꿔도 그 항목으로 적어둔 기록은 새 이름으로 함께 따라오고,
                                                지우면 항목만 사라지고 기록은 그때의 이름으로 남는다. */}
                                            {on && mine && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => openCatForm({ id: c.id!, label: c.label })}
                                                        disabled={mutating}
                                                        className={cn(
                                                            CHIP_CLS, "w-9 px-0 rounded-none border-l-0 border-r-0 flex items-center justify-center",
                                                            KIND_STYLE[fKind].solid, "text-white/80 hover:text-white"
                                                        )}
                                                        aria-label={t("renameCategoryAria", { label: c.label })}
                                                    >
                                                        <Pencil size={13} strokeWidth={2.6} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteCategory(c.id!, c.label)}
                                                        disabled={mutating}
                                                        className={cn(
                                                            CHIP_CLS, "w-9 px-0 rounded-l-none border-l-0 flex items-center justify-center",
                                                            KIND_STYLE[fKind].solid, "text-white/80 hover:text-white"
                                                        )}
                                                        aria-label={t("deleteCategoryAria", { label: c.label })}
                                                    >
                                                        <X size={14} strokeWidth={2.6} />
                                                    </button>
                                                </>
                                            )}
                                        </span>
                                    );
                                })}

                                {!newCatOpen && (
                                    <button
                                        type="button"
                                        onClick={() => openCatForm()}
                                        className={cn(CHIP_CLS, "flex items-center gap-1 border-dashed border-neutral-300 dark:border-surface-dark-elevated bg-transparent text-neutral-500 dark:text-neutral-400")}
                                    >
                                        <Plus size={13} strokeWidth={2.8} />
                                        {t("categoryField")}
                                    </button>
                                )}
                            </div>

                            {newCatOpen && (
                                <div className="flex gap-1.5">
                                    <input
                                        // 열린 채로 다른 항목 이름 고치기를 누르면 다시 붙여 새로 고른다.
                                        key={catEditId ?? "new"}
                                        ref={selectNewCat}
                                        type="text"
                                        maxLength={12}
                                        placeholder={t(`catHint.${fKind}`)}
                                        value={newCatLabel}
                                        onChange={e => setNewCatLabel(e.target.value)}
                                        onKeyDown={e => {
                                            // 시트가 form 안이라 Enter 가 저장으로 새면 항목만 만들려다 기입이 된다.
                                            if (e.key === "Enter") { e.preventDefault(); handleSaveCategory(); }
                                        }}
                                        className={cn(CTL_CLS, "flex-1")}
                                        aria-label={catEditId !== null ? t("categoryNewName") : t("newCategoryName")}
                                    />
                                    <button type="button" onClick={handleSaveCategory}
                                        disabled={mutating || !newCatLabel.trim()}
                                        className="service-button min-h-[44px] px-4 bg-brand hover:bg-brand-hover text-brand-on text-xs font-black disabled:opacity-50">
                                        {catEditId !== null ? t("save") : t("add")}
                                    </button>
                                    <button type="button" onClick={closeCatForm}
                                        className="min-h-[44px] px-3 rounded-xl border border-neutral-200 dark:border-surface-dark-border bg-surface-canvas dark:bg-surface-dark-canvas text-xs font-black text-neutral-500">
                                        {t("cancel")}
                                    </button>
                                </div>
                            )}
                            {catEditId !== null && (
                                <p className="text-[11px] font-bold text-neutral-400 dark:text-neutral-500">
                                    {t("renameNote")}
                                </p>
                            )}
                        </div>

                        {/* 날짜 — 대부분 오늘이라 빠른 선택을 앞에 둔다 */}
                        <div className="flex flex-col gap-1.5 mb-3">
                            <label htmlFor="f-date" className={FIELD_LABEL_CLS}>{t("dateField")}</label>
                            <div className="flex gap-1.5 items-center">
                                <button type="button" onClick={() => setFDate(todayKst())}
                                    className={cn(CHIP_CLS, "border-neutral-200 dark:border-surface-dark-border bg-surface-card dark:bg-surface-dark-card text-neutral-600 dark:text-neutral-400 hover:bg-surface-muted-hover dark:hover:bg-surface-dark-hover")}>
                                    {t("today")}
                                </button>
                                <button type="button" onClick={() => setFDate(shiftDay(todayKst(), -1))}
                                    className={cn(CHIP_CLS, "border-neutral-200 dark:border-surface-dark-border bg-surface-card dark:bg-surface-dark-card text-neutral-600 dark:text-neutral-400 hover:bg-surface-muted-hover dark:hover:bg-surface-dark-hover")}>
                                    {t("yesterday")}
                                </button>
                                <input id="f-date" type="date" required value={fDate}
                                    onChange={e => setFDate(e.target.value)}
                                    className={cn(CTL_CLS, "flex-1 tabular-nums")} />
                            </div>
                        </div>

                        {/* 메모 */}
                        <div className="flex flex-col gap-1.5 mb-3">
                            <label htmlFor="f-memo" className={FIELD_LABEL_CLS}>{t("memoOptional")}</label>
                            <input id="f-memo" type="text" maxLength={40} placeholder={t("memoPlaceholder")}
                                value={fMemo} onChange={e => setFMemo(e.target.value)} className={CTL_CLS} />
                        </div>

                        {/* 누가 적었고 누가 고쳤는가 — 함께 쓰는 가계부에서만.
                            0028 이전 내역은 기록이 없어 줄 자체를 띄우지 않는다(빈칸도, 지어낸 이름도 두지 않는다). */}
                        {shared && editingEntry?.created_by && (
                            <div className="mb-3 pt-3 border-t border-neutral-100 dark:border-surface-dark-hover flex flex-col gap-0.5">
                                <p className="text-[11px] font-bold text-neutral-400 dark:text-neutral-500">
                                    {t("createdBy", { name: editingEntry.created_by_name ?? t("unknownPerson"), when: stampKst(editingEntry.created_at) })}
                                </p>
                                {/* 고친 적이 없으면 기록 줄과 같은 말이 된다 — 달라졌을 때만 보탠다. */}
                                {editingEntry.updated_at != null && editingEntry.updated_at !== editingEntry.created_at && (
                                    <p className="text-[11px] font-bold text-neutral-400 dark:text-neutral-500">
                                        {t("updatedBy", { name: editingEntry.updated_by_name ?? t("unknownPerson"), when: stampKst(editingEntry.updated_at) })}
                                    </p>
                                )}
                            </div>
                        )}

                        {(formError ?? error) && (
                            <p role="alert" className="mb-3 text-xs font-bold text-red-600 dark:text-red-400">
                                {formError ?? error}
                            </p>
                        )}

                        {/* 추가와 수정은 다른 일이라 버튼도 다르다 */}
                        {editing && askDelete ? (
                            <div className="flex items-center gap-2">
                                <span className="flex-1 text-xs font-bold text-red-600 dark:text-red-400">
                                    {t("confirmDelete")}
                                </span>
                                <button type="button" onClick={() => setAskDelete(false)}
                                    className="min-h-[50px] px-4 rounded-xl border border-neutral-200 dark:border-surface-dark-border bg-surface-canvas dark:bg-surface-dark-canvas text-sm font-black text-neutral-600 dark:text-neutral-400">
                                    {t("cancel")}
                                </button>
                                <button type="button" onClick={handleDelete} disabled={mutating}
                                    className="min-h-[50px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-black disabled:opacity-50 transition-colors">
                                    {mutating ? t("deleting") : t("delete")}
                                </button>
                            </div>
                        ) : (
                            <div className="flex gap-2">
                                {editing && (
                                    <button type="button" onClick={() => setAskDelete(true)}
                                        className="min-h-[50px] px-4 rounded-xl border border-red-600/60 text-red-600 dark:text-red-400 text-sm font-black hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors">
                                        {t("delete")}
                                    </button>
                                )}
                                <button type="button" onClick={closeSheet}
                                    className="min-h-[50px] px-4 rounded-xl border border-neutral-200 dark:border-surface-dark-border bg-surface-canvas dark:bg-surface-dark-canvas text-sm font-black text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-surface-dark-hover transition-colors">
                                    {editing ? t("cancel") : t("close")}
                                </button>
                                <button type="submit" disabled={mutating || !fAmount}
                                    className={cn(PAGE_PRIMARY_ACTION_CLS, "min-h-[50px] flex-1 text-[15px]")}>
                                    {mutating ? t("saving") : editing ? t("submitEdit") : t("save")}
                                </button>
                            </div>
                        )}

                        {!editing && (
                            <p className="mt-2.5 text-[11px] text-neutral-400 dark:text-neutral-500 text-center">
                                {t("afterSave")}
                            </p>
                        )}
                    </form>
                </div>
            )}
        </div>
    );
}
