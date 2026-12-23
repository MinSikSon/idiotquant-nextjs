import type { HeroForm, HeroSkillId } from './skills';

export type Drawing = { x: number; y: number; colors: string; rows: string };
type Steps = readonly [Drawing, Drawing, Drawing];

export const FORM_DRAWINGS: Record<HeroForm, { back?: Drawing; body: Drawing; collar?: Drawing; hair: Drawing; knot?: Drawing }> = {
    rookie: {
        body: { x: 5, y: 17, colors: '#f4bc98 #2a0e0c #ffffff #2468b8 #6e2f38 #d98c78 #5c3a2c #e6d4ac #fffaf0 #fff4dc #b89c78 #8c4c20 #e8a830 #1c2450 #5878bc #3c5a9c #4a1a08 #bc6c1c #94500c', rows: '...aaaaaaaa... ...abbaabba... ...acdaadca... ...acdaadca... ...eaaaaaae... ....efaafe.... ....geffeg.... ..gghiaaihgg.. .gjhhhiihhhkg. .giighhhhgiig. .eaejhhhhheae. .eaejhhhhheae. eaaejhhhhkeaae efaellmmlleafe .eegjhhhhkgee. ...gjhhhhkg... ...giiiiiig... ...nnnnnnnn... ...nopnnpon... ...qrsqqsrq... ..qrssqqssrq.. ..qqqq..qqqq..' },
        hair: { x: 6, y: 11, colors: '#30100a #b84c10 #e07828 #7c2a08', rows: '.....aaa.... ..aaabcbaa.. .adbbccbbda. .adbccbbcbda adbbcbbcbbbd adbcbdbcbbda abbbdbbbdbba abbdbd..dbda abd......dda abd......dda add......dda .aaa....aaa.' },
    },
    warrior: {
        back: { x: 0, y: 13, colors: '#0c1034 #2c48a8 #5078e0 #1a2a70', rows: '..aaa.. .abcbaa abcbbbb abcbbbd abbbbda abbbda. abbbda. abbbda. abbda.. .abda.. .ada... aa.....' },
        body: { x: 5, y: 17, colors: '#f4bc98 #2a0e0c #ffffff #9c5410 #6e2f38 #d98c78 #480c1c #c83028 #fce8c0 #f06848 #8c1a28 #e09c28 #e8a830 #1c2450 #5878bc #3c5a9c #4a1a08 #bc6c1c #94500c', rows: '...aaaaaaaa... ...abbaabba... ...acdaadca... ...acdaadca... ...eaaaaaae... ....efaafe.... ....geffeg.... ..gghiaaihgg.. .gjhhhiihhhkg. .giighhhhgiig. .eaejhhhhheae. .eaejhhhhheae. eaaejhhhhkeaae efaellmmlleafe .eegjhhhhkgee. ...gjhhhhkg... ...giiiiiig... ...nnnnnnnn... ...nopnnpon... ...qrsqqsrq... ..qrssqqssrq.. ..qqqq..qqqq..' },
        hair: { x: 6, y: 11, colors: '#0c1034 #2c48a8 #5078e0 #1a2a70 #8c5010 #fcd848', rows: '....aaaa.... ..aabbbbaa.. .abbccbbbda. .abccbbbbda. aeffffffffea adbdbbbdbbda abbdbd..dbba abd......dba add......dda .ad......da. ..a......a..' },
        knot: { x: 6, y: 9, colors: '#0c1034 #2c48a8 #5078e0 #1a2a70', rows: '.aaa. abcba abbda' },
    },
    mage: {
        body: { x: 6, y: 17, colors: '#f4bc98 #2a0e0c #ffffff #7434b0 #6e2f38 #d98c78 #2a1450 #8450b8 #fce0a0 #b884e0 #5c3490 #2c9c8c #e8a830 #4a1a08', rows: '..aaaaaaaa.. ..abbaabba.. ..acdaadca.. ..acdaadca.. ..eaaaaaae.. ...efaafe... ...geffeg... .gghiaaihgg. gjhhhiihhhkg gjhghhhhghkg gjhghhhhghkg giighhhhgiig eaaghhhhgaae efaglmmlgafe .egjhhhhkge. ..gjhhhhkg.. ..gjhhhhkg.. .gjhhhhhhkg. .gjhhhhhhkg. .giiiiiiiig. .gggggggggg. ..nnn..nnn..' },
        hair: { x: 6, y: 11, colors: '#343660 #c4cce4 #ffffff #8890b8 #d98c78 #f4bc98', rows: '....aaaa.... ..aabccbaa.. .abbccbbbba. .abccbdbbbda abbcbdedbbbd abcbdfffdbba abcdf..ffdba abd......dba abd......dba abd......dba abd......dba abda....adba abbda..adbba abbda..adbba abbd....dbba abbd....dbba abda....adba ada......ada .a........a.' },
        knot: { x: 8, y: 9, colors: '#343660 #c4cce4 #ffffff #58d0f0 #fcd848 #e8a830', rows: '..aaaa.. .abccba. deeeeeef' },
    },
    guardian: {
        body: { x: 5, y: 17, colors: '#f4bc98 #2a0e0c #ffffff #148038 #6e2f38 #d98c78 #10341c #4c9840 #fff0d0 #8ccc58 #2c6834 #8c4c20 #e8a830 #1c2450 #5878bc #3c5a9c #4a1a08 #bc6c1c #94500c', rows: '...aaaaaaaa... ...abbaabba... ...acdaadca... ...acdaadca... ...eaaaaaae... ....efaafe.... ....geffeg.... ..gghiaaihgg.. .gjhhhiihhhkg. .giighhhhgiig. .eaejhhhhheae. .eaejhhhhheae. eaaejhhhhkeaae efaellmmlleafe .eegjhhhhkgee. ...gjhhhhkg... ...giiiiiig... ...nnnnnnnn... ...nopnnpon... ...qrsqqsrq... ..qrssqqssrq.. ..qqqq..qqqq..' },
        collar: { x: 7, y: 24, colors: '#10341c #fff0d0', rows: 'abbbbbbbba .abbbbbba.' },
        hair: { x: 6, y: 11, colors: '#200c08 #784020 #a86434 #4c2414 #e8a830', rows: '...aaaaa..... .aabbbbbaa... .abbccbbbba.. abbcccbbbbda. abbcbbbbbbda. abbbbbdbbbda. abbbbdbbdbda. abbbd.d.dbda. abd......dda. abd......dda. abd......dda. abda....adaa. .aaa....aabba .........adda .........abba .........adda .........aeea ..........ad. ...........a.' },
    },
};

