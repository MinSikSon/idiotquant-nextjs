import type { Drawing } from './drawing';
import type { HeroForm, HeroSkillId } from './skills';

type Steps = readonly [Drawing, Drawing, Drawing];

export const FORM_DRAWINGS: Record<HeroForm, { back?: Drawing; body: Drawing; collar?: Drawing; hair: Drawing; knot?: Drawing }> = {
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
        body: { x: 6, y: 17, colors: '#f4bc98 #2a0e0c #ffffff #7434b0 #6e2f38 #d98c78 #2a1450 #8450b8 #fce0a0 #b884e0 #5c3490 #2c9c8c #e8a830 #4a1a08', rows: '..aaaaaaaa.. ..abbaabba.. ..acdaadca.. ..acdaadca.. ..eaaaaaae.. ...efaafe... ...geffeg... .gghiaaihgg. gjhhhiihhhkg gjhghhhhghkg gjhghhhhghkg giighhhhgiig eaaghhhhgaae efaglmmlgafe .egjhhhhkge. ..gjhhhhkg.. ..gjhhhhkg.. .gjhhhhhhkg. .gjhhhhhhkg. .giiiiiiiig. .gggggggggg. ..nnn..nnn..' },
        hair: { x: 6, y: 11, colors: '#343660 #c4cce4 #ffffff #8890b8 #d98c78 #f4bc98', rows: '....aaaa.... ..aabccbaa.. .abbccbbbba. .abccbdbbbda abbcbdedbbbd abcbdfffdbba abcdf..ffdba abd......dba abd......dba abd......dba abd......dba abda....adba abbda..adbba abbda..adbba abbd....dbba abbd....dbba abda....adba ada......ada .a........a.' },
        knot: { x: 8, y: 9, colors: '#343660 #c4cce4 #ffffff #40b8f0 #fccc30 #e8a830', rows: '..aaaa.. .abccba. deeeeeef' },
    },
    guardian: {
        body: { x: 5, y: 17, colors: '#f4bc98 #2a0e0c #ffffff #148038 #6e2f38 #d98c78 #10341c #4c9840 #fff0d0 #8ccc58 #2c6834 #8c4c20 #e8a830 #1c2450 #5878bc #3c5a9c #4a1a08 #bc6c1c #94500c', rows: '...aaaaaaaa... ...abbaabba... ...acdaadca... ...acdaadca... ...eaaaaaae... ....efaafe.... ....geffeg.... ..gghiaaihgg.. .gjhhhiihhhkg. .giighhhhgiig. .eaejhhhhheae. .eaejhhhhheae. eaaejhhhhkeaae efaellmmlleafe .eegjhhhhkgee. ...gjhhhhkg... ...giiiiiig... ...nnnnnnnn... ...nopnnpon... ...qrsqqsrq... ..qrssqqssrq.. ..qqqq..qqqq..' },
        collar: { x: 7, y: 24, colors: '#10341c #fff0d0', rows: 'abbbbbbbba .abbbbbba.' },
        hair: { x: 6, y: 11, colors: '#200c08 #784020 #a86434 #4c2414 #e8a830', rows: '...aaaaa..... .aabbbbbaa... .abbccbbbba.. abbcccbbbbda. abbcbbbbbbda. abbbbbdbbbda. abbbbdbbdbda. abbbd.d.dbda. abd......dda. abd......dda. abd......dda. abda....adaa. .aaa....aabba .........adda .........abba .........adda .........aeea ..........ad. ...........a.' },
    },
};

