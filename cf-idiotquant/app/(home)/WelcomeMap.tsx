'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslations } from 'next-intl';
import { recipeNodes, starBlocked } from '@/app/(screener)/screener/discovery';
import { CELL_WIDTH, LAND_HEIGHT, LAND_IDS, LAND_WIDTH, keystoneLand, landCenter, type LandId } from '@/app/(screener)/screener/land/grid';
import { tileTextShift } from '@/app/(screener)/screener/land/realm';
import { createWorld, type Eye } from '@/app/(screener)/screener/land/world';
import { STAR_NODES } from '@/app/(screener)/screener/starBuild';
import { useTheme } from '@/lib/themePreference';
import { FIRST_LANDS, mapCode, type FirstLand, type OwnMap } from './firstLands';
import styles from './landWelcome.module.css';

type Size = { width: number; height: number };

const WIDE = 900;
const SHORT = 520;
const FLIGHT_MS = 1500;
const ISLAND = { width: 162, height: 235, right: 11, up: 4 };
const WHOLE_MAP = { width: 570, height: 530 };
const TILE_HEIGHT = 40;

export const hiddenLands = ({ country, recipe }: OwnMap): LandId[] => {
    const blocked = starBlocked({ ...recipe, keystone: undefined }, country);
    return STAR_NODES.filter(node => blocked.has(node.condition)).map(node => node.id);
};
export const ownedLands = ({ recipe }: OwnMap): LandId[] => [...recipeNodes(recipe), ...recipe.keystone ? [keystoneLand(recipe.keystone)] : []];

function aim({ width, height }: Size, isOpen: boolean): Eye {
    const isWide = width >= WIDE, castle = landCenter('root');
    const center = isOpen ? { x: LAND_WIDTH / 2, y: LAND_HEIGHT / 2 } : { x: castle.x + (isWide ? 0 : ISLAND.right), y: castle.y - ISLAND.up };
    const scale = isOpen
        ? isWide ? Math.min(width * .56 / WHOLE_MAP.width, height * .9 / WHOLE_MAP.height) : Math.min(width / WHOLE_MAP.width, height * .5 / WHOLE_MAP.height)
        : isWide ? Math.min(4.2, height / 190) : Math.min(2.8, width / ISLAND.width, height / ISLAND.height);
    const at = isWide ? { x: isOpen ? .68 : .66, y: .5 } : { x: .5, y: isOpen ? .54 : height < SHORT ? .62 : .57 };
    return { x: center.x - (at.x - .5) * width / scale, y: center.y - (at.y - .5) * height / scale, scale, width, height };
}

export function WelcomeMap({ map, isOpen, isReady, onTake }: { map: OwnMap; isOpen: boolean; isReady: boolean; onTake: (land: FirstLand) => void }) {
    const t = useTranslations('landWelcome');
    const theme = useTheme();
    const [size, setSize] = useState<Size | null>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const world = useRef<{ map: ReturnType<typeof createWorld>; owned: LandId[] | null } | null>(null);
    const eye = useRef<Eye | null>(null), wasOpen = useRef(isOpen);
    const owned = ownedLands(map), choices = isOpen ? [] : FIRST_LANDS.filter(id => !owned.includes(id));
    const sceneKey = `${mapCode(map)}|${isOpen}`;

    const bindStage = useCallback((stage: HTMLDivElement | null) => {
        if (!stage) return;
        const observer = new ResizeObserver(() => setSize({ width: stage.clientWidth, height: stage.clientHeight }));
        observer.observe(stage);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const created = createWorld(canvas.current!);
        world.current = { map: created, owned: null };
        return () => { created.dispose(); world.current = null; };
    }, []);
    useEffect(() => world.current?.map.dress(theme), [theme]);
    const showScene = () => {
        const { map: drawn, owned: before } = world.current!;
        const shown = new Set<LandId>(['root', ...owned, ...choices]);
        const fresh = before ? owned.filter(id => !before.includes(id)) : [];
        world.current!.owned = owned;
        drawn.show({
            owned: new Set(owned), reachable: new Set(choices), hidden: new Set(isOpen ? hiddenLands(map) : LAND_IDS.filter(id => !shown.has(id))),
            locked: new Set(), path: new Set(), selected: null, pins: [], hero: owned.at(-1) ?? 'root',
        }, fresh);
    };
    const show = useRef(showScene);
    useLayoutEffect(() => { show.current = showScene; });
    useEffect(() => show.current(), [sceneKey]);

    useEffect(() => {
        if (!size) return;
        const from = eye.current, to = aim(size, isOpen);
        const isFlight = !!from && wasOpen.current !== isOpen && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        wasOpen.current = isOpen;
        const look = (next: Eye) => { eye.current = next; world.current?.map.look(next); };
        if (!isFlight) { look(to); return; }
        let started = 0;
        const step = (now: number) => {
            started ||= now;
            const share = Math.min(1, (now - started) / FLIGHT_MS), eased = share < .5 ? 4 * share ** 3 : 1 - (2 - 2 * share) ** 3 / 2;
            const between = (key: 'x' | 'y' | 'scale') => from[key] + (to[key] - from[key]) * eased;
            look({ ...to, x: between('x'), y: between('y'), scale: between('scale') });
            if (share < 1) frame = requestAnimationFrame(step);
        };
        let frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [size, isOpen]);

    const tileStyle = (id: FirstLand): CSSProperties => {
        const { x, y, scale, width, height } = aim(size!, false), center = landCenter(id);
        return {
            left: width / 2 + (center.x - x) * scale, top: height / 2 + (center.y + tileTextShift(id, new Set(owned)) - y) * scale,
            width: (CELL_WIDTH - 2) * scale, height: TILE_HEIGHT * scale, fontSize: Math.min(20, 5.4 * scale),
        };
    };
    return <div ref={bindStage} className={styles.world}>
        <canvas ref={canvas} aria-hidden="true" />
        {size && isReady && choices.map(id => <button key={id} type="button" className={styles.tile} style={tileStyle(id)} onClick={() => onTake(id)}>
            <span>{t(`lands.${landKey(id)}.tile`)}</span>
        </button>)}
    </div>;
}

export const landKey = (id: FirstLand) => id.slice(0, id.indexOf('.')) as 'pbr' | 'per' | 'profit' | 'clean';
