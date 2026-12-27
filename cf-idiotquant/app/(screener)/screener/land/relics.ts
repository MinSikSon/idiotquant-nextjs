import type { CollectionStrategy } from '../discovery';
import { iconPicture } from './drawing';
import { RELIC_DRAWINGS } from './relicDrawings';

export const relicPicture = (id: CollectionStrategy) => iconPicture(RELIC_DRAWINGS[id]);
