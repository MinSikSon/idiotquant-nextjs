import { fetchHistoricalMarketCap } from '@/lib/server/historicalMarketCap';
import { errorText, requestLocale } from '@/lib/server/requestLocale';

export const runtime = 'edge';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const locale = requestLocale(request);
  const ticker = params.get('ticker') ?? '';
  const market = params.get('market');
  const date = params.get('date') ?? '';
  if ((market !== 'KR' && market !== 'US') ||
    !(market === 'KR' ? /^\d{6}$/ : /^[A-Z][A-Z0-9.-]{0,5}$/).test(ticker) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date || date > new Date().toISOString().slice(0, 10)) {
    return Response.json({ marketCapError: errorText(locale)('checkStockAndDate') }, { status: 400 });
  }
  const { getCurrentResearchAccess, researchAccessDenial } = await import("@/lib/server/researchAccess");
  const denied = researchAccessDenial(await getCurrentResearchAccess(), locale);
  if (denied) return denied;

  const result = await fetchHistoricalMarketCap(ticker, market, date, {
    dataGoKr: process.env.DATA_GO_KR_SERVICE_KEY,
  }, fetch, locale);
  return Response.json(result, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
