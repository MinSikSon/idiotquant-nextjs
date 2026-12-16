// 제공처 이름·용도·이용 조건 문구는 사전 legal.dataSources.sources.<id> 에 있다.
// listed: 이용 조건이 가공해 서비스에 쓰는 것을 허용해 출처 페이지에 싣는 곳.
export const DATA_SOURCES = {
  kis: { url: 'https://apiportal.koreainvestment.com/' },
  finnhub: { url: 'https://finnhub.io/terms-of-service' },
  dataGoKr: { url: 'https://www.data.go.kr/data/15094808/openapi.do' },
  sec: { url: 'https://www.sec.gov/search-filings', listed: true },
  dart: { url: 'https://opendart.fss.or.kr/intro/terms.do', listed: true },
} as const;

export type DataSourceId = keyof typeof DATA_SOURCES;
