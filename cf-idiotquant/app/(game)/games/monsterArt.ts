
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
    return a ? a.replace(/^\n/, "").replace(/\n$/, "") : null;
}

export const ART_LETTERS = Object.keys(ART);

export function artWidth(ch: string): number {
    const a = monsterArt(ch);
    if (!a) return 0;
    return Math.max(...a.split("\n").map((l) => l.length));
}