export const WORN_GEAR: Record<HeroSkillId, Steps> = {
    pbr: [
        { x: 5, y: 9, colors: '#40141c #fcc078 #dc8844 #ac5428 #74301c #e03828 #ff8464 #a01c30 #540c28', rows: '.....aaaa..... ...aabbccaa... ..abbbcccdda.. .abbbccccddda. .abbcccccddde. abbccccccdddea affgggffffffha aiiiiiiiiiiiia aca........aea aca........aea acda......adea .aa........aa.' },
        { x: 5, y: 9, colors: '#302844 #ffffff #d8d8ec #a09cbc #665e84', rows: '.....aaaa..... ...aabbccaa... ..abbbcccdda.. .abbbccccddda. .abbcccccddde. abbccccccdddea abccccccddddea aeeeeeeeeeeeea aca........aea aca........aea acda......adea .aa........aa.' },
        { x: 5, y: 9, colors: '#581c14 #fff8a4 #fccc30 #e48c18 #a45010', rows: '.....aaaa..... ...aabbccaa... ..abbbcccdda.. .abbbccccddda. .abbcccccddde. abbccccccdddea abccccccddddea aeeeeeeeeeeeea aca........aea aca........aea acda......adea .aa........aa.' },
    ],
    per: [
        { x: 8, y: 25, colors: '#40141c #fcc078 #74301c #dc8844 #ac5428 #fccc30', rows: 'abbccdec abbbddec abbbbdec abbbddec eeffeeee' },
        { x: 8, y: 25, colors: '#302844 #ffffff #d8d8ec #a09cbc #665e84 #1c5440 #a0e458 #48a848', rows: 'abbcccde abbcccde aeeeeeee abbcccde fgghhhhf abccecde accdecde' },
        { x: 8, y: 25, colors: '#581c14 #fff8a4 #fccc30 #e48c18 #a45010 #1c5440 #a0e458 #48a848', rows: 'abbcccde abbcccde aeeeeeee abbcccde fgghhhhf abccecde accdecde' },
    ],
    roe: [
        { x: 6, y: 9, colors: '#340c50 #e898ff #a040c8 #40141c #6c208c #fcc078 #dc8844 #ac5428 #74301c', rows: '.....aa..... ....abca.... .dd.acea.dd. dffgddddgghd dffgggggghhd diiiiiiiiiid' },
        { x: 6, y: 10, colors: '#302844 #ffffff #d8d8ec #a09cbc #e898ff #a040c8 #665e84', rows: '.....aa..... .a..abca..a. abaabccdaada abbcccccddda abbccefcddda agggggggggga' },
        { x: 6, y: 9, colors: '#581c14 #340c50 #fff8a4 #fccc30 #e898ff #a040c8 #6c208c #e48c18 #ff8464 #e03828 #a45010 #504470 #ffffff #b8b0d0', rows: '.....aa..... ..bbacdabb.. .befbddbfgb. acafaddafaha accdacdahhha accddijdhhha akkkkkkkkkka lmnmmmnmmnml' },
    ],
    ncav: [
        { x: 9, y: 24, colors: '#dc8844 #581c14 #fccc30 #40141c #fcc078', rows: 'a....a .a..a. ..bc.. .deed. .daad. ..dd..' },
        { x: 9, y: 24, colors: '#d8d8ec #a09cbc #142c70 #d0f8ff #40b8f0 #2878d0', rows: 'a....b .a..b. .cdec. .cefc. ..cc..' },
        { x: 9, y: 24, colors: '#fff8a4 #fccc30 #142c70 #d0f8ff #40b8f0 #e48c18 #2878d0', rows: 'a....b .abbb. bcdecf bcegcf .fbbf.' },
    ],
    mktcap: [
        { x: 4, y: 25, colors: '#504470 #ffffff #40141c #b8b0d0 #fcc078 #dc8844 #ac5428', rows: '.abbba..abbba. cdbbda..adbbdc ceefg....efggc .cccc....cccc.' },
        { x: 4, y: 25, colors: '#504470 #ffffff #302844 #b8b0d0 #d8d8ec #a09cbc #665e84', rows: '.abbba..abbba. cdbbda..adbbdc cbbef....beffc cgggg....ggggc .ceff....efgc. ..ccc....ccc..' },
        { x: 4, y: 25, colors: '#581c14 #504470 #ffffff #fff8a4 #b8b0d0 #fccc30 #e48c18 #a45010', rows: 'a.bccb..bccb.a daecceb.becead adddfg...dfgga ahhhh....hhhha addfg....dfgga ahhhh....hhhha .affg....fgha. ..aaa....aaa..' },
    ],
    liquid: [
        { x: 4, y: 24, colors: '#4c2820 #a87c50 #d8b078 #fce0a8', rows: '..abccbccbccba.. ..abccbccbccba.. .adbccbccbccbca. .adbccbccbccbca. .adbccbccbccbca. .adbccbccbccbca. .adbccbccbccbca. adcbccbccbccbcca aaaaaaaaaaaaaaaa' },
        { x: 3, y: 24, colors: '#540c28 #a01c30 #e03828 #ff8464', rows: '...abccbccbccba... ...abccbccbccba... ..adbccbccbccbca.. ..adbccbccbccbca.. ..adbccbccbccbca.. ..adbccbccbccbca.. .adcbccbccbccbcca. .adcbccbccbccbcca. .adcbccbccbccbcca. .adcbccbccbccbcca. abccbccbccbccbccba aaaaaaaaaaaaaaaaaa' },
        { x: 2, y: 24, colors: '#540c28 #a01c30 #e03828 #ff8464 #fccc30 #e48c18', rows: '....abccbccbccba.... ....abccbccbccba.... ...adbccbccbccbca... ...adbccbccbccbca... ...adbccbccbccbca... ...adbccbccbccbca... ..adcbccbccbccbcca.. ..adcbccbccbccbcca.. ..adcbccbccbccbcca.. .abccbccbccbccbccba. .abccbccbccbccbccba. .abccbccbccbccbccba. .abccbccbccbccbccba. aeeeeeeeeefffffffffa aaaaaaaaaaaaaaaaaaaa' },
    ],
    w52: [
        { x: 1, y: 25, colors: '#40141c #fcc078 #dc8844 #ac5428', rows: '..aaa............aaa.. .abbcca........accbba. abbbccca......acccbbba .accbbcc......ccbbcca. ..aaccda......adccaa.. ....aaa........aaa....' },
        { x: 1, y: 23, colors: '#302844 #ffffff #d8d8ec #a09cbc', rows: 'aaa................aaa abbcaa..........aacbba .abbccca......acccbba. abbdbbcc......ccbbdbba .aaccccc......cccccaa. .abbccdd......ddccbba. ..aaaaaa......aaaaaa..' },
        { x: 0, y: 20, colors: '#581c14 #fff8a4 #fccc30 #e48c18', rows: 'a......................aa bbaaa..............aaabba abbbccaa........aaccbbba. abbccccc........cccccbbaa bbbdbbccc......cccbbdbbba aabbccccc......cccccbbaa. abbccdccd......dccdccbba. .aaaccdda......addccaaa.. ..abbccda......adccbba... ...aaaaa........aaaaa....' },
    ],
    clean: [
        { x: 1, y: 28, colors: '#40141c #fcc078 #dc8844 #ac5428 #ffffff #88c8ff #3c80e8 #141c60 #74301c', rows: '.aaaa. abcdca acefca acghda addida .aaaa.' },
        { x: 1, y: 28, colors: '#302844 #ffffff #141c60 #a09cbc #88c8ff #3c80e8', rows: 'aaaaaaaa abccccda acebbfca acbbbbca acfbbfca .acffca. ..acca.. ...aa...' },
        { x: 1, y: 28, colors: '#581c14 #540c28 #fff8a4 #ff8464 #a01c30 #e48c18 #141c60 #3c80e8 #fccc30 #e03828', rows: 'aa.bb.aa acadeafa agggggga aghiihga agidjiga aghiihga .aiggia. ..agga.. ...aa...' },
    ],
};

