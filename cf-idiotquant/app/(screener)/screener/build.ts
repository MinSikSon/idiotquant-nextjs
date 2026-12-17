import { w52Position } from '@/lib/utils/stockRisk';
import { roeOf, safeNum, type ScreenerFilters } from './filters';

type Country = 'KR' | 'US';

export type BuildFilters = Pick<ScreenerFilters,
    'maxPbr' | 'maxPer' | 'minNcav' | 'excludeDeficit' | 'minRoe' | 'excludeCashBurn'
    | 'excludeManaged' | 'excludeHalted' | 'excludeDelisting' | 'minMarketCap' | 'excludeLowLiquidity' | 'maxW52Pos' | 'excludeOutliers'
    | 'excludePreferred' | 'excludeHoldings' | 'excludeAdr' | 'excludeChinaSmall' | 'excludeChina'>;

const BUILD_OFF: Required<BuildFilters> = {
    maxPbr: 0, maxPer: 0, minNcav: 0, excludeDeficit: false, minRoe: 0, excludeCashBurn: false,
    excludeManaged: false, excludeHalted: false, excludeDelisting: false, minMarketCap: 0, excludeLowLiquidity: false, maxW52Pos: 0, excludeOutliers: false,
    excludePreferred: false, excludeHoldings: false, excludeAdr: false, excludeChinaSmall: false, excludeChina: false,
};

export type TreeId = 'value' | 'quality' | 'safety' | 'special';
export const BUILD_TREES: readonly { id: TreeId; label: string; desc: string }[] = [
    { id: 'value', label: '가치', desc: '싸게 사기' }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    { id: 'quality', label: '수익', desc: '돈 버는 회사' }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    { id: 'safety', label: '안전', desc: '사고 피하기' }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    { id: 'special', label: '특수', desc: '특이한 종목 거르기' }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
];

export type SkillId = 'pbr' | 'per' | 'ncav' | 'profit' | 'roe' | 'cash' | 'clean' | 'mktcap' | 'liquid' | 'w52' | 'outlier'
    | 'preferred' | 'holding' | 'adr' | 'china';
