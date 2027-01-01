'use client';

import { useEffect, useRef } from 'react';
import { bakeContinent } from '../land/continent';
import type { LandId } from '../land/grid';
import { loadMapArt } from '../land/mapArt';

const EDGE = 26;

export function LandTile({ land, className }: { land: LandId; className?: string }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        let isGone = false;
        loadMapArt().then(art => {
            if (isGone || !canvas.current) return;
            const { canvas: picture } = bakeContinent(art, [land]), paper = canvas.current;
            paper.width = picture.width - EDGE * 2;
            paper.height = picture.height - EDGE * 2;
            paper.getContext('2d')!.drawImage(picture, -EDGE, -EDGE);
        }, console.error);
        return () => { isGone = true; };
    }, [land]);
    return <canvas ref={canvas} width={0} height={0} aria-hidden="true" className={className} />;
}
