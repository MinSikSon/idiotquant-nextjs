'use client';

import { useEffect, useRef } from 'react';
import type { ConditionId } from '../build';
import { buildWords } from '../buildWords';
import { recipeNodes, type DiscoveryRecipe } from '../discovery';
import { CELL_HEIGHT, CELL_WIDTH, LAND_IDS, LAND_HEIGHT, LAND_WIDTH, keystoneLand, landCenter, type LandId } from '../land/grid';
import { seaImage } from '../land/images';
import { previewScene } from '../land/preview';
import { drawLand } from '../land/scene';
import { landArt } from '../land/terrain';
import { starNode, type StarNodeId } from '../starBuild';
import { useDiscoveryText } from './DiscoveryEditor';
import styles from './landSnapshot.module.css';

const MAX_SCALE = 2;
const EDGE = 10;
const LABEL_BELOW = 14;

function frame(lands: readonly LandId[], width: number, height: number, room: number) {
    const points = lands.map(landCenter), xs = points.map(point => point.x), ys = points.map(point => point.y);
    const left = Math.min(...xs) - CELL_WIDTH / 2 - EDGE - room, right = Math.max(...xs) + CELL_WIDTH / 2 + EDGE + room;
    const top = Math.min(...ys) - CELL_HEIGHT - EDGE, bottom = Math.max(...ys) + CELL_HEIGHT / 2 + EDGE + room / 2;
    const scale = Math.min(MAX_SCALE, width / (right - left), height / (bottom - top));
    return { scale, x: (left + right) / 2 - width / scale / 2, y: (top + bottom) / 2 - height / scale / 2 };
}

export function LandSnapshot({ country, recipe, width, height, labels = false, failed, className }: {
    country: 'KR' | 'US';
    recipe: DiscoveryRecipe;
    width: number;
    height: number;
    labels?: boolean;
    failed?: ReadonlySet<ConditionId>;
    className?: string;
}) {
    const words = buildWords(useDiscoveryText(), country);
    const nodes = [...recipeNodes(recipe)] as StarNodeId[];
    const missed = nodes.filter(id => failed?.has(starNode(id).condition));
    const lands: LandId[] = ['root', ...nodes, ...recipe.keystone ? [keystoneLand(recipe.keystone)] : []];
    const view = frame(lands, width, height, labels ? 22 : 0);
    const ends = new Map<ConditionId, StarNodeId>();
    for (const id of nodes) {
        const { condition, level } = starNode(id), end = ends.get(condition);
        if (!end || starNode(end).level < level) ends.set(condition, id);
    }
    const canvas = useRef<HTMLCanvasElement>(null);
    const key = lands.join(), missedKey = missed.join();
    useEffect(() => {
        const context = canvas.current!.getContext('2d')!;
        const all = key.split(',') as LandId[], away = new Set(missedKey ? missedKey.split(',') as LandId[] : []);
        const sheet = document.createElement('canvas');
        sheet.width = LAND_WIDTH; sheet.height = LAND_HEIGHT;
        const paint = sheet.getContext('2d')!, image = paint.createImageData(LAND_WIDTH, LAND_HEIGHT);
        const scene = previewScene(country, recipe);
        drawLand(image, landArt(), {
            ...scene, owned: new Set(all.filter(id => !away.has(id))), reachable: away, hero: null,
            hidden: labels ? scene.hidden : new Set(LAND_IDS.filter(id => !all.includes(id))),
        });
        paint.putImageData(image, 0, 0);
        const { width: wide, height: tall } = canvas.current!, ratio = wide / width;
        const sea = new Image();
        sea.onload = () => {
            context.imageSmoothingEnabled = view.scale * ratio < 1;
            context.imageSmoothingQuality = 'high';
            context.setTransform(view.scale * ratio, 0, 0, view.scale * ratio, -view.x * view.scale * ratio, -view.y * view.scale * ratio);
            context.fillStyle = context.createPattern(sea, 'repeat')!;
            context.fillRect(view.x, view.y, wide, tall);
            context.drawImage(sheet, 0, 0);
        };
        sea.src = seaImage();
        return () => { sea.onload = null; };
    }, [country, recipe, key, missedKey, labels, width, view.scale, view.x, view.y]);
    return <div className={[styles.snapshot, className].filter(Boolean).join(' ')} aria-hidden="true">
        <canvas ref={canvas} width={width * 2} height={height * 2} />
        {labels && <svg viewBox={`0 0 ${width} ${height}`}>{[...ends].map(([condition, id]) => {
            const point = landCenter(id);
            return <text key={id} x={(point.x - view.x) * view.scale} y={(point.y + LABEL_BELOW - view.y) * view.scale + 6} data-failed={failed?.has(condition) || undefined}>{failed?.has(condition) ? '✗ ' : ''}{words.icon(condition)}</text>;
        })}</svg>}
    </div>;
}
