export const helpTopics = {
  analyze: { path: '/analyze', label: 'analyze' },
  screener: { path: '/screener', label: 'screener' },
  compare: { path: '/compare', label: 'compare' },
  calculator: { path: '/calculator', label: 'calculator' },
  quant: { path: '/quant', label: 'quant' },
} as const;

export type HelpTopic = keyof typeof helpTopics;
