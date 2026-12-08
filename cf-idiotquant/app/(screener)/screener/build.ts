import type { ScreenerFilters } from './filters';

type Country = 'KR' | 'US';

/** 투자 빌드가 정하는 필터. 나머지 필터(전략·업종·시장)는 그대로 둔다. */
export type BuildFilters = Pick<ScreenerFilters,
    'maxPbr' | 'maxPer' | 'minNcav' | 'excludeDeficit' | 'minRoe' | 'excludeCashBurn'
    | 'excludeManaged' | 'excludeHalted' | 'excludeDelisting' | 'minMarketCap' | 'excludeLowLiquidity' | 'maxW52Pos'>;

const BUILD_OFF: Required<BuildFilters> = {
    maxPbr: 0, maxPer: 0, minNcav: 0, excludeDeficit: false, minRoe: 0, excludeCashBurn: false,
    excludeManaged: false, excludeHalted: false, excludeDelisting: false, minMarketCap: 0, excludeLowLiquidity: false, maxW52Pos: 0,
};

export type TreeId = 'value' | 'quality' | 'safety';
export const BUILD_TREES: readonly { id: TreeId; label: string; desc: string }[] = [
    { id: 'value', label: '가치', desc: '싸게 사기' },
    { id: 'quality', label: '수익', desc: '돈 버는 회사' },
    { id: 'safety', label: '안전', desc: '사고 피하기' },
];

export type SkillId = 'pbr' | 'per' | 'ncav' | 'profit' | 'roe' | 'cash' | 'clean' | 'mktcap' | 'liquid' | 'w52';
type Level = { label: string; patch: Partial<BuildFilters>; tag?: string };
export interface Skill {
    id: SkillId;
    tree: TreeId;
    tier: 1 | 2 | 3;
    slot: 'left' | 'center' | 'right';
    icon: string;
    name: string;
    desc: string;
    levels: (country: Country) => Level[];
    requires?: { id: SkillId; level: number };
}

const fixed = (levels: Level[]) => () => levels;

// 레벨 값은 상세 필터의 프리셋과 같다. 빌드를 적용한 뒤 상세 필터를 열어도 같은 칩이 켜져 있다.
export const SKILLS: readonly Skill[] = [
    { id: 'pbr', tree: 'value', tier: 1, slot: 'center', icon: 'PBR', name: '자산 대비 싼 값', desc: '장부가치보다 싸게 거래되는 회사만 남깁니다.',
        levels: fixed([1.0, 0.7, 0.5].map(v => ({ label: `PBR ${v}배 이하`, patch: { maxPbr: v }, tag: '저PBR' }))) },
    { id: 'per', tree: 'value', tier: 2, slot: 'left', icon: 'PER', name: '이익 대비 싼 값', desc: '버는 돈에 비해 주가가 낮은 회사만 남깁니다.', requires: { id: 'pbr', level: 1 },
        levels: fixed([15, 10, 5].map(v => ({ label: `PER ${v}배 이하`, patch: { maxPer: v }, tag: '저PER' }))) },
    { id: 'ncav', tree: 'value', tier: 3, slot: 'center', icon: 'NCAV', name: '청산가치 이하', desc: '유동자산에서 부채를 뺀 값보다 시가총액이 작은 회사를 찾습니다.', requires: { id: 'pbr', level: 2 },
        levels: fixed([0.7, 1.0, 1.5].map(v => ({ label: `NCAV 비율 ${v} 이상`, patch: { minNcav: v }, tag: '청산가치' }))) },
    { id: 'profit', tree: 'quality', tier: 1, slot: 'center', icon: '흑자', name: '흑자 기업만', desc: '주당순이익이 0보다 큰 회사만 남깁니다.',
        levels: fixed([{ label: '적자 기업 제외', patch: { excludeDeficit: true }, tag: '흑자' }]) },
    { id: 'roe', tree: 'quality', tier: 2, slot: 'center', icon: 'ROE', name: '자본 효율', desc: '자기자본으로 이익을 잘 내는 회사만 남깁니다.', requires: { id: 'profit', level: 1 },
        levels: fixed([5, 10, 15].map(v => ({ label: `ROE ${v}% 이상`, patch: { minRoe: v }, tag: '고ROE' }))) },
    { id: 'cash', tree: 'quality', tier: 3, slot: 'center', icon: '현금', name: '현금 안 태우는 회사', desc: '영업으로 현금을 계속 잃는 회사를 뺍니다.', requires: { id: 'roe', level: 2 },
        levels: fixed([{ label: '현금 소진 기업 제외', patch: { excludeCashBurn: true } }]) },
    { id: 'clean', tree: 'safety', tier: 1, slot: 'center', icon: '관리', name: '관리·정지 제외', desc: '관리종목, 거래정지, 상장폐지 예정 종목을 뺍니다.',
        levels: fixed([{ label: '상폐 예정까지 제외', patch: { excludeManaged: true, excludeHalted: true, excludeDelisting: true } }]) },
    { id: 'mktcap', tree: 'safety', tier: 2, slot: 'left', icon: '시총', name: '덩치', desc: '작은 회사를 걸러 냅니다. 레벨마다 하한이 올라갑니다.', requires: { id: 'clean', level: 1 },
        levels: country => (country === 'US'
            ? [50, 100, 500].map(v => ({ value: v, label: `시가총액 ${v}M달러 이상` }))
            : [500, 1_000, 5_000].map(v => ({ value: v, label: `시가총액 ${v.toLocaleString('ko-KR')}억 이상` })))
            .map(({ value, label }, index) => ({ label, patch: { minMarketCap: value }, tag: index === 0 ? undefined : index === 1 ? '중형주' : '대형주' })) },
    { id: 'liquid', tree: 'safety', tier: 2, slot: 'right', icon: '거래', name: '거래 적은 종목 제외', desc: '사고팔기 어려울 만큼 거래가 적은 종목을 뺍니다.', requires: { id: 'clean', level: 1 },
        levels: country => [{ label: country === 'US' ? '거래 10만 달러 미만 제외' : '거래 3억 원 미만 제외', patch: { excludeLowLiquidity: true } }] },
    { id: 'w52', tree: 'safety', tier: 3, slot: 'center', icon: '52주', name: '바닥 근처', desc: '52주 최저가에 가까운 종목만 남깁니다.', requires: { id: 'mktcap', level: 1 },
        levels: fixed([50, 25, 10].map(v => ({ label: `52주 위치 ${v}% 이하`, patch: { maxW52Pos: v }, tag: '바닥권' }))) },
];

