/**
 * 도감에서 보여 주는 몬스터의 얼굴.
 *
 * ── 왜 화면 쪽에 있나 ────────────────────────────────────────────────
 * 그림은 규칙이 아니다. 엔진(`lib/rogue`)은 글자 하나(`ch`)만 알고, 그 글자로 무엇을
 * 그릴지는 화면이 정한다. 여기를 `monsters.ts` 에 넣으면 규칙 표에 장식이 섞이고,
 * 엔진 테스트가 그림 때문에 깨지는 날이 온다.
 *
 * ── 폭이 규칙이다 ────────────────────────────────────────────────────
 * 제일 좁은 폰(390px)에서 패널 안쪽은 342px 이고, 13px 고정폭 글꼴로 **43칸쯤**이다.
 * 그래서 **스무 칸을 넘기지 않는다.** 넘기면 줄이 접혀서 그림이 무너진다 —
 * `test/rogue-art.test.ts` 가 그것을 건다.
 *
 * `String.raw` 를 쓰는 이유는 역슬래시 때문이다. 그냥 템플릿에 넣으면 `\` 를 전부
 * 두 번 적어야 하고, 그러면 소스에서 그림이 안 보인다. 대신 **닫는 backtick 을 꼭
 * 다음 줄에 둔다** — 그림이 `\` 로 끝나는 종이 여럿이라, 같은 줄에 두면 그 역슬래시가
 * backtick 을 이스케이프해서 템플릿이 안 닫힌다.
 */

const ART: Record<string, string> = {
    A: String.raw`
   ~~~~~~~~
  ( o    o )
 ~(  \__/  )~
  \~~~~~~~~/
   ~  ~  ~
`,
    B: String.raw`
 /\          /\
/  \   ..   /  \
\   \_/vv\_/   /
 \__/      \__/
`,
    C: String.raw`
     .-.
    ( o )
   __|_|__
  /  ___  \
 /__/   \__\
    ||  ||
`,
    D: String.raw`
       ___
    .-'   '-.
   /  o   o  \
   \    vv    )==>
    )________(
   /|   ||   |\
`,
    E: String.raw`
    .--.
   ( o< )
    \  |
     | |
    _|_|_
`,
    F: String.raw`
   \   W   /
    \ /^\ /
      |||
     \|||/
   ___|||___
`,
    G: String.raw`
  /\   __   /\
 /  \_/o \_/  \
 \    \vv/    /
  \    ||    /
   \___||___/
`,
    H: String.raw`
    ^     ^
   ( >   < )
   /|  _  |\
    |  -  |
    /     \
`,
    I: String.raw`
   *   *   *
  *  .---.  *
    ( o o )
  *  \ ~ /  *
   *   *   *
`,
    J: String.raw`
    \^^^^^/
   < o   o >
    \  WW /
   /|     |\
  //|_____|\\
`,
    K: String.raw`
      _
     (o>
    \_//)
     \_/)
      ^^
`,
    L: String.raw`
    _______
   |_______|
    ( o o )
    /  $  \
    |_____|
`,
    M: String.raw`
  ~s~s~s~s~s~
  s( @   @ )s
  ~(   ~~  )~
    \_____/
`,
    N: String.raw`
    .-~~~-.
   (  o o  )
    \  _  /
    /|   |\
   ~ |___| ~
`,
    O: String.raw`
   \_______/
   ( o   o )
    )  ^  (
   /|VVVVV|\
    |_____|
`,
    P: String.raw`
    .-~~~~-.
   (   ..   )
    )      (
   (   ~~   )
    ~  ~~  ~
`,
    Q: String.raw`
    /\_/\____
   ( o       \
    \|||||||| \
     ||     ||
`,
    R: String.raw`
    __
   (o >~~~~~~,
    \______/ )
           ~~%
`,
    S: String.raw`
    __
   (o >~~~~,
    \____/ \
`,
    T: String.raw`
   \   ^^   /
    ( o  o )
    (  VV  )
   /|      |\
    |_|  |_|
`,
    U: String.raw`
   /\/\/\/\
  ( x     x )
   )  ####  (
  /|_|    |_|\
`,
    V: String.raw`
    ___   ___
   /\  \ /  /\
   ( o     o )
    )   vv   (
   /|~~~~~~~~|\
`,
    W: String.raw`
    .-----.
   (  .  . )
    )     (
   (   _   )
    ~~~~~~~
`,
    X: String.raw`
   .---------.
   |   ?  ?  |
   |   \__/  |
   '---------'
`,
    Y: String.raw`
   .-"""""-.
  ( o     o )
  (    ^    )
   \  \_/  /
   /|     |\
`,
    Z: String.raw`
    _______
   ( x    o)
    )  __  (
   /|      |\
    |_|  |_|
`,
    p: String.raw`
      .----.
   .-' oo '-.
  (  ~~~~~~  )
   '._    _.'
      '~~'
`,
};

export function monsterArt(ch: string): string | null {
    const a = ART[ch];
    // 소스에서 읽기 좋으라고 앞뒤에 줄바꿈을 두었다. 그릴 때는 뗀다.
    //
    // **닫는 backtick 은 반드시 다음 줄에 둔다.** 그림의 마지막 줄이 `\` 로 끝나는
    // 종이 여럿인데(트롤·용·오크 …), 같은 줄에 두면 그 역슬래시가 backtick 을
    // 이스케이프해서 템플릿이 안 닫힌다. 실제로 그렇게 터졌다.
    return a ? a.replace(/^\n/, "").replace(/\n$/, "") : null;
}

export const ART_LETTERS = Object.keys(ART);

export function artWidth(ch: string): number {
    const a = monsterArt(ch);
    if (!a) return 0;
    return Math.max(...a.split("\n").map((l) => l.length));
}
