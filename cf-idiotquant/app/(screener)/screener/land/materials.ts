import type { Picture } from './drawing';
import type { Material } from './forge';
import { hex } from './pixels';

const MATERIAL_DRAWINGS: Record<Material, { colors: readonly string[]; rows: readonly string[] }> = {
    iron: { colors: ['#3b3b46', '#6d6d7c', '#9a9aab', '#f7a501'], rows: ['..aaaa..', '.abbcba.', 'abcbbdba', 'abbdbbca', 'acbbbbba', 'abbcbdba', '.abbbba.', '..aaaa..'] },
    hide: { colors: ['#5c2a14', '#a0582a', '#c8783c'], rows: ['aa....aa', 'abaaaaba', '.abcbba.', '.abbcba.', '.abcbba.', '.abbbba.', 'abaaaaba', 'aa....aa'] },
    coin: { colors: ['#7a4a08', '#e0a830', '#fff0a0'], rows: ['..aaaa..', '.abbbba.', 'abcaabba', 'aba..aba', 'aba..aba', 'abbaabba', '.abbbba.', '..aaaa..'] },
    feather: { colors: ['#3a2a1a', '#8a6a4a', '#e8dcc8'], rows: ['......aa', '.....aca', '....acba', '...acba.', '..acba..', '.acba...', '.aba....', 'a.......'] },
    gold: { colors: ['#6a4a10', '#f0c040', '#fff4a0', '#a06a20'], rows: ['...aa...', '..adda..', '...aa...', '..abba..', '.abcbba.', 'abbbbcba', 'abcbbbba', '.aaaaaa.'] },
    fur: { colors: ['#6b6b7a', '#d8d8e0', '#ffffff'], rows: ['..a..a..', '.abaaba.', 'abcbbcba', 'abbcbbba', 'abcbbcba', '.abbbba.', '..abba..', '...aa...'] },
    reed: { colors: ['#5c3a1c', '#a8743c', '#9ccf6a', '#6aa03a'], rows: ['aaaaaaaa', 'abbbbbba', '.acdcda.', '.adcdca.', '.acdcda.', '.adcdca.', 'abbbbbba', 'aaaaaaaa'] },
    shell: { colors: ['#1f4a2a', '#3a8a4a', '#8ac86a', '#c8a050'], rows: ['..aaaa..', '.abccba.', 'abcbbcba', 'acbccbca', 'abcbbcba', 'dabccbad', 'd.aaaa.d', '........'] },
    log: { colors: ['#4a2a10', '#8a5a2a', '#c8945a', '#e8c08a'], rows: ['..aaaa..', '.abbbba.', 'abccccba', 'abcddcba', 'abcddcba', 'abccccba', '.abbbba.', '..aaaa..'] },
};

export function materialPicture(material: Material): Picture {
    const { colors, rows } = MATERIAL_DRAWINGS[material];
    return { width: 8, height: 8, pixels: rows.flatMap((row, y) => [...row].flatMap((key, x) => key === '.' ? [] : [{ x, y, color: hex(colors[key.charCodeAt(0) - 97]) }])) };
}
