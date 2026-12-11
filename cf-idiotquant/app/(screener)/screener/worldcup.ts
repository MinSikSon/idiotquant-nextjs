import type { ScreenerFilters } from './filters';

/** screener.worldcup 이름공간의 번역 함수. 화면은 useTranslations 결과를, 테스트는 한국어 번역기를 넘긴다. */
export type WorldcupTranslate = (key: string) => string;

export type WorldcupAnswer = 'a' | 'b' | 'unknown' | 'neither';
export type WorldcupFilters = Pick<ScreenerFilters, 'excludeDeficit' | 'maxPer' | 'maxPbr'>;

// 시장 한 글자 + 세 답변. 서버 저장 없이도 같은 선택을 다시 열 수 있다.
export function worldcupCode(country: 'KR' | 'US', answers: readonly WorldcupAnswer[]) {
    if (answers.length !== 3 || answers.some(answer => !['a', 'b', 'unknown', 'neither'].includes(answer))) return null;
    return `${country === 'US' ? 'u' : 'k'}${answers.map(answer => answer === 'unknown' ? 'u' : answer === 'neither' ? 'n' : answer).join('')}`;
}

export function readWorldcupCode(code: string | null) {
    // 거래 규모 질문이 있던 때의 네 자리 링크도 넷째 답을 버리고 연다.
    if (!code || !/^[ku][abun]{3,4}$/.test(code)) return null;
    return {
        country: code[0] === 'u' ? 'US' as const : 'KR' as const,
        answers: [...code.slice(1, 4)].map(value => value === 'u' ? 'unknown' : value === 'n' ? 'neither' : value) as WorldcupAnswer[],
    };
}

export function expandWorldcupParams(query: string) {
    const params = new URLSearchParams(query);
    const selection = readWorldcupCode(params.get('w'));
    if (!selection) return params;
    const proposal = worldcupFilters(selection.answers, selection.country);
    if (!params.has('country')) params.set('country', selection.country);
    for (const [key, value] of [['maxper', proposal.maxPer], ['maxpbr', proposal.maxPbr]] as const) {
        if (!params.has(key)) params.set(key, String(value));
    }
    const exclude = new Set(params.get('exclude')?.split(',').filter(Boolean));
    if (proposal.excludeDeficit) exclude.add('deficit');
    params.set('exclude', [...exclude].join(','));
    return params;
}

export function worldcupFilters(answers: readonly (WorldcupAnswer | undefined)[], country: 'KR' | 'US'): WorldcupFilters {
    return {
        excludeDeficit: answers[0] === 'a',
        maxPer: answers[1] === 'a' ? 20 : 0,
        maxPbr: answers[2] === 'a' ? 1.5 : 0,
    };
}

export function worldcupRounds(country: 'KR' | 'US', t: WorldcupTranslate) {
    // 문구는 사전 screener.worldcup.<라운드>.* 에 있다. 순서가 답변 자리(answers[0..2])다.
    return (['profit', 'per', 'pbr'] as const).map(id => ({
        label: t(`${id}.label`), question: t(`${id}.question`),
        context: t(id === 'profit' ? `profit.context${country}` : `${id}.context`),
        a: { title: t(`${id}.aTitle`), value: t(`${id}.aValue`) },
        b: { title: t(`${id}.bTitle`), value: t(`${id}.bValue`) },
    }));
}
