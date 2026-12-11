import ko from '../messages/ko.json' with { type: 'json' };

export type StockSearchPurpose = 'analyze' | 'compare' | 'screener' | 'balance' | 'ticker-map';

const purposes: StockSearchPurpose[] = ['analyze', 'compare', 'screener', 'balance', 'ticker-map'];
const text = (key: string) => (ko.search as unknown as Record<string, string>)[key];

// 화면은 사전(search.<purpose>Title 등)에서 요청 언어로 읽는다. 이 표는 한국어 원문이다.
export const STOCK_SEARCH_GUIDANCE = Object.fromEntries(purposes.map(purpose => [purpose, {
  title: text(`${purpose}Title`),
  description: text(`${purpose}Description`),
  placeholder: text(`${purpose}Placeholder`),
  steps: [text(`${purpose}Step1`), text(`${purpose}Step2`)],
  note: text(`${purpose}Note`),
}])) as Record<StockSearchPurpose, { title: string; description: string; placeholder: string; steps: string[]; note: string }>;
