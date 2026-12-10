/** 퀀트 레터의 종목 링크가 주소에 실어 오는 값. 잠금 화면은 이 값으로 그 종목의 결론 카드를 그린다. */
export type LetterPick = { ticker: string; name: string; price: number; fair: number; date: string | null; us: boolean };

type Params = Record<string, string | string[] | undefined>;

const one = (value: string | string[] | undefined) => typeof value === "string" ? value : undefined;
const positive = (value: string | undefined) => {
    const number = value ? Number(value) : NaN;
    return Number.isFinite(number) && number > 0 ? number : null;
};

export function readLetterPick(params: Params): LetterPick | null {
    const ticker = one(params.ticker), name = one(params.name)?.trim();
    const price = positive(one(params.price)), fair = positive(one(params.fair));
    if (!ticker || !/^[A-Z0-9.]{1,12}$/i.test(ticker) || !name || name.length > 40 || !price || !fair) return null;
    const date = one(params.date);
    return { ticker, name, price, fair, date: date && /^\d{8}$/.test(date) ? date : null, us: !/^\d{6}$/.test(ticker) };
}
