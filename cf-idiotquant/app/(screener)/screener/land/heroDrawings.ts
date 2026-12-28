import type { Drawing } from './drawing';
import type { HeroForm } from './skills';

export const FORM_DRAWINGS: Record<HeroForm, { back?: Drawing; body: Drawing; collar?: Drawing; fringe?: Drawing; hair: Drawing; knot?: Drawing }> = {
    rookie: {
        body: { x: 5, y: 17, colors: '#f4bc98 #2a0e0c #ffffff #2468b8 #6e2f38 #d98c78 #5c3a2c #e6d4ac #fffaf0 #fff4dc #b89c78 #8c4c20 #e8a830 #1c2450 #5878bc #3c5a9c #4a1a08 #bc6c1c #94500c', rows: '...aaaaaaaa... ...abbaabba... ...acdaadca... ...acdaadca... ...eaaaaaae... ....efaafe.... ....geffeg.... ..gghiaaihgg.. .gjhhhiihhhkg. .giighhhhgiig. .eaejhhhhheae. .eaejhhhhheae. eaaejhhhhkeaae efaellmmlleafe .eegjhhhhkgee. ...gjhhhhkg... ...giiiiiig... ...nnnnnnnn... ...nopnnpon... ...qrsqqsrq... ..qrssqqssrq.. ..qqqq..qqqq..' },
        hair: { x: 6, y: 11, colors: '#30100a #b84c10 #e07828 #7c2a08', rows: '.....aaa.... ..aaabcbaa.. .adbbccbbda. .adbccbbcbda adbbcbbcbbbd adbcbdbcbbda abbbdbbbdbba abbdbd..dbda abd......dda abd......dda add......dda .aaa....aaa.' },
    },
    warrior: {
        back: { x: 0, y: 13, colors: '#0c1034 #2c48a8 #5078e0 #1a2a70', rows: '..aaa.. .abcbaa abcbbbb abcbbbd abbbbda abbbda. abbbda. abbbda. abbda.. .abda.. .ada... aa.....' },
        body: { x: 5, y: 17, colors: '#f4bc98 #2a0e0c #ffffff #9c5410 #6e2f38 #d98c78 #480c1c #c83028 #fce8c0 #f06848 #8c1a28 #e09c28 #e8a830 #1c2450 #5878bc #3c5a9c #4a1a08 #bc6c1c #94500c', rows: '...aaaaaaaa... ...abbaabba... ...acdaadca... ...acdaadca... ...eaaaaaae... ....efaafe.... ....geffeg.... ..gghiaaihgg.. .gjhhhiihhhkg. .giighhhhgiig. .eaejhhhhheae. .eaejhhhhheae. eaaejhhhhkeaae efaellmmlleafe .eegjhhhhkgee. ...gjhhhhkg... ...giiiiiig... ...nnnnnnnn... ...nopnnpon... ...qrsqqsrq... ..qrssqqssrq.. ..qqqq..qqqq..' },
        hair: { x: 6, y: 11, colors: '#0c1034 #2c48a8 #5078e0 #1a2a70 #8c5010 #fccc30', rows: '....aaaa.... ..aabbbbaa.. .abbccbbbda. .abccbbbbda. aeffffffffea adbdbbbdbbda abbdbd..dbba abd......dba add......dda .ad......da. ..a......a..' },
        knot: { x: 6, y: 9, colors: '#0c1034 #2c48a8 #5078e0 #1a2a70', rows: '.aaa. abcba abbda' },
    },
    mage: {
        body: { x: 6, y: 17, colors: '#f4bc98 #2a0e0c #ffffff #7434b0 #6e2f38 #d98c78 #2a1450 #8450b8 #fce0a0 #b884e0 #5c3490 #2c9c8c #e8a830 #4a1a08', rows: '..aaaaaaaa.. ..abbaabba.. ..acdaadca.. ..acdaadca.. ..eaaaaaae.. ...efaafe... ...geffeg... .gghjaajhgg. gjhhhjjhhhkg gjhghhhhghkg gjhghhhhghkg giighhhhgiig eaaghhhhgaae efaglmmlgafe .egjhhhhkge. ..gjhhhhkg.. ..gjhhhhkg.. .gjhhhhhhkg. .gjhhhhhhkg. .giiiiiiiig. .gggggggggg. ..nnn..nnn..' },
        fringe: { x: 9, y: 17, colors: '#7077a0 #7c84ae', rows: 'abb.ba' },
        hair: { x: 6, y: 11, colors: '#343660 #c4cce4 #ffffff #8890b8 #d98c78 #f4bc98', rows: '....aaaa.... ..aabccbaa.. .abbccbbbba. .abccbdbbbda abbcbdedbbbd abcbdfffdbba abcdf..ffdba abd......dba abd......dba abd......dba abd......dba abda....adba abbda..adbba abbda..adbba abbd....dbba abbd....dbba abda....adba ada......ada .a........a.' },
        knot: { x: 8, y: 9, colors: '#343660 #c4cce4 #ffffff #40b8f0 #fccc30 #e8a830', rows: '..aaaa.. .abccba. deeeeeef' },
    },
    guardian: {
        body: { x: 5, y: 17, colors: '#f4bc98 #2a0e0c #ffffff #148038 #6e2f38 #d98c78 #10341c #4c9840 #fff0d0 #8ccc58 #2c6834 #8c4c20 #e8a830 #1c2450 #5878bc #3c5a9c #4a1a08 #bc6c1c #94500c', rows: '...aaaaaaaa... ...abbaabba... ...acdaadca... ...acdaadca... ...eaaaaaae... ....efaafe.... ....geffeg.... ..gghiaaihgg.. .gjhhhiihhhkg. .giighhhhgiig. .eaejhhhhheae. .eaejhhhhheae. eaaejhhhhkeaae efaellmmlleafe .eegjhhhhkgee. ...gjhhhhkg... ...giiiiiig... ...nnnnnnnn... ...nopnnpon... ...qrsqqsrq... ..qrssqqssrq.. ..qqqq..qqqq..' },
        collar: { x: 7, y: 24, colors: '#10341c #fff0d0', rows: 'abbbbbbbba .abbbbbba.' },
        hair: { x: 6, y: 11, colors: '#200c08 #784020 #a86434 #4c2414 #e8a830', rows: '...aaaaa..... .aabbbbbaa... .abbccbbbba.. abbcccbbbbda. abbcbbbbbbda. abbbbbdbbbda. abbbbdbbdbda. abbbd.d.dbda. abd......dda. abd......dda. abd......dda. abda....adaa. .aaa....aabba .........adda .........abba .........adda .........aeea ..........ad. ...........a.' },
    },
};

export const CAPE_FUR: Drawing = { x: 5, y: 25, colors: '#504470 #ffffff #b8b0d0', rows: '.abbba..abba. abcbbbaabbcba .aaaaaaaaaaa.' };
