'use client';

import { Suspense, useCallback, useRef, useState, useSyncExternalStore, type ChangeEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowUpRight, FileUp, Loader2 } from 'lucide-react';
import { PageHeader, PAGE_ACTION_CLS, PAGE_WIDTH } from '@/components/pageHeader';
import { liveScreenTarget } from '@/lib/share/screen';
import SharedResultView from '@/components/share/result-views';
import { ShareServiceBanner, ShareServiceMenu } from '@/components/share/service-navigation';
import { shareServiceTarget } from '@/lib/share/navigation';
import { useClientQuery } from '@/lib/utils/clientQuery';
import { loadSnapshot } from '@/lib/share/client';
import { decodeSnapshot, MAX_SNAPSHOT_BYTES, parseSnapshot, type ResultSnapshot } from '@/lib/share/snapshot';

export default function SharedResultPage() {
  return <Suspense fallback={<p className="p-6 text-sm">공유 결과를 여는 중…</p>}><SharedResult /></Suspense>;
}

function subscribeToHash(listener: () => void) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}
const getHash = () => window.location.hash;
const getServerHash = () => null;

function SharedResult() {
  const searchParams = useSearchParams();
  const hash = useSyncExternalStore(subscribeToHash, getHash, getServerHash);
  const id = searchParams.get('id');
  const live = searchParams.get('view') === 'live';
  const encoded = id || hash == null ? null : new URLSearchParams(hash.slice(1)).get('r');
  return <SharedResultContent key={JSON.stringify([id, live, encoded])} id={id} encoded={encoded} waitingForHash={hash == null} live={live} />;
}

type FileResult = { snapshot?: ResultSnapshot; error?: string };

function SharedResultContent({ id, encoded, waitingForHash, live }: {
  id: string | null; encoded: string | null; waitingForHash: boolean; live: boolean;
}) {
  const [file, setFile] = useState<FileResult | null>();
  const request = useRef(0);
  const openLink = useCallback(async (signal: AbortSignal) => {
    const snapshot = id ? await loadSnapshot(id, signal) : await decodeSnapshot(encoded!);
    if (id && live && !signal.aborted && request.current === 0) {
      const target = liveScreenTarget(snapshot);
      if (target) {
        window.location.replace(target);
        return null;
      }
    }
    return snapshot;
  }, [id, encoded, live]);
  const hasLink = Boolean(id || encoded);
  const { result: link } = useClientQuery(file === undefined && hasLink ? openLink : null);
  const snapshot = file === undefined ? link?.data : file?.snapshot;
  const loading = file === undefined ? (hasLink ? !link || link.data === null : waitingForHash) : !file;
  const error = file === undefined
    ? (link?.error instanceof Error ? link.error.message : link?.error ? '공유 결과를 열지 못했습니다.' : '')
    : file?.error;

  async function openFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;
    const current = ++request.current;
    setFile(null);
    if (selected.size > MAX_SNAPSHOT_BYTES) {
      setFile({ error: '파일이 2MB를 넘습니다. 2MB 이하의 결과 파일을 선택하세요.' });
      return;
    }
    try {
      const snapshot = parseSnapshot(await selected.text());
      if (request.current === current) setFile({ snapshot });
    } catch {
      if (request.current === current) setFile({ error: '결과 파일을 읽지 못했습니다. IdiotQuant에서 저장한 JSON 파일을 선택하세요.' });
    }
  }

  const source = snapshot ? shareServiceTarget(snapshot) : null;
  const pageTitle = snapshot ? ({ screener: '종목 발굴', compare: '종목 비교', analyze: snapshot.title.replace(/ 분석 결과$/, ''), calculator: '복리 수익률 계산기' }[snapshot.kind]) : '공유 결과';

  return <div className="landing-style-page min-h-screen bg-surface-canvas text-neutral-900 dark:bg-surface-dark-canvas dark:text-neutral-100">
    <PageHeader title={pageTitle}
      meta={snapshot ? <><span className="rounded border border-neutral-200 px-1.5 py-0.5 text-neutral-600 dark:border-neutral-700 dark:text-neutral-300">공유된 결과</span><span>{new Date(snapshot.createdAt).toLocaleString('ko-KR')}</span>{snapshot.summary.map((item, index) => <span key={index}>· {item.label} {item.value}</span>)}</> : undefined}
      share={snapshot && !id ? { getSnapshot: () => snapshot } : undefined}
      actions={snapshot ? <Link href={source!.href} prefetch={false} className={PAGE_ACTION_CLS}>{source!.label}<ArrowUpRight size={15} aria-hidden="true" /></Link> : undefined} />
    <main className={`${PAGE_WIDTH.data} py-6 sm:py-8`}>
      {loading && <p role="status" className="flex items-center gap-2 text-sm text-neutral-500"><Loader2 size={16} className="animate-spin" /> 공유 결과를 여는 중…</p>}
      {error && <p role="alert" className="mb-4 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      {!loading && snapshot && <>
        <ShareServiceBanner snapshot={snapshot} />
        <SharedResultView key={`${snapshot.kind}:${snapshot.createdAt}`} snapshot={snapshot} />
        <div className="mt-6 space-y-2 text-xs leading-6 text-neutral-500 dark:text-neutral-400">{snapshot.notes.map((note, index) => <p key={index}>{note}</p>)}</div>

      </>}
      {!loading && !snapshot && !error && <p className="mb-4 text-sm text-neutral-500">받은 공유 링크를 열거나 아래에서 결과 파일을 선택하세요.</p>}
      <div className="my-5 border-t border-neutral-200 pt-3 dark:border-neutral-700">
        <label className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-2 text-sm font-medium">
          <span className="inline-flex items-center gap-2"><FileUp size={16} aria-hidden="true" />결과 파일 열기</span>
          <input type="file" accept="application/json,.json" onChange={event => void openFile(event)} className="min-w-0 max-w-full text-sm" />
        </label>
      </div>
      <ShareServiceMenu />
    </main>
  </div>;
}