export type ConditionId = SkillId | 'graham' | 'tax';
type Level = { label: string; patch: Partial<BuildFilters & Pick<ScreenerFilters, 'minTrAmt' | 'minIncomeTax'>>; tag?: string };
export interface Skill<Id extends ConditionId = SkillId> {
    id: Id;
    tree: TreeId;
    tier: 1 | 2 | 3;
    slot: 'left' | 'center' | 'right';
    icon: string;
    name: string;
    desc: string;
    levels: (country: Country) => Level[];
    requires?: { id: Id; level: number };
    rank?: { value: (row: Row) => number | null; better: 'low' | 'high'; reason?: (value: number) => string };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
const positive = (value: number) => value > 0 ? value : null;

const fixed = (levels: Level[]) => () => levels;

export const SKILLS: readonly Skill[] = [
    { id: 'pbr', tree: 'value', tier: 1, slot: 'center', icon: 'PBR', name: '자산 대비 싼 값', desc: '장부가치보다 싸게 거래되는 회사만 남깁니다.', // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: fixed([1.0, 0.7, 0.5].map(v => ({ label: `PBR ${v}배 이하`, patch: { maxPbr: v }, tag: '저PBR' }))), // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        rank: { value: row => positive(safeNum(row.pbr)), better: 'low' } },
    { id: 'per', tree: 'value', tier: 2, slot: 'left', icon: 'PER', name: '이익 대비 싼 값', desc: '버는 돈에 비해 주가가 낮은 회사만 남깁니다.', requires: { id: 'pbr', level: 1 }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: fixed([15, 10, 5].map(v => ({ label: `PER ${v}배 이하`, patch: { maxPer: v }, tag: '저PER' }))), // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        rank: { value: row => positive(safeNum(row.per)), better: 'low' } },
    { id: 'ncav', tree: 'value', tier: 3, slot: 'center', icon: 'NCAV', name: '청산가치 이하', desc: '유동자산에서 부채를 뺀 값보다 시가총액이 작은 회사를 찾습니다.', requires: { id: 'pbr', level: 2 }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: fixed([0.7, 1.0, 1.5].map(v => ({ label: `NCAV 비율 ${v} 이상`, patch: { minNcav: v }, tag: '청산가치' }))), // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        rank: { value: row => safeNum(row.ncav_ratio), better: 'high' } },
    { id: 'profit', tree: 'quality', tier: 1, slot: 'center', icon: '흑자', name: '흑자 기업만', desc: '주당순이익이 0보다 큰 회사만 남깁니다.', // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: fixed([{ label: '적자 기업 제외', patch: { excludeDeficit: true }, tag: '흑자' }]) }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    { id: 'roe', tree: 'quality', tier: 2, slot: 'center', icon: 'ROE', name: '자본 효율', desc: '자기자본으로 이익을 잘 내는 회사만 남깁니다.', requires: { id: 'profit', level: 1 }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: fixed([5, 10, 15].map(v => ({ label: `ROE ${v}% 이상`, patch: { minRoe: v }, tag: '고ROE' }))), // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        rank: { value: roeOf, better: 'high' } },
    { id: 'cash', tree: 'quality', tier: 3, slot: 'center', icon: '현금', name: '현금 안 태우는 회사', desc: '영업으로 현금을 계속 잃는 회사를 뺍니다.', requires: { id: 'roe', level: 2 }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: fixed([{ label: '현금 소진 기업 제외', patch: { excludeCashBurn: true } }]) }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    { id: 'clean', tree: 'safety', tier: 1, slot: 'center', icon: '관리', name: '관리·정지 제외', desc: '관리종목, 거래정지, 상장폐지 예정 종목을 뺍니다.', // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: fixed([{ label: '상폐 예정까지 제외', patch: { excludeManaged: true, excludeHalted: true, excludeDelisting: true } }]) }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    { id: 'mktcap', tree: 'safety', tier: 2, slot: 'left', icon: '시총', name: '덩치', desc: '작은 회사를 걸러 냅니다. 레벨마다 하한이 올라갑니다.', requires: { id: 'clean', level: 1 }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: country => (country === 'US'
            ? [50, 100, 500].map(v => ({ value: v, label: `시가총액 ${v}M달러 이상` })) // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
            : [500, 1_000, 5_000].map(v => ({ value: v, label: `시가총액 ${v.toLocaleString('ko-KR')}억 이상` }))) // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
            .map(({ value, label }, index) => ({ label, patch: { minMarketCap: value }, tag: index === 0 ? undefined : index === 1 ? '중형주' : '대형주' })) }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    { id: 'liquid', tree: 'safety', tier: 2, slot: 'right', icon: '거래', name: '거래 적은 종목 제외', desc: '사고팔기 어려울 만큼 거래가 적은 종목을 뺍니다.', requires: { id: 'clean', level: 1 }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: country => [{ label: country === 'US' ? '거래 10만 달러 미만 제외' : '거래 3억 원 미만 제외', patch: { excludeLowLiquidity: true } }] }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    { id: 'w52', tree: 'safety', tier: 3, slot: 'left', icon: '52주', name: '바닥 근처', desc: '52주 최저가에 가까운 종목만 남깁니다.', requires: { id: 'mktcap', level: 1 }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: fixed([50, 25, 10].map(v => ({ label: `52주 위치 ${v}% 이하`, patch: { maxW52Pos: v }, tag: '바닥권' }))), // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        rank: { value: w52Position, better: 'low', reason: value => `바닥에서 ${Math.round(value)}%` } }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    { id: 'outlier', tree: 'safety', tier: 3, slot: 'right', icon: '극단', name: '극단값 제외', desc: '일회성 이익이나 자료 오류로 보이는 종목을 뺍니다. PER 2배 미만, PBR 0.1배 미만, ROE 50% 초과가 대상입니다.', requires: { id: 'liquid', level: 1 }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: fixed([{ label: '비정상 PER·PBR 제외', patch: { excludeOutliers: true } }]) }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    { id: 'preferred', tree: 'special', tier: 1, slot: 'center', icon: '우선', name: '우선주 제외', desc: '우선주를 빼고 보통주만 남깁니다.', // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: fixed([{ label: '우선주 제외', patch: { excludePreferred: true }, tag: '보통주' }]) }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    { id: 'holding', tree: 'special', tier: 2, slot: 'left', icon: '지주', name: '지주사 제외', desc: '이름에 홀딩스가 들어간 지주회사를 뺍니다.', requires: { id: 'preferred', level: 1 }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: fixed([{ label: '지주사 제외', patch: { excludeHoldings: true } }]) }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    { id: 'adr', tree: 'special', tier: 2, slot: 'right', icon: 'ADR', name: 'ADR 제외', desc: '외국 회사 주식을 예탁증서로 거래하는 미국 상장 종목을 뺍니다. 국내 종목에는 적용하지 않습니다.', requires: { id: 'preferred', level: 1 }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: fixed([{ label: 'ADR 제외', patch: { excludeAdr: true } }]) }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    { id: 'china', tree: 'special', tier: 3, slot: 'right', icon: '中', name: '중국 기업 제외', desc: '본사가 중국·홍콩인 미국 상장 종목을 뺍니다. 1레벨은 시가총액 3억 달러 미만만, 2레벨은 크기와 관계없이 모두 뺍니다. 국내 종목에는 적용하지 않습니다.', requires: { id: 'adr', level: 1 }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        levels: fixed([
            { label: '시총 3억 달러 미만 중국 기업 제외', patch: { excludeChinaSmall: true } }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
            { label: '중국 기업 전부 제외', patch: { excludeChina: true } }, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
        ]) },
];

export const BUILD_POINTS = 10;
/** 리서치 권한 없이 투자 빌드를 체험할 때 쓰는 포인트. 업적 포인트는 더하지 않는다. */
export const TRIAL_POINTS = { guest: 5, member: 7 } as const;
export const MAILING_PICKS_PER_MARKET = 5;
export const BUILD_MAX_POINTS = 15;
export type Build = Record<SkillId, number> & Partial<Record<Exclude<ConditionId, SkillId>, number>>;
export const EMPTY_BUILD: Build = Object.fromEntries(SKILLS.map(skill => [skill.id, 0])) as Build;

const skillOf = (id: SkillId) => SKILLS.find(skill => skill.id === id)!;
export const maxLevel = (skill: Skill<ConditionId>) => skill.levels('KR').length;
export const spentPoints = (build: Build) => SKILLS.reduce((sum, skill) => sum + build[skill.id], 0);
export const isUnlocked = (build: Build, skill: Skill) => !skill.requires || build[skill.requires.id] >= skill.requires.level;
export const treePoints = (build: Build, tree: TreeId) => SKILLS.filter(skill => skill.tree === tree).reduce((sum, skill) => sum + build[skill.id], 0);

export function canRaise(build: Build, id: SkillId, points = BUILD_POINTS) {
    const skill = skillOf(id);
    return isUnlocked(build, skill) && build[id] < maxLevel(skill) && spentPoints(build) < points;
}

export function raise(build: Build, id: SkillId, points = BUILD_POINTS): Build {
    return canRaise(build, id, points) ? { ...build, [id]: build[id] + 1 } : build;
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

export function buildFilters(build: Build, country: Country): Required<BuildFilters> {
    return SKILLS.reduce<Required<BuildFilters>>((filters, skill) =>
        build[skill.id] > 0 ? { ...filters, ...skill.levels(country)[build[skill.id] - 1].patch } : filters, { ...BUILD_OFF });
}

export const buildNameSkills = (build: Build, country: Country) => BUILD_TREES.flatMap(tree => {
    const best = SKILLS.filter(skill => skill.tree === tree.id && build[skill.id] > 0
        && skill.levels(country)[build[skill.id] - 1].tag)
        .sort((a, b) => build[b.id] - build[a.id])[0];
    return best ? [best] : [];
});

export function buildName(build: Build, country: Country) {
    return buildNameSkills(build, country).map(skill => skill.levels(country)[build[skill.id] - 1].tag!).join(' ') || '이름 없는 빌드'; // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
}

/** 스킬 순서대로 레벨 한 자리씩. 메일 조건은 이 숫자만 저장한다. */
export const buildDigits = (build: Build) => SKILLS.map(skill => build[skill.id]).join('');

const LEGACY_DIGITS = 11;

export function readBuildDigits(digits: string) {
    if (!/^\d+$/.test(digits) || (digits.length !== SKILLS.length && digits.length !== LEGACY_DIGITS)) return null;
    const full = digits.padEnd(SKILLS.length, '0');
    const build = Object.fromEntries(SKILLS.map((skill, index) => [skill.id, Number(full[index])])) as Build;
    const valid = SKILLS.every(skill => build[skill.id] <= maxLevel(skill) && (build[skill.id] === 0 || isUnlocked(build, skill)))
        && spentPoints(build) <= BUILD_MAX_POINTS;
    return valid ? build : null;
}

export type AppliedLevels = Partial<Record<ConditionId, number>>;

export const activeBuild = (build: Build, applied: AppliedLevels): Build =>
    Object.fromEntries(SKILLS.map(skill => [skill.id, Math.min(build[skill.id], applied[skill.id] ?? build[skill.id])])) as Build;

export function withAppliedLevel(build: Partial<Record<ConditionId, number>>, applied: AppliedLevels, id: ConditionId, level: number): AppliedLevels {
    const next = { ...applied };
    if (level < (build[id] ?? 0)) next[id] = level;
    else delete next[id];
    return next;
}

export function keptAppliedLevels(previous: Partial<Record<ConditionId, number>>, build: Partial<Record<ConditionId, number>>, applied: AppliedLevels): AppliedLevels {
    return Object.fromEntries(Object.entries(applied).filter(([id, level]) => {
        const now = build[id as ConditionId] ?? 0;
        return now <= (previous[id as ConditionId] ?? 0) && level! < now;
    }));
}

/** 빌드 숫자 뒤에 스킬 순서대로 한 자리씩 적용 레벨을 붙인다. 0은 찍은 레벨 그대로, 1은 끔, 2·3은 1·2레벨로 적용.
 *  낮춰 둔 스킬이 없으면 빌드 숫자만이다. 예: 210101100000000.001000000000000 */
export function buildSetting(build: Build, applied: AppliedLevels) {
    const flags = SKILLS.map(skill => {
        const level = applied[skill.id];
        return level === undefined || level >= build[skill.id] ? '0' : String(level + 1);
    }).join('');
    return /[^0]/.test(flags) ? `${buildDigits(build)}.${flags}` : buildDigits(build);
}

export function readBuildSetting(value: string) {
    const [digits, flags, ...rest] = value.split('.');
    const build = rest.length === 0 ? readBuildDigits(digits) : null;
    if (!build) return null;
    if (flags === undefined) return { build, applied: {} as AppliedLevels };
    if (!/^[0-3]+$/.test(flags) || flags.length !== SKILLS.length || !/[^0]/.test(flags)) return null;
    const applied: AppliedLevels = {};
    for (const [index, skill] of SKILLS.entries()) {
        if (flags[index] === '0') continue;
        const level = Number(flags[index]) - 1;
        if (level >= build[skill.id]) return null;
        applied[skill.id] = level;
    }
    return { build, applied };
}

export function buildCode(country: Country, build: Build) {
    return `${country === 'US' ? 'u' : 'k'}${buildDigits(build)}`;
}

export function readBuildCode(code: string | null) {
    const build = code && /^[ku]/.test(code) ? readBuildDigits(code.slice(1)) : null;
    return build ? { country: code![0] === 'u' ? 'US' as const : 'KR' as const, build } : null;
}

export function funnelSteps(build: Build) {
    return BUILD_TREES.reduce<{ label: string; tree?: TreeId; build: Build }[]>((steps, tree, index) => {
        if (treePoints(build, tree.id) === 0) return steps;
        const upTo = new Set(BUILD_TREES.slice(0, index + 1).map(entry => entry.id));
        const partial = Object.fromEntries(SKILLS.map(skill => [skill.id, upTo.has(skill.tree) ? build[skill.id] : 0])) as Build;
        return [...steps, { label: `+ ${tree.label}`, tree: tree.id, build: partial }];
    }, [{ label: '전체', build: EMPTY_BUILD }]); // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
}

export const withLevel = (build: Build, id: SkillId, level: number): Build => ({ ...build, [id]: level });

export function buildVariants(build: Build) {
    const variants = [build, ...funnelSteps(build).map(step => step.build),
        ...SKILLS.flatMap(skill => Array.from({ length: maxLevel(skill) }, (_, index) => withLevel(build, skill.id, index + 1)))];
    return [...new Map(variants.map(variant => [buildDigits(variant), variant])).values()];
}

/** 순위 이유를 적는 말. 기본은 한국어이고, 다른 언어 메일은 번역한 말을 넘긴다. */
export type ReasonWords = {
    icon: (skill: Skill) => string;
    rank: (place: number, percent: number | null) => string;
    value: (skill: Skill, value: number) => string;
};

const KOREAN_REASONS: ReasonWords = {
    icon: skill => skill.icon,
    rank: (place, percent) => percent === null ? `${place}위` : `상위 ${percent}%`, // i18n-ignore 한국어 원본 — 화면·메일은 buildWords 로 investmentBuild 사전을 읽는다
    value: (skill, value) => skill.rank!.reason!(value),
};

const topPercent = (index: number, total: number) => total < 10 ? null : Math.max(1, Math.ceil((index + 1) / total * 100));

/** 빌드가 줄 세우는 스킬마다 순위를 0~1로 매기고, 찍은 레벨을 가중치로 더해 높은 순서로 세운다.
 *  score 는 0~100, reasons 는 스킬마다 후보 안 순위다. 줄 세울 스킬이 없으면 null.
 *  점수가 같으면 들어온 순서를 지킨다. */
export function scoreByBuild<T extends Row>(rows: T[], build: Build, words: ReasonWords = KOREAN_REASONS) {
    const ranked = SKILLS.filter(skill => skill.rank && build[skill.id] > 0);
    if (ranked.length === 0) return null;
    const weight = ranked.reduce((sum, skill) => sum + build[skill.id], 0);
    const scored = new Map(rows.map(row => [row, { row, score: 0, reasons: [] as { label: string; text: string }[] }]));
    for (const skill of ranked) {
        const { value, better, reason } = skill.rank!;
        const valued = rows.flatMap(row => { const v = value(row); return v === null || !Number.isFinite(v) ? [] : [{ row, v }]; })
            .sort((a, b) => better === 'low' ? a.v - b.v : b.v - a.v);
        valued.forEach(({ row, v }, index) => {
            const entry = scored.get(row)!;
            entry.score += build[skill.id] * (valued.length > 1 ? 1 - index / (valued.length - 1) : 1) / weight;
            entry.reasons.push({ label: words.icon(skill), text: reason ? words.value(skill, v) : words.rank(index + 1, topPercent(index, valued.length)) });
        });
    }
    return [...scored.values()].sort((a, b) => b.score - a.score)
        .map(entry => ({ ...entry, score: Math.round(entry.score * 100) }));
}

const SLOT_ORDER = { left: 0, center: 1, right: 2 } as const;

export const buildTreeView = (build: Build) => BUILD_TREES.map(tree => ({
    id: tree.id, label: tree.label, desc: tree.desc, points: treePoints(build, tree.id),
    tiers: ([1, 2, 3] as const).map(tier => SKILLS.filter(skill => skill.tree === tree.id && skill.tier === tier)
        .sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot])
        .map(skill => ({ id: skill.id, icon: skill.icon, level: build[skill.id], max: maxLevel(skill), locked: !isUnlocked(build, skill) }))),
}));

export const buildConditions = (build: Build, country: Country) =>
    SKILLS.filter(skill => build[skill.id] > 0).map(skill => skill.levels(country)[build[skill.id] - 1].label);
