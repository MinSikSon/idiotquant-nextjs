export const DATA_SOURCES = {
  kis: { url: 'https://apiportal.koreainvestment.com/' },
  finnhub: { url: 'https://finnhub.io/terms-of-service' },
  dataGoKr: { url: 'https://www.data.go.kr/data/15094808/openapi.do' },
  sec: { url: 'https://www.sec.gov/search-filings', listed: true },
  dart: { url: 'https://opendart.fss.or.kr/intro/terms.do', listed: true },
} as const;

export type DataSourceId = keyof typeof DATA_SOURCES;
