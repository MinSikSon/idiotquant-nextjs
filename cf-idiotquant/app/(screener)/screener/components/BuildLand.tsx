import { useMemo } from 'react';
import type { DiscoveryRecipe } from '../discovery';
import { LAND_HEIGHT, LAND_WIDTH } from '../land/grid';
import { landMapImage } from '../land/images';
import { previewArea, previewScene } from '../land/preview';

export function BuildLand({ country, recipe, className }: { country: 'KR' | 'US'; recipe: DiscoveryRecipe; className?: string }) {
    const { area, image } = useMemo(() => {
        const scene = previewScene(country, recipe);
        return { area: previewArea(scene.owned), image: landMapImage(scene) };
    }, [country, recipe]);
    return <svg aria-hidden="true" className={className} viewBox={`${area.x} ${area.y} ${area.width} ${area.height}`}>
        <image href={image} width={LAND_WIDTH} height={LAND_HEIGHT} style={{ imageRendering: 'pixelated' }} />
    </svg>;
}