export const WORN_GEAR: Record<HeroSkillId, Steps> = {
    pbr: [
        { x: 5, y: 9, colors: '#3e1a0e #f8d090 #dc9c50 #b06a2c #7c4018 #d83420', rows: '.....aaaa..... ...aabcddaa... ..abcccdddea.. .abcccddddddea .accccdddddeea accccddddddeea aaaaaaaaaaaaaa abcccffdddddea aaaaaaaaaaaaaa .aca......aea. .ada......aea. .aea......aea. ..a........a..' },
        { x: 5, y: 9, colors: '#323858 #ffffff #dce4f0 #a8b4cc #6c7898 #d83420', rows: '.....aaaa..... ...aabcddaa... ..abcccdddea.. .abcccddddddea .accccdddddeea accccddddddeea aaaaaaaaaaaaaa abcccffdddddea aaaaaaaaaaaaaa .aca......aea. .ada......aea. .aea......aea. ..a........a..' },
        { x: 5, y: 9, colors: '#662a08 #fffcc8 #fcd848 #e8a018 #b46410 #d83420', rows: '.....aaaa..... ...aabcddaa... ..abcccdddea.. .abcccddddddea .accccdddddeea accccddddddeea aaaaaaaaaaaaaa abcccffdddddea aaaaaaaaaaaaaa .aca......aea. .ada......aea. .aea......aea. ..a........a..' },
    ],
    per: [
        { x: 8, y: 25, colors: '#3e1a0e #dc9c50 #b06a2c #7c4018', rows: 'abbcccda ababcada abbabcda ababacda abbccdda' },
        { x: 8, y: 25, colors: '#323858 #ffffff #dce4f0 #a8b4cc #6c7898', rows: 'abcdddea aaaaaaaa acccddea aaaaaaaa accddeea ........ abcdadea accdaeea' },
        { x: 8, y: 25, colors: '#662a08 #fffcc8 #fcd848 #e8a018 #b46410', rows: 'abcdddea aaaaaaaa acccddea aaaaaaaa accddeea ........ abcdadea accdaeea' },
    ],
    roe: [
        { x: 6, y: 10, colors: '#3e1a0e #58d0f0 #2890c8 #f8d090 #b06a2c #7c4018', rows: '.....aaaa... .....abca... adaaaaaaaefa aaaaaaaaaaaa' },
        { x: 6, y: 10, colors: '#323858 #dce4f0 #a8b4cc #ffffff #6c7898', rows: '.a...aa...a. aba.abba.aca abbabbccacca adbbbbccccea aaaaaaaaaaaa' },
        { x: 6, y: 10, colors: '#662a08 #e8ffff #2890c8 #58d0f0 #fcd848 #e8a018 #fffcc8 #b46410 #fc7c50 #d83420', rows: '.a..abca..a. ada.aeea.ada aeaaaeefaafa ageeeeffffha agijfbcfijha aaaaaaaaaaaa' },
    ],
    ncav: [
        { x: 11, y: 26, colors: '#58d0f0 #2890c8 #14406c', rows: 'ab cc' },
        { x: 10, y: 25, colors: '#dce4f0 #a8b4cc #e8ffff #58d0f0 #14406c #2890c8', rows: 'a..b .cd. edfe .ee.' },
        { x: 10, y: 25, colors: '#fcd848 #e8ffff #e8a018 #14406c #58d0f0 #2890c8', rows: 'abbc dbed defd .dd.' },
    ],
    mktcap: [
        { x: 6, y: 25, colors: '#3e1a0e #dc9c50 #b06a2c #7c4018', rows: '.aaa....aaa. abbca..accda aaaaa..aaaaa' },
        { x: 5, y: 25, colors: '#323858 #ffffff #dce4f0 #a8b4cc #6c7898', rows: '.aaaa....aaaa. abccdaaaadddea accddeaacddeea aaaaa....aaaaa' },
        { x: 5, y: 25, colors: '#662a08 #fffcc8 #fcd848 #e8a018 #b46410', rows: '.aaaa....aaaa. abccdaaaadddea accddeaacddeea aaaaa....aaaaa .acdea..acdea. .aaaaa..aaaaa.' },
    ],
    liquid: [
        { x: 4, y: 24, colors: '#4c2c18 #94683c #c89c60 #e8c48c', rows: '..abccbccbccba.. ..abccbccbccba.. .adbccbccbccbca. .adbccbccbccbca. .adbccbccbccbca. .adbccbccbccbca. .adbccbccbccbca. adcbccbccbccbcca aaaaaaaaaaaaaaaa' },
        { x: 3, y: 24, colors: '#5c0c18 #981c20 #d83420 #fc7c50', rows: '...abccbccbccba... ...abccbccbccba... ..adbccbccbccbca.. ..adbccbccbccbca.. ..adbccbccbccbca.. ..adbccbccbccbca.. .adcbccbccbccbcca. .adcbccbccbccbcca. .adcbccbccbccbcca. .adcbccbccbccbcca. abccbccbccbccbccba aaaaaaaaaaaaaaaaaa' },
        { x: 2, y: 24, colors: '#5c0c18 #981c20 #d83420 #fc7c50 #fcd848 #e8a018', rows: '....abccbccbccba.... ....abccbccbccba.... ...adbccbccbccbca... ...adbccbccbccbca... ...adbccbccbccbca... ...adbccbccbccbca... ..adcbccbccbccbcca.. ..adcbccbccbccbcca.. ..adcbccbccbccbcca.. .abccbccbccbccbccba. .abccbccbccbccbccba. .abccbccbccbccbccba. .abccbccbccbccbccba. aeeeeeeeeefffffffffa aaaaaaaaaaaaaaaaaaaa' },
    ],
    w52: [
        { x: 1, y: 25, colors: '#3e1a0e #f8d090 #dc9c50 #b06a2c #7c4018', rows: '..aaaa..........aaaa.. aabccdaa......aadccbaa abccdaaa......aaadccba .accdeaa......aaedcca. ..aaaaa........aaaaa..' },
        { x: 0, y: 23, colors: '#323858 #ffffff #dce4f0 #a8b4cc #6c7898', rows: 'aaa..................aaaa bccaaaa..........aaaaccba accccdda........addcccca. .aaaccdda......addccaaa.. abccddaaa......aaaddccbaa accddeeaa......aaeeddcca. .aaaaaaa........aaaaaaa..' },
        { x: 0, y: 20, colors: '#662a08 #fffcc8 #fcd848 #e8a018 #b46410', rows: 'aa....................aaa bcaaaa............aaaacba cccccdaa........aadccccca aaccccdda......addccccaa. aaaaccdda......addccaaaaa bccccddaa......aaddccccba aaaccddea......aeddccaaa. abccddeaa......aaeddccba. .aaddeeaa......aaeeddaa.. ...aaaaa........aaaaa....' },
    ],
    clean: [
        { x: 1, y: 28, colors: '#3e1a0e #f8d090 #dc9c50 #b06a2c #7c4018', rows: '.aaaa. abcdda acaaea acdeea .aaaa.' },
        { x: 1, y: 28, colors: '#323858 #ffffff #d83420 #6c7898 #dce4f0 #fc7c50 #e8ffff #58d0f0 #2890c8 #981c20', rows: 'aaaaaaaa abccccda aefghcda aechijda .aecjda. ..aeda.. ...aa...' },
        { x: 1, y: 28, colors: '#662a08 #fffcc8 #d83420 #b46410 #fcd848 #fc7c50 #e8ffff #58d0f0 #2890c8 #981c20', rows: 'aaaaaaaa abccccda aefghcda aechijda aeccjjda .aecjda. ..aeda.. ...aa...' },
    ],
};