export const BUILD_POINTS = 10;
export type Build = Record<SkillId, number>;
export const EMPTY_BUILD: Build = Object.fromEntries(SKILLS.map(skill => [skill.id, 0])) as Build;

const skillOf = (id: SkillId) => SKILLS.find(skill => skill.id === id)!;
export const maxLevel = (skill: Skill) => skill.levels('KR').length;
export const spentPoints = (build: Build) => SKILLS.reduce((sum, skill) => sum + build[skill.id], 0);
export const isUnlocked = (build: Build, skill: Skill) => !skill.requires || build[skill.requires.id] >= skill.requires.level;
export const treePoints = (build: Build, tree: TreeId) => SKILLS.filter(skill => skill.tree === tree).reduce((sum, skill) => sum + build[skill.id], 0);

export function canRaise(build: Build, id: SkillId) {
    const skill = skillOf(id);
    return isUnlocked(build, skill) && build[id] < maxLevel(skill) && spentPoints(build) < BUILD_POINTS;
}

export function raise(build: Build, id: SkillId): Build {
    return canRaise(build, id) ? { ...build, [id]: build[id] + 1 } : build;
}

/** 한 레벨 내린다. 그 때문에 잠기는 아래 스킬은 0으로 돌려 포인트를 돌려준다. */
export function lower(build: Build, id: SkillId): Build {
    if (build[id] === 0) return build;
    let next: Build = { ...build, [id]: build[id] - 1 };
    for (let changed = true; changed;) {
        changed = false;
        for (const skill of SKILLS) {
            if (next[skill.id] > 0 && !isUnlocked(next, skill)) { next = { ...next, [skill.id]: 0 }; changed = true; }
        }
    }
    return next;
}

/** 찍은 레벨을 필터값으로 바꾼다. 찍지 않은 스킬의 필터는 끈다. */
export function buildFilters(build: Build, country: Country): Required<BuildFilters> {
    return SKILLS.reduce<Required<BuildFilters>>((filters, skill) =>
        build[skill.id] > 0 ? { ...filters, ...skill.levels(country)[build[skill.id] - 1].patch } : filters, { ...BUILD_OFF });
}

/** 트리마다 가장 높이 찍은 스킬의 이름표를 하나씩 이어 붙인다. */
export function buildName(build: Build, country: Country) {
    const parts = BUILD_TREES.flatMap(tree => {
        const best = SKILLS.filter(skill => skill.tree === tree.id && build[skill.id] > 0
            && skill.levels(country)[build[skill.id] - 1].tag)
            .sort((a, b) => build[b.id] - build[a.id])[0];
        return best ? [best.levels(country)[build[best.id] - 1].tag!] : [];
    });
    return parts.join(' ') || '이름 없는 빌드';
}

// 시장 한 글자 + 스킬 순서대로 레벨 한 자리씩. 서버 저장 없이 같은 빌드를 다시 연다.
export function buildCode(country: Country, build: Build) {
    return `${country === 'US' ? 'u' : 'k'}${SKILLS.map(skill => build[skill.id]).join('')}`;
}

export function readBuildCode(code: string | null) {
    if (!code || !new RegExp(`^[ku]\\d{${SKILLS.length}}$`).test(code)) return null;
    const build = Object.fromEntries(SKILLS.map((skill, index) => [skill.id, Number(code[index + 1])])) as Build;
    const valid = SKILLS.every(skill => build[skill.id] <= maxLevel(skill) && (build[skill.id] === 0 || isUnlocked(build, skill)))
        && spentPoints(build) <= BUILD_POINTS;
    return valid ? { country: code[0] === 'u' ? 'US' as const : 'KR' as const, build } : null;
}
