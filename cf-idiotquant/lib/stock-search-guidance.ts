import ko from '../messages/ko.json' with { type: 'json' };

export type StockSearchPurpose = 'analyze' | 'compare' | 'screener' | 'balance' | 'ticker-map';

const purposes: StockSearchPurpose[] = ['analyze', 'compare', 'screener', 'balance', 'ticker-map'];
const text = (key: string) => (ko.search as unknown as Record<string, string>)[key];

export const STOCK_SEARCH_GUIDANCE = Object.fromEntries(purposes.map(purpose => [purpose, {
  title: text(`${purpose}Title`),
  description: text(`${purpose}Description`),
  placeholder: text(`${purpose}Placeholder`),
  steps: [text(`${purpose}Step1`), text(`${purpose}Step2`)],
  note: text(`${purpose}Note`),
}])) as Record<StockSearchPurpose, { title: string; description: string; placeholder: string; steps: string[]; note: string }>;