export const HELMET_PLUMES: readonly Drawing[] = [
    { x: 10, y: 6, colors: '#540c28 #ff8464 #e03828 #a01c30', rows: '.aaa. abbca abcda .acd.' },
    { x: 7, y: 6, colors: '#540c28 #ff8464 #e03828 #a01c30 #581c14', rows: '...aaaa... .aabbbcaa. abbbaabcca abca..acda .aa..abcda ....eabda. .....aaa..' },
];

export const CAPE_FUR: Drawing = { x: 5, y: 25, colors: '#504470 #ffffff #b8b0d0', rows: '.abbba..abba. abcbbbaabbcba .aaaaaaaaaaa.' };

export const GEAR_ICONS: Record<HeroSkillId, Steps> = {
    pbr: [
        { x: 1, y: 1, colors: '#40141c #fcc078 #dc8844 #ac5428 #74301c #e03828 #ff8464 #a01c30 #540c28', rows: '.....aaaa..... ...aabbccaa... ..abbbcdccca.. .abbbccddccca. .abbcccdddcca. abbccccddddcca abccccdeddddca abcccddeedddca affggffhhffhha aiiiiiiiiiiiia acca......adda acca......adda acdda....aeeda .aaa......aaa.' },
        { x: 1, y: 1, colors: '#540c28 #ff8464 #e03828 #a01c30 #302844 #ffffff #d8d8ec #a09cbc #665e84', rows: '....aaaaaa.... ...abbcdcca... ...abccddca... ..eeacdddaee.. .effeeeeeegge. efffggghhhggge effgggghhhhgge efgggghihhhhge egheeeeeeeeihe eghe......eihe egge......ehhe eggheeeeeeihhe .ehhggghhhiie. ..eeeeeeeeee..' },
        { x: 1, y: 0, colors: '#540c28 #ff8464 #e03828 #581c14 #a01c30 #fff8a4 #fccc30 #e48c18 #a45010', rows: '...aaaa....... .aabbbcaa..... abbbaabcca.... abca.dabcea... .aaddaabcea... ..dffabceadd.. .dfffgaeagghd. dfffgggaggghhd dffggggggghhid dfgggcbbcghhid dghddddddddhid dghd......dhid dggd......dhhd dgghd....dhhid .dgggddddhhid. ..dddddddddd..' },
    ],
    per: [
        { x: 1, y: 1, colors: '#40141c #1c5440 #fcc078 #dc8844 #ac5428 #a0e458 #74301c #48a848 #581c14 #fccc30 #e48c18', rows: '...aa....aa... .bbcda..aedbb. bffccdggeddhhb bfhccddeeddhhb bhhaccccddahhb .bbaccdeddabb. ..accdccedda.. ..accddeedda.. ..aeeeeeeeea.. ..icccjkccci.. ..accddeedda.. .accdddeeedda. .acdddegeeeda. .aaaaaaaaaaaa.' },
        { x: 1, y: 1, colors: '#302844 #ffffff #d8d8ec #a09cbc #665e84 #1c5440 #a0e458 #48a848', rows: '..aaa....aaa.. .abbba..accca. abbbccaaddccca abbcabbccadcca acdabbcdccaeda .aaabbcdccaaa. ..abbccddcca.. ..accccdddda.. ..aeeeeeeeea.. ..abbccddcca.. ..fgghhhhhhf.. ..ffffffffff.. .abbcebcedcca. .abccecdeddca. .aaaaaaaaaaaa.' },
        { x: 0, y: 0, colors: '#581c14 #fff8a4 #fccc30 #e48c18 #1c5440 #a45010 #a0e458 #48a848', rows: 'aa............aa aba..aa..aa..aca abcaabcaadcaadca abbbcabcdcadccca abbccabbccaddcca accdabbeeccafdda .aaaabeghecaaaa. ...abcehhedca... ...acceeeedda... ...affffffffa... ...abbccddcca... ...egghhhhhhe... ...eeeeeeeeee... ..abbcfbcfdcca.. ..abccfcdfddca.. ..aaaaaaaaaaaa..' },
    ],
    roe: [
        { x: 0, y: 4, colors: '#340c50 #e898ff #a040c8 #6c208c #40141c #fcc078 #dc8844 #ac5428 #74301c', rows: '......aaaa...... .....abcdca..... .....accdda..... .ee..eaaaae..ee. efgeeffghggeehge efffgggghhhhggge efggggghihhhhhge eiiiiiiiiiiiiiie .eeeeeeeeeeeeee.' },
        { x: 0, y: 2, colors: '#302844 #ffffff #d8d8ec #a09cbc #340c50 #e898ff #a040c8 #6c208c #665e84', rows: '.......aa....... ......abca...... ......abca...... .aa..abcdca..aa. abbcabbcdccadcca abbbcbbcdccdccca abbccceeeedddcca abcccefghgedddca abccdegghheiddca aiiiiieeeeiiiiia acccccccddddddda .aaaaaaaaaaaaaa.' },
        { x: 0, y: 0, colors: '#581c14 #fff8a4 #fccc30 #340c50 #e48c18 #e898ff #a040c8 #6c208c #ff8464 #e03828 #a01c30 #a45010 #504470 #ffffff #b8b0d0', rows: '.......aa....... ......abca...... ...dd.acea.dd... ..dffdaceadggd.. .dffggaceahhggd. .dfgggaceahhhgd. adggghaceahhhhda abaghabbccahhaca abbcabbceccaecca abbbccijkjeeccca abccccjjkkeeeeca alllllllllllllla mnnonnnoonnnonnm mnnnnnonnonnnnnm monnonnnnnnonnom .mmmmmmmmmmmmmm.' },
    ],
    ncav: [
        { x: 1, y: 0, colors: '#40141c #fcc078 #dc8844 #ac5428 #74301c #581c14 #fccc30 #e48c18', rows: '...aaaaaaaa... .aabbccddccaa. abbaaaaaaaacca aca........ada aca........ada abca......adca .abca....adca. ..abcaaaadca.. ...aaeeeeaa... ....fgghhf.... ...abbcdcca... ..abbccddcca.. ..abchghhdca.. ..abchghhdca.. ..accccdddda.. ...aaaaaaaa...' },
        { x: 1, y: 0, colors: '#302844 #ffffff #d8d8ec #a09cbc #142c70 #d0f8ff #40b8f0 #2878d0', rows: '...aaaaaaaa... .aabbccddccaa. abbaaaaaaaacca aca........ada aca........ada abca......adca .abca....adca. ..abcaaaadca.. ...abbcdcca... ...eeeeeeee... ..efffghggge.. ..efggghhhge.. ..efgghhhhge.. ...egghhhhe... ....eghhhe.... .....eeee.....' },
        { x: 1, y: 0, colors: '#581c14 #fff8a4 #fccc30 #e48c18 #142c70 #d0f8ff #40b8f0 #2878d0', rows: '...aaaaaaaa... .aabcbcdcdcaa. abcaaaaaaaadca aba........aca aca........ada abba......acca .acca....adda. ..abbaaaacca.. ...abbcdcca... ..abbccddcca.. .abceeeeeedca. .abeffghggeca. .abefgghhgeca. .acceghhhedda. ..accceeddda.. ...aaaaaaaa...' },
    ],
    mktcap: [
        { x: 0, y: 3, colors: '#40141c #504470 #fcc078 #ffffff #dc8844 #ac5428 #b8b0d0 #74301c', rows: '......aaaaaa.... ..bb.acccccca... .bddbcccccceea.. bddddbccceeeefa. bdgdddbceeeefffa bdddgddbeeeffffa .bddddgbeeffffha .bdgdddbefffhhha ..bddgbecfchchha ..abbbefffhhhhha ...aaaaaaaaaaaa.' },
        { x: 0, y: 3, colors: '#302844 #504470 #ffffff #d8d8ec #a09cbc #b8b0d0 #665e84', rows: '......aaaaaa.... ..bb.acccccda... .bccbccccdddda.. bccccbccddddeea. bcfcccbddddeeeea bcccfccbddeeeega .bccccfbdeeeggga .bcfcccbeeegggga ..bccfbaaaaaaaaa ...bbbacccddeeea .......aaddeeega .........aaaaaa.' },
        { x: 0, y: 1, colors: '#581c14 #fff8a4 #fccc30 #504470 #e48c18 #ffffff #540c28 #b8b0d0 #ff8464 #e03828 #a01c30 #a45010', rows: '..........a..... .........aba.... ......aaaaca.... ..dd.abbbbcea... .dffdbbbbcccca.. dffffdbbcggceea. dfhfffdcgijgeeea dfffhffdgjkgeela .dffffhdcggellla .dfhfffdeeelllla ..dffhdaaaaaaaaa ...dddaaaaaaaaaa .......aacceeela .........aaaaaa.' },
    ],
    liquid: [
        { x: 0, y: 1, colors: '#4c2820 #fce0a8 #d8b078 #a87c50 #2c0818 #fcc078 #ac5428 #345ca4 #5c94d8', rows: '....aaaaaaaa.... ...abbccddcca... ..abccddddddca.. ..abcdeeeeddca.. ..abcdeeeeddca.. ...aafgfgggaa... ..abbcacdadcca.. .abbccacdaddcca. .abccdccddhhhha. .abccdccddhiiha. abbcdcccddhiihca abccdcccddhhhhca abccdccdddddddca abcdcccdddddddca .aaa.aaaaaa.aaa.' },
        { x: 0, y: 1, colors: '#540c28 #ff8464 #e03828 #a01c30 #2c0818 #fccc30 #e48c18', rows: '....aaaaaaaa.... ...abbccddcca... ..abccddddddca.. ..abcdeeeeddca.. ..abcdeeeeddca.. ...aafgfgggaa... ..abbcacdadcca.. .abbccacdaddcca. .abccdccdddddca. .abccdccdddddca. abbcdcccdddddcca abccdcccddddddca abccdccdddddddca abcdcccdddddddca .aaaaaaaaaaaaaa.' },
        { x: 0, y: 0, colors: '#504470 #ffffff #b8b0d0 #2c0818 #fccc30 #e48c18 #540c28 #ff8464 #e03828 #a01c30', rows: '....aaaaaaaa.... ..aabbbccbbbaa.. .abbcbbbbbbcbba. .abbbbaddabbbba. .acbbcaddacbbca. ..aabbeeffbbaa.. .ghhaaefffaaiig. .ghhiigijgjjiig. .ghiijiijjjjjig. ghhijiiijjjjjiig ghhijiiijjjjjiig ghiijiijjjjjjjig ghijiiijjjjjjjig geeefeeefffffffg gfeffefffffffffg .gggggggggggggg.' },
    ],
    w52: [
        { x: 0, y: 3, colors: '#40141c #fcc078 #dc8844 #ac5428 #74301c', rows: '..aa........aa.. .abbaa....aacca. abbbcca..addccca .accbbccddccdda. abbdccccddddecca .acccdccddeddda. ..aaccdcdeddaa.. ..abcccdedddca.. ...aacccdddaa... .....aaaaaa.....' },
        { x: 0, y: 2, colors: '#302844 #ffffff #d8d8ec #a09cbc #665e84', rows: '.aa..........aa. abbaa......aacca abbbca....adccca .abbcccaadddcca. abbdbbccddccecca abbcccccdddddcca .aacdcccdddedaa. .abbcdccddedcca. ..acccdcdeddda.. ..aaaccdeddaaa.. ..abccddeeddca.. ...aaaaaaaaaa...' },
        { x: 0, y: 1, colors: '#581c14 #fff8a4 #fccc30 #e48c18 #a45010 #40b8f0 #d0f8ff #2878d0', rows: 'aa............aa abaa........aaca abbcaa....aadcca .abbccaaaaddcca. aabbcccaadddccaa abbdbbccddccecca abbbccccddddccca .aacdcfgfhdedaa. .abbcdffhhedcca. .accccdcdedddda. ..aacccdedddaa.. ..abbcccdddcca.. ...accddeedda... ....aaaaaaaa....' },
    ],
    clean: [
        { x: 0, y: 0, colors: '#40141c #d8d8ec #a09cbc #fcc078 #74301c #dc8844 #141c60 #88c8ff #3c80e8 #ac5428 #665e84 #ffffff #2850b0', rows: '.......aa....... ....aaabbaaa.... ...abbbbbbbca... ..abbddeddfcca.. .abbeddedffecca. .abdedggggfefca. .abdeghhiigejka. abbdeghlligejkka abbdegillmgejkka .abdegiimmgejka. .abfefggggjeeka. .accefjejjeekka. ..accjjejeekka.. ...acckkkkkka... ....aaakkaaa.... .......aa.......' },
        { x: 0, y: 0, colors: '#302844 #ffffff #d8d8ec #a09cbc #141c60 #88c8ff #3c80e8 #2850b0', rows: '.aaaaaaaaaaaaaa. abbbbcccdddcccca abeeeeeeeeeeeeca abefffgghhgggeca abefgggbbhhhgeca acefgggbbhhhgeda acegbbbbbbbbheda aceggbbbbbbhheda aceggbbbbbbhheda acegbbgghhbbheda .acegggghhhheda. .acegghhhhhheda. ..aceghhhhheda.. ...acehhhheda... ....aceeeeda.... .....aaaaaa.....' },
        { x: 0, y: 0, colors: '#581c14 #fff8a4 #540c28 #ff8464 #e03828 #fccc30 #a01c30 #141c60 #88c8ff #3c80e8 #e48c18 #2850b0', rows: '.aa...aaaa...aa. abaaaacdecaaaafa abbbbceeggcffffa abhhhhcccchhhhfa abhiijjfklljjhfa abhijjffkklljhfa afhfffffkkkkkhka afhjfffcckkklhka afhjjfcdeckllhka afhjjfcegckllhka .afhfffcckkkhka. .afhfkhhhhkkhka. ..afhjlllllhka.. ...afhllllhka... ....afhhhhka.... .....aaaaaa.....' },
    ],
};

