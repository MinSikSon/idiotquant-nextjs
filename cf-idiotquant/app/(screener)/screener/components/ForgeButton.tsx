'use client';

import { useCallback, useEffect, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import type { BuildTranslate } from '../buildWords';
import { recipeNodes, starCost, type DiscoveryRecipe } from '../discovery';
import { craftable, enhanceable, enhanceCost, failRefund, gearLands, GEARS, LAND_MATERIALS, LOG, losesLevel, MAX_PLUS, pastCooldown, RECIPE, successRate, tripCooldown, type Material, type Plus } from '../land/forge';
import { drawGear } from '../land/gears';
import type { Moment } from '../land/glow';
import { gearDetail } from '../land/heroes';
import { drawSword } from '../land/swords';
import { gearGlowImage, gearImage, materialImage, swordImage, whetstoneImage } from '../land/images';
import type { Pixels } from '../land/seasons';
import { gearRank, GEAR_STEPS, landSkill, SWORD_POWERS, swordRank, TIERS, type HeroSkillId } from '../land/skills';
import { STAR_NODES, type StarNodeId } from '../starBuild';
import screenerStyles from '../screener.module.css';
import { useDiscoveryText } from './DiscoveryEditor';
import { flyFinds, forgeSkillName } from './LandFinds';
import { ItemStage } from './ItemStage';
import { filling } from './TimeBar';
import { soonerHours } from '../land/relicEffects';
import { canWork, durationText, gearShare, openForge, useForge, useForging, useGearWait, waitText, type Forge, type Forging } from './useForge';
import { WoodSheet } from './WoodSheet';
import { useExpeditionFailure } from './StaminaExpedition';
import { useStaminaExpedition } from './useStaminaExpedition';
import { nextSwordUpgrade } from '@/lib/staminaExpedition';
import styles from './forge.module.css';
import land from './land.module.css';

const HOUR = 3_600_000;
const STEPS = Array.from({ length: MAX_PLUS }, (_, index) => index + 1);
const SWORD_LEVELS = SWORD_POWERS.map((_, index) => index + 1);
const STEPS_IN_TIER = Array.from({ length: GEAR_STEPS }, (_, step) => step);
const tierStyle = (plus: number) => ({ '--tier': gearRank(plus).color }) as CSSProperties;
const nextGear = (forge: Forge) => GEARS.find(gear => canWork(forge, gear)) ?? GEARS.find(gear => gear in forge.gear) ?? GEARS.find(gear => forge.lands.some(id => landSkill(id) === gear)) ?? GEARS[0];

export function ForgeButton({ userId, ...sheet }: { userId: string | undefined; country: 'KR' | 'US'; recipe: DiscoveryRecipe; onSelectLand: (land: StarNodeId) => void; onExpedition: () => void }) {
    const t = useDiscoveryText();
    const { forge } = useForge(userId);
    const forging = useForging();
    useEffect(() => () => openForge(null), []);
    const work = forge ? GEARS.filter(gear => canWork(forge, gear)).length : 0;
    return <>
        <button type="button" data-forge className={screenerStyles.forgeToggle} aria-haspopup="dialog" aria-label={work ? t('forge.openWork', { count: work }) : t('forge.title')}
            onClick={() => openForge({ gear: forge && nextGear(forge) })}>
            <span className={screenerStyles.toolIcon}><Anvil /></span>
            <span className={screenerStyles.forgeLabel}>{t('forge.title')}</span>
            {work > 0 && <em aria-hidden="true">{work}</em>}
        </button>
        {forging && <ForgeSheet userId={userId} forging={forging} {...sheet} />}
    </>;
}

const Anvil = () => <svg width="30" height="24" viewBox="0 0 15 12" shapeRendering="crispEdges" aria-hidden="true">
    <path fill="#3a3a46" d="M0 1h15v4h-3v1h-2v2h2v3H3V8h2V6H3V5H1V3H0z" /><path fill="#8b8b9c" d="M1 2h13v1H1zM4 9h7v1H4z" />
</svg>;

function ForgeSheet({ userId, forging, country, recipe, onSelectLand, onExpedition }: { userId: string | undefined; forging: Forging; country: 'KR' | 'US'; recipe: DiscoveryRecipe; onSelectLand: (land: StarNodeId) => void; onExpedition: () => void }) {
    const t = useDiscoveryText();
    const { forge, failed, error, outcome, retry, forget, pick, craft, enhance } = useForge(userId);
    const expedition = useStaminaExpedition(userId, forging.gear === 'sword');
    const swordError = useExpeditionFailure(expedition.error);
    const waitOf = useGearWait(forge);
    const close = () => { forget(); openForge(null); };
    const shell = (body: ReactNode, footer?: ReactNode) => <WoodSheet label={t('forge.title')} closeLabel={t('close')} beside onClose={close} footer={footer}>{body}</WoodSheet>;
    if (!userId) return shell(<div className={styles.empty}><p>{t('forge.signIn')}</p>
        <Link className={`${land.pixelButton} ${land.primary}`} href={`/login?${new URLSearchParams({ callbackUrl: '/screener' })}`}>{t('forge.signInAction')}</Link></div>);
    if (!forge) return shell(<div className={styles.empty}>{failed
        ? <><p>{t('forge.loadFailed')}</p><button type="button" className={land.pixelButton} onClick={retry}>{t('forge.retry')}</button></>
        : <p>{t('forge.loading')}</p>}</div>);

    const selected = forging.gear ?? nextGear(forge);
    const choose = (gear: NonNullable<Forging['gear']>) => { forget(); openForge({ gear }); };
    const sword = expedition.state?.sword ?? forge.sword;
    const swordSlot = t('forge.sword.slot', { stage: sword });
    const slots = <ul className={styles.gears}>
        <li><button type="button" className={styles.gear} style={{ '--tier': swordRank(sword).color } as CSSProperties}
            aria-pressed={selected === 'sword'} aria-label={`${t(`hero.swords.${sword}`)} · ${swordSlot}`} onClick={() => choose('sword')}>
            <img alt="" src={swordImage(sword)} />{swordSlot}
        </button></li>
        {GEARS.map(id => {
            const level = forge.gear[id], own = level !== undefined, label = t(`hero.gear.${id}.name`);
            const progress = own ? `+${level}` : forge.lands.some(each => landSkill(each) === id) || forge.materials[LAND_MATERIALS[id]] ? `${Math.min(RECIPE.main, forge.materials[LAND_MATERIALS[id]])}/${RECIPE.main}` : t('forge.locked');
            return <li key={id}><button type="button" data-gear={id} className={styles.gear} data-off={!own || undefined} data-can={canWork(forge, id) || undefined} style={own ? tierStyle(level) : undefined} aria-pressed={id === selected} aria-label={`${label} ${progress}`}
                onClick={() => choose(id)}><img alt="" src={own ? gearGlowImage(id, level) : gearImage(id, 0)} />{progress}</button></li>;
        })}</ul>;
    if (selected === 'sword') {
        const { bench, footer } = swordForgeContent(t, { ...forge, sword }, expedition, swordError, () => { close(); onExpedition(); });
        return shell(<>{slots}{bench}</>, footer);
    }
    const gear = selected, material = LAND_MATERIALS[gear], plus = forge.gear[gear];
    const target = (plus ?? 0) + 1, made = plus !== undefined, maxed = plus === MAX_PLUS;
    const name = t(`hero.gear.${gear}.name`), landKind = forgeSkillName(t, gear), materialName = (id: Material) => t(`forge.materials.${id}`);
    const sources = gearLands(forge.lands, gear), { relics } = forge;
    const restHours = (plus: number) => tripCooldown(plus as Plus, soonerHours(relics, gear)) / HOUR;
    const onFail = (step: number) => losesLevel(step, relics) ? t('forge.drop') : failRefund(step, relics) ? t('forge.keptSome', { count: enhanceCost(step, relics) - failRefund(step, relics) }) : t('forge.kept');
    const unsaved = !sources.length && [...recipeNodes(recipe)].some(id => landSkill(id) === gear);
    const striking = outcome?.kind === 'striking', shown = outcome?.gear === gear ? outcome.kind : undefined;
    const collect = (gears: HeroSkillId[]) => { flyFinds(gears); pick(gears); };
    const seek = () => {
        const near = STAR_NODES.filter(node => landSkill(node.id) === gear).map(node => ({ id: node.id, cost: starCost(recipe, node.id, country) }))
            .filter((entry): entry is { id: StarNodeId; cost: number } => !!entry.cost).sort((a, b) => a.cost - b.cost)[0];
        close();
        if (near) onSelectLand(near.id);
    };
    const pastAfter = pastCooldown({ ...forge, gear: { ...forge.gear, [gear]: target as Plus } }), pastSaved = pastCooldown(forge) - pastAfter;
    const tierName = (plus: number) => t(`hero.tiers.${gearRank(plus).id}`);
    const primary = `${land.pixelButton} ${land.primary}`;
    const lacking = (id: Material) => {
        const gears = id === LOG ? GEARS.filter(each => gearLands(forge.lands, each).length) : sources.length ? [gear] : [], ready = gears.filter(each => !waitOf(each));
        const lands = ready.reduce((sum, each) => sum + gearLands(forge.lands, each).length, 0);
        if (unsaved) return <button type="button" className={primary} disabled>{t('forge.saveFirst')}</button>;
        if (!gears.length) return <button type="button" className={primary} onClick={seek}>{t('forge.seek', { land: landKind })}</button>;
        if (ready.length) return <button type="button" className={`${primary} ${styles.go}`} onClick={() => collect(ready)}><img alt="" src={materialImage(id)} />
            {lands > 1 ? t('forge.pickMany', { count: lands, material: materialName(id) }) : t('forge.pick', { material: materialName(id) })}</button>;
        const soonest = gears.reduce((soon, each) => waitOf(each) < waitOf(soon) ? each : soon), wait = waitOf(soonest), { className, style } = filling(gearShare(forge, soonest, wait));
        return <button type="button" className={`${primary} ${className}`} style={style} disabled>{t('forge.next', { material: materialName(id), time: waitText(t, wait) })}</button>;
    };
    const button = maxed ? <button type="button" className={primary} disabled>{t('forge.maxed')}</button>
        : made ? shown === 'striking' || enhanceable(forge, gear)
            ? <button type="button" className={`${primary} ${styles.go}`} data-down={shown === 'striking' || undefined} aria-disabled={striking || undefined} onClick={() => enhance(gear)}>
                {t('forge.enhance', { plus: target })}<span><img alt={materialName(material)} src={materialImage(material)} />{enhanceCost(target, relics)}</span></button>
            : lacking(material)
        : craftable(forge, gear) ? <button type="button" className={primary} onClick={() => craft(gear)}>{t('forge.make', { name })}</button>
        : lacking(forge.materials[material] < RECIPE.main ? material : LOG);

    return shell(<>
        {slots}

        <section className={styles.bench} aria-live="polite">
            <div className={styles.show} data-outcome={shown} data-rank={made ? gearRank(plus).rank : undefined} style={made ? tierStyle(plus) : undefined}>
                {made && <span className={land.tier} style={{ background: gearRank(plus).color }}>{t('hero.swordStep', { tier: tierName(plus), step: gearRank(plus).step })}</span>}
                {made ? <GearStage key={shown === 'striking' ? 'striking' : `${gear}${plus}${shown}`} gear={gear} plus={plus} flashes={shown === 'success' || shown === 'made'} /> : <img alt="" src={gearImage(gear, 0)} data-gray />}
                {shown && shown !== 'striking' && <p>{shown === 'success' && gearRank(plus!).step === 1 ? t('hero.promoted', { tier: tierName(plus!) }) : t(`forge.outcome.${shown}`)}</p>}
            </div>
            <div className={styles.info}>
                <h3>{name}{made && ` +${plus}`}</h3>
                {maxed ? <p>{t('forge.maxedInfo', { land: landKind, hours: restHours(MAX_PLUS) })}</p>
                    : made ? <>
                        <Need image={materialImage(material)} name={materialName(material)} have={forge.materials[material]} need={enhanceCost(target, relics)} />
                        <dl>
                            <div><dt>{t('forge.rate')}</dt><dd data-tone={successRate(target, relics) >= 80 ? 'good' : successRate(target, relics) >= 50 ? 'mid' : 'bad'}>{successRate(target, relics)}%</dd></div>
                            <div><dt>{t('forge.onFail')}</dt><dd data-tone={losesLevel(target, relics) ? 'bad' : undefined}>{onFail(target)}</dd></div>
                            <div><dt>{t('forge.every')}</dt><dd>{t('forge.everyChange', { from: restHours(target - 1), to: restHours(target) })}</dd></div>
                            <div><dt>{t('forge.past')}</dt><dd>{durationText(t, pastAfter) || t('forge.noWait')}{pastSaved > 0 && ` (−${durationText(t, pastSaved)})`}</dd></div>
                        </dl>
                    </>
                    : sources.length || craftable(forge, gear) ? <><Need image={materialImage(material)} name={materialName(material)} have={forge.materials[material]} need={RECIPE.main} /><Need image={materialImage(LOG)} name={materialName(LOG)} have={forge.materials[LOG]} need={RECIPE.log} /></>
                    : <p>{t(unsaved ? 'forge.needSave' : 'forge.needLand', { land: landKind, material: materialName(material) })}</p>}
            </div>
        </section>
        {made && <div className={styles.folds}>
        <details><summary>{t('forge.looks')}</summary><div className={styles.looks}>{TIERS.map(({ id, color }, rank) => <ul key={id} aria-label={t(`hero.tiers.${id}`)} data-off={rank > gearRank(plus).rank || undefined} style={{ '--tier': color } as CSSProperties}>
            <li aria-hidden="true">{t(`hero.tiers.${id}`)}</li>
            {STEPS_IN_TIER.map(step => rank * GEAR_STEPS + step as Plus).map(look => <li key={look} aria-current={look === plus || undefined} data-off={look > plus || undefined}><img alt="" src={look > plus ? gearImage(gear, look) : gearGlowImage(gear, look)} />+{look}</li>)}
        </ul>)}</div></details>
        <details className={styles.rates}>
            <summary>{t('forge.rates')}</summary>
            <table>
                <thead><tr>{(['step', 'rate', 'cost', 'fail'] as const).map(key => <th key={key} scope="col">{t(`forge.rateHead.${key}`)}</th>)}</tr></thead>
                <tbody>{STEPS.map(step => <tr key={step} aria-current={step === target || undefined}>
                    <td>+{step}</td><td>{successRate(step, relics)}%</td><td>{t('forge.count', { count: enhanceCost(step, relics) })}</td><td data-tone={losesLevel(step, relics) ? 'bad' : undefined}>{onFail(step)}</td>
                </tr>)}</tbody>
            </table>
        </details>
        </div>}
    </>, <>{error && <p role="status" className={styles.notice}>{error === true ? t('forge.failed') : error}</p>}{button}</>);
}

function swordForgeContent(t: BuildTranslate, forge: Forge, expedition: ReturnType<typeof useStaminaExpedition>, failure: string | undefined, onExpedition: () => void): { bench: ReactNode; footer?: ReactNode } {
    const { state, result, loading, pending, error, reload, upgrade, retryUpgrade } = expedition;
    const primary = `${land.pixelButton} ${land.primary}`;
    if (!state) return { bench: <div className={styles.empty}>
        <p role="status">{t(error ? 'forge.loadFailed' : 'forge.loading')}</p>
        {error && <button type="button" className={land.pixelButton} onClick={reload}>{t('forge.retry')}</button>}
    </div> };
    const { sword, gold, nextSwordCost: cost, nextSwordRate: rate } = state;
    const rank = swordRank(sword), tierName = t(`hero.tiers.${rank.id}`), whetstone = t('forge.whetstone');
    const shown = pending ? 'striking' : result?.kind === 'upgrade' ? 'success' : result?.kind === 'upgrade_failed' ? 'kept' : undefined;
    const pastAfter = pastCooldown({ ...forge, sword: sword + 1 }), pastSaved = pastCooldown(forge) - pastAfter;
    return {
        bench: <>
            <section className={styles.bench} aria-live="polite">
                <div className={styles.show} data-rank={rank.rank} data-outcome={shown} style={{ '--tier': rank.color } as CSSProperties}>
                    <span className={land.tier} style={{ background: rank.color }}>{t('hero.swordStep', { tier: tierName, step: rank.step })}</span>
                    <SwordShow level={sword} flashes={shown === 'success'} />
                    {shown && shown !== 'striking' && <p>{shown === 'success' && rank.step === 1 ? t('hero.promoted', { tier: tierName }) : t(`forge.outcome.${shown}`)}</p>}
                </div>
                <div className={styles.info}>
                    <h3>{t(`hero.swords.${sword}`)} {t('forge.sword.slot', { stage: sword })}</h3>
                    {cost === null || rate === null ? <p>{t('hero.swordDone')}</p> : <>
                        <Need image={whetstoneImage()} name={whetstone} have={gold} need={cost} />
                        <dl>
                            <div><dt>{t('forge.rate')}</dt><dd data-tone={rate >= 80 ? 'good' : rate >= 50 ? 'mid' : 'bad'}>{rate}%</dd></div>
                            <div><dt>{t('forge.onFail')}</dt><dd>{t('forge.kept')}</dd></div>
                            <div><dt>{t('hero.swordPower')}</dt><dd>{SWORD_POWERS[sword - 1]} → {SWORD_POWERS[sword]}</dd></div>
                            <div><dt>{t('forge.past')}</dt><dd>{durationText(t, pastAfter) || t('forge.noWait')}{pastSaved > 0 && ` (−${durationText(t, pastSaved)})`}</dd></div>
                        </dl>
                    </>}
                </div>
            </section>
            <div className={styles.folds}>
                <details><summary>{t('forge.looks')}</summary><div className={styles.looks}>{TIERS.map(({ id, color }, tier) => <ul key={id} aria-label={t(`hero.tiers.${id}`)} data-off={tier > rank.rank || undefined} style={{ '--tier': color } as CSSProperties}>
                    <li aria-hidden="true">{t(`hero.tiers.${id}`)}</li>
                    {SWORD_LEVELS.filter(level => swordRank(level).rank === tier).map(level => <li key={level} aria-current={level === sword || undefined} data-off={level > sword || undefined}><img alt="" src={swordImage(level)} />{t('forge.sword.slot', { stage: level })}</li>)}
                </ul>)}</div></details>
                <details className={styles.rates}>
                    <summary>{t('forge.rates')}</summary>
                    <table>
                        <thead><tr>{(['step', 'rate', 'cost', 'fail'] as const).map(key => <th key={key} scope="col">{t(`forge.rateHead.${key}`)}</th>)}</tr></thead>
                        <tbody>{SWORD_LEVELS.slice(0, -1).map(level => <tr key={level} aria-current={level === sword || undefined}>
                            <td>{t('forge.sword.slot', { stage: level + 1 })}</td><td>{nextSwordUpgrade(level)!.rate}%</td><td>{t('forge.count', { count: nextSwordUpgrade(level)!.cost })}</td><td>{t('forge.kept')}</td>
                        </tr>)}</tbody>
                    </table>
                </details>
            </div>
        </>,
        footer: <>
            {error && <p className={styles.notice} role="alert">{error === 'unavailable' ? t('forge.failed') : failure}</p>}
            {retryUpgrade ? <button type="button" className={primary} disabled={loading} onClick={retryUpgrade}>{t('forge.sword.retry')}</button>
                : cost === null ? <button type="button" className={primary} disabled>{t('forge.maxed')}</button>
                : gold < cost && !pending ? <button type="button" className={`${primary} ${styles.go}`} onClick={onExpedition}><img alt="" src={whetstoneImage()} />{t('forge.sword.earn')}</button>
                : <button type="button" className={`${primary} ${styles.go}`} data-down={pending || undefined} disabled={pending || loading} onClick={() => upgrade(sword)}>
                    {t('forge.sword.enhance', { stage: sword + 1 })}<span><img alt={whetstone} src={whetstoneImage()} />{cost}</span>
                </button>}
        </>,
    };
}

function Need({ image, name, have, need }: { image: string; name: string; have: number; need: number }) {
    return <div className={styles.need} data-ok={have >= need || undefined}>
        <img alt="" src={image} /><span>{name}</span><span>{have} / {need}</span>
        <i aria-hidden="true"><i style={{ width: `${Math.min(1, have / need) * 100}%` }} /></i>
    </div>;
}

function SwordShow({ level, flashes }: { level: number; flashes: boolean }) {
    const paint = useCallback((pixels: Pixels, moment: Moment) => drawSword(pixels, level, moment), [level]);
    return <ItemStage paint={paint} flashes={flashes} className={styles.stage} />;
}

function GearStage({ gear, plus, flashes }: { gear: HeroSkillId; plus: Plus; flashes: boolean }) {
    const paint = useCallback((pixels: Pixels, moment: Moment) => drawGear(pixels, gear, plus, moment), [gear, plus]);
    return <ItemStage paint={paint} flashes={flashes} className={styles.stage} detail={gearDetail(gear)} />;
}
