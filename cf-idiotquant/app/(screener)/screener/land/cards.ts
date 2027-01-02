import type { BattleCard } from '@/lib/staminaExpedition';
import { pixelsOf, type Drawing, type Picture } from './drawing';
import { hex, type SpritePixel } from './pixels';

export type CardFace = BattleCard | 'back';

const SIZE = { width: 27, height: 34 };
const SYMBOL = { x: 6, y: 9, colors: '#24121c #f6f4ea #a9b9cc #f2b93b #c8382e' };
const SYMBOLS: Record<BattleCard, Drawing> = {
    sword: { ...SYMBOL, rows: '.............aaa ............abba ...........abcba ..........abcba. .........abcba.. ........abcba... .......abcba.... .aa...abcba..... .ada.abcba...... .addabcba....... ..addaba........ ...adda......... ..aeadda........ .aeea.adda...... aeea...aaa...... aaa.............' },
    skull: { ...SYMBOL, rows: '....aaaaaaaa.... ..aabbbbbbbbaa.. .abbbbbbbbbbcca. .abbbbbbbbbbcca. abbbbbbbbbbbbcca abbaaabbbbaaabca abaaeaabbaaeaaca abaaeaabbaaeaaca abbaaabbbbaaabca abbbbbbaabbbbcca .acbbbbaabbbcca. ..aabbbbbbbbaa.. ...ababaababa... ...ababaabaca... ...acacaacaca... ....aaaaaaaa....' },
};
const TINTS = { sword: { pip: '#3f9638', window: '#d8f0c0' }, skull: { pip: '#b8302a', window: '#f8d0c0' } } as const;
const WEAVE = 6;

const block = (left: number, top: number, width: number, height: number, color: string): SpritePixel[] =>
    Array.from({ length: width * height }, (_, index) => ({ x: left + index % width, y: top + Math.floor(index / width), color: hex(color) }));

const PAPER = [
    ...block(1, 0, 25, 34, '#24121c'), ...block(0, 1, 27, 32, '#24121c'), ...block(1, 1, 25, 32, '#fff4dc'),
    ...block(1, 1, 25, 1, '#ffffff'), ...block(1, 1, 1, 32, '#ffffff'), ...block(1, 32, 25, 1, '#c8b490'), ...block(25, 1, 1, 32, '#c8b490'),
];

function backPixels() {
    const cloth = block(3, 3, 21, 28, '#a82420');
    const weave = block(3, 3, 21, 28, '#f2b93b').filter(({ x, y }) => (x + y) % WEAVE === 0 || (x - y + SIZE.height * WEAVE) % WEAVE === 0);
    return [...cloth, ...weave, ...block(9, 13, 9, 9, '#f2b93b'), ...block(11, 15, 5, 5, '#a82420')];
}

function facePixels(face: BattleCard) {
    const { pip, window } = TINTS[face];
    return [...block(2, 7, 23, 20, window), ...block(3, 3, 3, 3, pip), ...block(21, 28, 3, 3, pip), ...pixelsOf(SYMBOLS[face])];
}

export const cardPicture = (face: CardFace): Picture => ({ ...SIZE, pixels: [...PAPER, ...face === 'back' ? backPixels() : facePixels(face)] });
