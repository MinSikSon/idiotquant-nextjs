import { iconPicture, type Drawing } from './drawing';

const DOOR: Drawing = { x: 0, y: 0, colors: '#24121c #8a4a20 #b8703a #fff4c8 #ffd870 #1c4a24 #58b848', rows: 'aaaaaaaaaaaa.... acccccccccca.... acbbbbbbbbba.... acaaaaaaaaba.... acaeeeeeeaba.... acaddddddaff.... acaddddddafff... acaddffffffgff.. acaddfgggggggff. acaddfgggggggff. acaddffffffgff.. acaddddddafff... acaddddddaff.... acaeeeeeeaba.... acaeeeeeeaba.... aaaaaaaaaaaa....' };
const MAP: Drawing = { x: 0, y: 0, colors: '#24121c #fff0cc #f0d09a #8a4a20 #c8302c #4a9a40 #4a90d8', rows: '................ aaaaa......aaaaa abbbbaaaaaabbbba abffbccccccebeba affffccccccbebba abffbccccccebeba abbbbccccccbbbba abbbbccccdcbbbba abbbbccccccbbbba abbbbcccdccgbbba abbbdcdccccgggba abdbbccccccbggba abbbbccccccbbbba aaaaaccccccaaaaa .....aaaaaa..... ................' };

export const doorPicture = () => iconPicture(DOOR);
export const mapPicture = () => iconPicture(MAP);