export const HELMET_PLUMES: readonly Drawing[] = [
    { x: 13, y: 6, colors: '#5c0c18 #fc7c50 #d83420', rows: '..aaa. aabbca abcca. .aa...' },
    { x: 10, y: 5, colors: '#5c0c18 #fc7c50 #d83420 #981c20', rows: '.aaaaa... abbbbcaa. abcccccca .acdaacca ..aa..aa.' },
];

export const GEAR_ICONS: Record<HeroSkillId, Steps> = {
    pbr: [
        { x: 1, y: 2, colors: '#3e1a0e #f8d090 #dc9c50 #b06a2c #7c4018 #d83420', rows: '.....aaaa..... ...aabccdaa... ..acbccdddea.. .acbcccddddea. .accccddddeea. accccddddddeea acccddddddeeea aaaaaaaaaaaaaa abcccffdddddea aaaaaaaaaaaaaa acda......adea acda......adea adea......aeea .aa........aa.' },
        { x: 1, y: 0, colors: '#5c0c18 #fc7c50 #d83420 #323858 #ffffff #dce4f0 #a8b4cc #6c7898', rows: '...........aaa. .........aabbca .....ddddabcca. ...ddeffgdaa... ..dfeffggghd... .dfefffgggghd.. .dffffgggghhd.. dffffgggggghhd. dfffgggggghhhd. dddddddddddddd. defffccggggghd. dddddddddddddd. dfgd......dghd. dfgd......dghd. dghd......dhhd. .dd........dd..' },
        { x: 1, y: 0, colors: '#5c0c18 #fc7c50 #d83420 #662a08 #fffcc8 #fcd848 #981c20 #e8a018 #b46410', rows: '.......aaaaa... ......abbbbcaa. .....dabcccccca ...ddefacgaacca ..dfeffhaaidaa. .dfefffhhhhid.. .dffffhhhhiid.. dffffhhhhhhiid. dfffhhhhhhiiid. dddddddddddddd. defffcchhhhhid. dddddddddddddd. dfhd......dhid. dfhd......dhid. dhid......diid. .dd........dd..' },
    ],
    per: [
        { x: 1, y: 2, colors: '#3e1a0e #dc9c50 #b06a2c #7c4018 #d83420', rows: '.aaa......aaa. abbca....accda abbbcaaaaccdda abbbbabbcccdda .abbbacbcccda. .abbabbcaccda. ..abbabcccda.. ..abbbccccda.. ..aaaaeeaaaa.. ..abbbccccda.. .abbbbccccdda. .abbcbcccdcda. .aaaaaaaaaaaa.' },
        { x: 1, y: 2, colors: '#323858 #ffffff #dce4f0 #a8b4cc #6c7898', rows: '.aaa......aaa. abcda....addea acccdaaaaddeea acbccccddddeea .acbcccddddea. .aaaaaaaaaaaa. ..abccddddea.. ..aaaaaaaaaa.. ..acccddddea.. ..aaaaaaaaaa.. .abccdacdddea. .acccdacddeea. .aaaaaaaaaaaa.' },
        { x: 0, y: 1, colors: '#662a08 #fffcc8 #fcd848 #e8a018 #b46410 #14406c #e8ffff #58d0f0 #2890c8', rows: '.aaaa......aaaa. abccdaa..aadddea accccdaaaadddeea aaaabcccdddeaaaa ..acbcfghfddea.. ..accfghhifeea.. ..aaaafhifaaaa.. ...acccddddea... ...aaaaaaaaaa... ...abccddddea... ..aaaaaaaaaaaa.. ..abccdacdddea.. ..acccdacddeea.. ..aaaaaaaaaaaa..' },
    ],
    roe: [
        { x: 2, y: 5, colors: '#3e1a0e #e8ffff #2890c8 #58d0f0 #dc9c50 #f8d090 #b06a2c #7c4018', rows: '.....aa..... ....abca.... ....adca.... .aaaaeeaaaa. afeeeeggggha aaaaaaaaaaaa' },
        { x: 1, y: 4, colors: '#323858 #dce4f0 #a8b4cc #6c7898 #ffffff #58d0f0 #2890c8', rows: '......aa...... .a...abba...a. aba..abca..aca abbaabbbcaaaca abbbbbbcccccda abbbbbbccccdda aaaaaaaaaaaaaa aebbfgccfgccda aaaaaaaaaaaaaa' },
        { x: 1, y: 1, colors: '#662a08 #e8ffff #58d0f0 #2890c8 #fffcc8 #fcd848 #e8a018 #b46410 #fc7c50 #d83420 #981c20', rows: '......aa...... .....abca..... .aa..acda..aa. abca..aa..abca acda.aefa.acda .aa..affa..aa. .afaafffgaaga. .aeffffggggha. .afffffggggha. .affffgggghha. .aaaaaaaaaaaa. .aeijgbdgijha. .afjkgcdgjkha. .aaaaaaaaaaaa.' },
    ],
    ncav: [
        { x: 1, y: 3, colors: '#3e1a0e #dc9c50 #b06a2c #14406c #e8ffff #2890c8 #58d0f0', rows: '.aa........aa. aba........aca aba........aca aba........aca .aba......aca. ..aba....aca.. ...abaaaaca... ....aaaaaa.... .....defd..... .....dgfd..... ......dd......' },
        { x: 1, y: 2, colors: '#323858 #dce4f0 #a8b4cc #14406c #e8ffff #58d0f0 #2890c8', rows: '.aa........aa. aba........aca aba........aca aba........aca .aba......aca. ..aba....aca.. ...abaaaaca... ....daaaad.... ....deffgd.... ....defggd.... .....dfgd..... ......dd......' },
        { x: 1, y: 1, colors: '#662a08 #fcd848 #e8a018 #14406c #e8ffff #58d0f0 #2890c8', rows: '.aa........aa. aba........aca aba........aca aba........aca .aba......aca. ..aba....aca.. ...abaaaaca... ..aaddddddaa.. ..adeefffgda.. ...defffggd... ...adeffgda... ....adfgda.... .....adda..... ......aa......' },
    ],
    mktcap: [
        { x: 0, y: 3, colors: '#3e1a0e #f8d090 #dc9c50 #b06a2c #7c4018', rows: '..aaa.......... .abcdaaaa...... .abcaccdda..... .accabccdddda.. acccabcccddda.. acccabcccdddea. aaaaaaaaaaaaaa. ..abcccdddddea. ..acccdddddeeea ..aaaaaaaaaaaaa' },
        { x: 0, y: 2, colors: '#323858 #ffffff #dce4f0 #a8b4cc #6c7898', rows: '..aaa........... .abcdaaaa....... .abcaccdda...... .accabccdddda... acccabcccddda... acccabcccdddea.. aaaaaaaaaaaaaa.. ..abcccdddddea.. ..acccdddddeeea. ..aaaaaaaaaaaaa. ....abccdddddeea ....accdddddeeea ....aaaaaaaaaaaa' },
        { x: 0, y: 2, colors: '#662a08 #fffcc8 #fcd848 #e8a018 #fc7c50 #d83420 #e8ffff #58d0f0 #2890c8 #981c20 #b46410', rows: '..aaa........... .abcdaaaaaa..... .abcaccefdda.... .accabeghfdda... acccabfhijddka.. acccabcfjcddka.. aaaaaaaaaaaaaa.. ..abcccdddddka.. ..acccdddddkkka. ..aaaaaaaaaaaaa. ....abccdddddkka ....accdddddkkka ....aaaaaaaaaaaa' },
    ],
    liquid: [
        { x: 1, y: 2, colors: '#94500c #c8782c #4c2c18 #e8c48c #c89c60 #94683c', rows: '....abbbba.... ...ccdeefcc... ..cddefeeefc.. ..cdeefeeffc.. .cddefeeefefc. .cdeefeeefefc. .cdeefeefeefc. cddefeeefeeffc cdeefeeefeeefc cdeefeefeeeffc cdefeeefeeeffc cdefeeefeefffc cccccccccccccc' },
        { x: 1, y: 2, colors: '#e8a018 #fcd848 #5c0c18 #fc7c50 #d83420 #981c20', rows: '....abbbba.... ...ccdeefcc... ..cddefeeefc.. ..cdeefeeffc.. .cddefeeefefc. .cdeefeeefefc. .cdeefeefeefc. cddefeeefeeffc cdeefeeefeeefc cdeefeefeeeffc cdefeeefeeeffc cdefeeefeefffc cccccccccccccc' },
        { x: 1, y: 2, colors: '#e8a018 #fcd848 #e8ffff #58d0f0 #5c0c18 #fc7c50 #d83420 #981c20', rows: '...abbcdbba... ...eefgghee... ..effghggghe.. ..efgghgghhe.. .effghggghghe. .efgghggghghe. .efgghgghgghe. effghggghgghhe efgghggghggghe efgghgghggghhe efghggghggghhe ebbbbbabaaaaae eeeeeeeeeeeeee' },
    ],
    w52: [
        { x: 0, y: 5, colors: '#3e1a0e #f8d090 #dc9c50 #b06a2c #7c4018', rows: '.aaa........aaa. abcdaa....aaedca acccdda..aeeddda .aaccddaaeeddaa. .abccdeaaeeddca. ..accddaaeedda.. ...aaaaaaaaaa...' },
        { x: 0, y: 3, colors: '#323858 #ffffff #dce4f0 #a8b4cc #6c7898', rows: 'aaa..........aaa abcaa......aadca acccdaa..aaeddda .aaccddaaeeddaa. abcaaddaaeeaadca acccddeaaeeeddda .aaccddaaeeddaa. ..abcdeaaeedca.. ...acddaaeeda... ....aaaaaaaa....' },
        { x: 0, y: 2, colors: '#662a08 #fffcc8 #fcd848 #e8a018 #b46410', rows: 'aa............aa abaa........aaca abccaa....aaddca aacccda..aedddaa abaacddaaeedaaca acccaddaaeeaddda .aaccdeaaeeddaa. abcaaddaaeeaadca acccddeaaeeeddda .aaccddaaeeddaa. ..abcdeaaeedca.. ...acddaaeeda... ....aaaaaaaa....' },
    ],
    clean: [
        { x: 0, y: 1, colors: '#3e1a0e #f8d090 #dc9c50 #b06a2c #7c4018', rows: '.....aaaaaa..... ...aabccdadaa... ..abcccaddddea.. .abccccaddddeea. .acccaaaaaaddea. .accadbccdeadea. aaaaadbccdeaaaaa .accadccdeeadea. .accadddeeeadea. .acccaaaaaadeea. .acccccadddeeea. ..accccadddeea.. ...aaccadeeaa... .....aaaaaa.....' },
        { x: 1, y: 1, colors: '#323858 #ffffff #dce4f0 #a8b4cc #6c7898 #fc7c50 #d83420 #981c20', rows: 'aaaaaaaaaaaaaa abcccccdddddea acccaaaaaaddea acccafgghadeea accafgggghadea accaggggghadea acccaggghadeea acccaggghadeea .acccaghadeea. .accccaaddeea. ..acccdddeea.. ...accddeea... ....aadeaa.... ......aa......' },
        { x: 1, y: 1, colors: '#662a08 #fcd848 #fffcc8 #e8a018 #b46410 #fc7c50 #d83420 #e8ffff #58d0f0 #981c20 #2890c8', rows: '.a..aaaaaa..a. abaaacbbdaaada acbbbbbdddddea abbaaaaaaaadea abbafghigjadea abbaghiikjadea abbaggikgjadea abbbagggjadeea abbbagggjadeea .abbbagjadeea. .abbbbaaddeea. ..abbbdddeea.. ...abbddeea... ....aadeaa.... ......aa......' },
    ],
};

