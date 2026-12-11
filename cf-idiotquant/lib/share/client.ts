import { shareText, sharerLocale } from './text';
import { parseSnapshot, serializeSnapshot, type ResultSnapshot } from './snapshot';

const fail = (key: string) => new Error(shareText(sharerLocale())(key));
const VALID_ID = /^[a-f0-9]{24}$/;

export async function createSnapshotLink(snapshot: ResultSnapshot, origin: string, signal?: AbortSignal): Promise<string> {
  const response = await fetch('/api/proxy/result-shares', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: serializeSnapshot(snapshot), signal,
  });
  if (!response.ok) {
    if (response.status === 413) throw fail('errTooLarge');
    if (response.status === 429) throw fail('errTooMany');
    throw fail('errSaveLink');
  }
  const result = await response.json();
  if (typeof result.id !== 'string' || !VALID_ID.test(result.id)) throw fail('errBadResponse');
  const url = new URL('/share', origin);
  url.searchParams.set('id', result.id);
  return url.href;
}

export async function loadSnapshot(id: string, signal?: AbortSignal): Promise<ResultSnapshot> {
  if (!VALID_ID.test(id)) throw fail('errBadLink');
  const response = await fetch(`/api/proxy/result-shares/${id}`, { signal });
  if (response.status === 404) throw fail('errNotFound');
  if (!response.ok) throw fail('errLoad');
  return parseSnapshot(await response.text());
}

export async function createScreenLink(path: string, origin: string, signal: AbortSignal) {
  const url = new URL(path, origin);
  if (url.origin !== origin) throw fail('errOrigin');
  const kind = (url.pathname === '/screener' || url.pathname === '/screener/legacy') ? 'screener' : url.pathname === '/calculator' ? 'calculator' : null;
  if (!kind || url.href.length <= 120 || url.searchParams.get('filter') === 'liked') return url.href;

  const locale = sharerLocale();
  const snapshot: ResultSnapshot = {
    version: 1, kind, locale, sourcePath: url.pathname + url.search,
    title: shareText(locale)(kind === 'screener' ? 'screenTitleScreener' : 'screenTitleCalculator'),
    createdAt: new Date().toISOString(), summary: [], tables: [], notes: [],
  };
  try {
    const short = new URL(await createSnapshotLink(snapshot, origin, signal));
    short.searchParams.set('view', 'live');
    return short.href;
  } catch (error) {
    if (signal.aborted) throw error;
    return url.href;
  }
}