export const SWORD_ICONS: readonly Drawing[] = [
    { x: 0, y: 1, colors: '#5c3020 #b07434 #8c5428 #cc9450 #3c2018 #98603c #704028', rows: '............aa. ...........abca ..........abcda .........abcda. ........abcda.. .......abcda... ......abcda.... ....eabcda..... ...efbcda...... ...abcda....... ...egdge....... .eefeae........ effe........... efge........... .ee............' },
    { x: 0, y: 1, colors: '#50505c #a8a8a8 #84848c #d0d0c8 #3c2c20 #7c6038 #c0a060', rows: '............aa. ..........aabca .........abbbda ........abcbdda .......accbcda. ......abcccda.. .....abcbcaa... .....abbcda.... ....ebcdda..... ...efcdaa...... ..efgfe........ ..egee......... .ege........... efe............ .e.............' },
    { x: 0, y: 3, colors: '#5c5468 #ccc4d0 #9c94a8 #ffffff #4c1420 #e86048 #b02c34 #f8c840', rows: '..........aa. .........abca .......aabcda ......abbcda. ...e.abcbda.. ..efebcbcda.. ...egcbcda... ....ehcda.... ...efefe..... .eege.ege.... efge...e..... ehfe......... .ee..........' },
    { x: 0, y: 0, colors: '#703c20 #d89048 #b06830 #f8c880 #30383c #84948c #505c5c', rows: '.............aa. ..........aaabca .........abbccda ........abcbbca. .......abcbcbda. .......acbcbcda. ......abccbcda.. ......acbccda... ....eabccdaa.... ...efbcdaa...... ....egda........ ...efege........ .eege.e......... efge............ ebfe............ .ee.............' },
    { x: 0, y: 0, colors: '#4c5c68 #b0ccc8 #7c98a0 #f0fff4 #5c3410 #f4cc50 #c08420 #38a878', rows: '..........aa. .........abca ........abcda ........acbca .......abccda ......abcbca. ......abbcda. ......acbda.. ...ee.abcda.. ..efgebcda... ...eehcda.... ...egefe..... .eefeege..... effe..e...... ehge......... .ee..........' },
    { x: 0, y: 0, colors: '#5c6070 #b8bcc0 #8c909c #ecf0ec #442c28 #a07840 #705030', rows: '............aaa. ...........abcba ..........abcbca .........abcbcda ........abcbcda. .......abcbcda.. ......abcbcda... ...eeabcbcda.... ..efgbcbcda..... ...efcbcda...... ....egcda....... ...efegfe....... .eege.ege....... efge...e........ effe............ .ee.............' },
    { x: 0, y: 0, colors: '#444c50 #88948c #b4c0b4 #f0f8e8 #2c3828 #88a858 #e0c060 #506c40', rows: '............aaa. ...........abcda ..........abcbda .........abcbca. ........abcbdbda .......abcbcaaa. ......abcbdbda.. .....abcbcaaa... ....ebcbdbda.... ...efcbcaaa..... ....egdbda...... ...efehea....... .eehe.e......... efhe............ egfe............ .ee.............' },
    { x: 0, y: 0, colors: '#686c90 #d0d4e8 #a4a8c8 #ffffff #28304c #88a0d0 #48588c', rows: '...........aa. ..........abca ..........abda .........abcda .........abda. ........abcda. .......abcda.. .......abda... ...ee.abcda... ..efgebcda.... ...eefcda..... ...efefe...... ..ege.ege..... .egeeeefe..... effegfge...... .ee.eee.......' },
    { x: 0, y: 0, colors: '#5c6484 #a0a8c0 #ffffff #4c2058 #d890d8 #9448a0 #fcd848', rows: '..............a. .............aba ............abca ...........abca. ..........abca.. .........abca... ...d....abca.... ..dedd.abca..... ..dfeedbca...... ...dfdbca....... ....dgcfd....... ...dfdefd....... ..ded.defd...... .dfd...dd....... dgd............. .d..............' },
    { x: 0, y: 0, colors: '#28303c #7c90a0 #506070 #c4d4dc #3c2418 #c08848 #804c28 #d84838', rows: '..........aaaa.. .........abbbca. ........abcbbbca .......abcbcbbda ......abcbcbcbda .....abcbcbcbcda ..e.abcbcbcbcda. .efebcbcbcbcda.. ..egcbcbcbcda... ...efcbcbcda.... ....ehcbcda..... ...efegcda...... .eege.efe....... efge...ege...... ehfe....e....... .ee.............' },
    { x: 0, y: 0, colors: '#2c5ca0 #84d8f4 #50a0e0 #e4ffff #28305c #80b0e0 #4860a8', rows: '............aaa. ...........abbca .........aabcbda ........abccbcda ........acbccda. ........accdaa.. ...e..aabcca.... ..efeabccbca.... ..egeacbccda.... ...efbccdaa..... ....eddaa....... ...efegee....... .eege.efge...... efge...ee....... edfe............ .ee.............' },
    { x: 0, y: 0, colors: '#806078 #f8dce0 #dcb0c0 #ffffff #205c68 #90dcd0 #40a0a0', rows: '.............a.. ..........aaaba. .........abbbcda ........abcbbda. ........abbcbda. ......aabcbbcda. ...e.abccbcdda.. ..efeacbccdaa... ..egebccbca..... ...efcbccda..... ....edcdaa...... ...efegee....... .eege.efge...... efge...ee....... edfe............ .ee.............' },
    { x: 0, y: 0, colors: '#8c1c14 #fc9828 #e04818 #fff088 #2c1c24 #a06858 #5c3840', rows: '...........a.aa. ..........ababca ..........acbcda ........aaaccda. .......abbbcca.. .......acbbbca.. .....aaaccddda.. ..eeabbbccaaa... .efgecbbbca..... ..eefccddda..... ....ebcaaa...... ...efege........ .eege.efe....... efge..ege....... ebfe...e........ .ee.............' },
    { x: 0, y: 0, colors: '#a06010 #f8dc48 #e0a818 #fffcc0 #54141c #a42c28 #e85c40 #58d0f0', rows: '............aaa. ...........abcba ..........abcbca .........abcbcda ........abcbcda. .......abcbcda.. ..e..aabcbcda... .efeabccbcda.... eggfecbccda..... .eeegccbca...... ....ehccda...... ...egefea....... .eefe.ege....... egfe..efge...... ehge..efe....... .ee....e........' },
    { x: 0, y: 0, colors: '#4870b0 #90c0ec #c8ecfc #ffffff #303c74 #a8ccf4 #5c78c0', rows: '..............a. ............aaba ........aa.acbda .......abcabbda. ........abcbbba. .....aa.acbdaba. ..e.abcabbda.a.. .efe.abcbbba.... ..egeacbdaba.... ...efcbda.a..... ....ecda........ ...efege........ ..ege.efe....... .efe...ege...... ece.....e....... .e..............' },
    { x: 0, y: 0, colors: '#5c2c94 #f0b010 #fce440 #fffff0 #28184c #9c74e8 #5834a0', rows: '..............a. ..........aa.aba .........abcabda ........abcbdda. .........abdaa.. ......a..aba.... .....abaabcba... ..eeabcbbcbda... .efgbcbdabda.... ..eefbda.aa..... ....ece......... ...efege........ .eege.efe....... efge..ege....... ecfe...e........ .ee.............' },
    { x: 0, y: 0, colors: '#10246c #4c90f4 #2050c4 #c4e8ff #50586c #f0f8ff #a8b4c4', rows: '............aaa. ..........aabbca .........abccbda ........abcbccda .......abcbcbca. .......abbcbcda. .ee...abcbbcda.. efge.abcbcdda... .eefebcbcdaa.... ...egcbcda...... ....ebcda....... ...efefe........ .eege.ege....... efge...efe...... ebfe...ege...... .ee.....e.......' },
    { x: 0, y: 0, colors: '#140c1c #5c447c #38284c #d8a8fc #4c1430 #a02450 #f05878', rows: '.............aa. ..........a.abca .........acabcda ........acbccba. .......a.acbccda ......acabccdaa. ..e..acbccbca... .efea.acbccda... eggfcabccdaa.... .eeegccbca...... ....egccda...... ...egefea....... .eefe.ege....... egfe..efge...... egge..efe....... .ee....e........' },
    { x: 0, y: 0, colors: '#38186c #d868e4 #8038c4 #ffe4fc #fff8a8 #1c3468 #88f0f0 #3888c8', rows: '...........aaaa. ..........abbbca ..........acbbda .........aecebda ........abcbccda .f...aaabcbcdaa. fgf.abbbcecda... .fhfacbbbcda.... ..fgfbcbbda..... ...fhcbcbda..... ....fecdcda..... ...fgfgfaa...... .ffhf.fhf....... fghf...fgf...... fegf....fhf..... .ff......f......' },
    { x: 0, y: 0, colors: '#0c4c48 #1c9870 #58dc98 #e0ffc8 #380c30 #842048 #d85058 #fcd848', rows: '...........aaa. .........aabcda ........abcbbda ........abbcba. ........acbbda. ..e....acbcba.. .efe..abccbda.. egge..acbcda... .eefe.abcbda... ...egecbbda.... ....ehbdaa..... ...egefe....... .eefe.egee..... egfe...efge.... ehge...efe..... .ee.....e......' },
];