export const SWORD_ICONS: readonly Drawing[] = [
    { x: 0, y: 1, colors: '#5c3020 #b07434 #8c5428 #cc9450 #3c2018 #98603c #704028', rows: '............aa. ...........abca ..........abcda .........abcda. ........abcda.. .......abcda... ......abcda.... ....eabcda..... ...efbcda...... ...abcda....... ...egdge....... .eefeae........ effe........... efge........... .ee............' },
    { x: 0, y: 1, colors: '#50505c #a8a8a8 #84848c #d0d0c8 #3c2c20 #7c6038 #c0a060', rows: '............aa. ..........aabca .........abbbda ........abcbdda .......accbcda. ......abcccda.. .....abcbcaa... .....abbcda.... ....ebcdda..... ...efcdaa...... ..efgfe........ ..egee......... .ege........... efe............ .e.............' },
    { x: 0, y: 0, colors: '#703c20 #d89048 #b06830 #f8c880 #30383c #84948c #505c5c', rows: '.............aa. ..........aaabca .........abbccda ........abcbbca. .......abcbcbda. .......acbcbcda. ......abccbcda.. ......acbccda... ....eabccdaa.... ...efbcdaa...... ....egda........ ...efege........ .eege.e......... efge............ ebfe............ .ee.............' },
    { x: 0, y: 0, colors: '#5c6070 #b8bcc0 #8c909c #ecf0ec #442c28 #a07840 #705030', rows: '............aaa. ...........abcba ..........abcbca .........abcbcda ........abcbcda. .......abcbcda.. ......abcbcda... ...eeabcbcda.... ..efgbcbcda..... ...efcbcda...... ....egcda....... ...efegfe....... .eege.ege....... efge...e........ effe............ .ee.............' },
    { x: 0, y: 0, colors: '#686c90 #d0d4e8 #a4a8c8 #ffffff #28304c #88a0d0 #48588c', rows: '...........aa. ..........abca ..........abda .........abcda .........abda. ........abcda. .......abcda.. .......abda... ...ee.abcda... ..efgebcda.... ...eefcda..... ...efefe...... ..ege.ege..... .egeeeefe..... effegfge...... .ee.eee.......' },
    { x: 0, y: 0, colors: '#2c5ca0 #84d8f4 #50a0e0 #e4ffff #28305c #80b0e0 #4860a8', rows: '............aaa. ...........abbca .........aabcbda ........abccbcda ........acbccda. ........accdaa.. ...e..aabcca.... ..efeabccbca.... ..egeacbccda.... ...efbccdaa..... ....eddaa....... ...efegee....... .eege.efge...... efge...ee....... edfe............ .ee.............' },
    { x: 0, y: 0, colors: '#a06010 #f8dc48 #e0a818 #fffcc0 #54141c #a42c28 #e85c40 #58d0f0', rows: '............aaa. ...........abcba ..........abcbca .........abcbcda ........abcbcda. .......abcbcda.. ..e..aabcbcda... .efeabccbcda.... eggfecbccda..... .eeegccbca...... ....ehccda...... ...egefea....... .eefe.ege....... egfe..efge...... ehge..efe....... .ee....e........' },
    { x: 0, y: 0, colors: '#0c4c48 #1c9870 #58dc98 #e0ffc8 #380c30 #842048 #d85058 #fcd848', rows: '...........aaa. .........aabcda ........abcbbda ........abbcba. ........acbbda. ..e....acbcba.. .efe..abccbda.. egge..acbcda... .eefe.abcbda... ...egecbbda.... ....ehbdaa..... ...egefe....... .eefe.egee..... egfe...efge.... ehge...efe..... .ee.....e......' },
];
