// 제공처 이름·용도·이용 조건 문구는 사전 legal.dataSources.sources.<id> 에 있다.
export const DATA_SOURCES = {
  kis: { url: 'https://apiportal.koreainvestment.com/' },
  finnhub: { url: 'https://finnhub.io/terms-of-service' },
  dataGoKr: { url: 'https://www.data.go.kr/data/15094808/openapi.do' },
  sec: { url: 'https://www.sec.gov/search-filings' },
  dart: { url: 'https://opendart.fss.or.kr/intro/terms.do' },
} as const;

export type DataSourceId = keyof typeof DATA_SOURCES;
