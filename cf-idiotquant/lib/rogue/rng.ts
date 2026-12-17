export class Rng {
    private s: number;

    constructor(seed: number) {
        this.s = (seed >>> 0) || 0x9e3779b9;
    }

    next(): number {
        this.s = (this.s + 0x6d2b79f5) >>> 0;
        let t = this.s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    rnd(n: number): number {
        return n <= 0 ? 0 : Math.floor(this.next() * n);
    }

    rnl(n: number, luck: number): number {
        if (n <= 0) return 0;
        const boundedLuck = Math.max(-13, Math.min(13, Math.trunc(luck)));
        let adjustment = boundedLuck;
        if (n <= 15) adjustment = Math.sign(adjustment) * Math.floor((Math.abs(adjustment) + 1) / 3);
        let roll = this.rnd(n);
        if (adjustment && this.rnd(37 + Math.abs(adjustment)) !== 0) {
            roll = Math.max(0, Math.min(n - 1, roll - adjustment));
        }
        return roll;
    }

    roll(count: number, sides: number): number {
        let sum = 0;
        for (let i = 0; i < count; i++) sum += this.rnd(sides) + 1;
        return sum;
    }

    rollDice(spec: string): number {
        const m = /^(\d+)d(\d+)$/.exec(spec.trim());
        if (!m) return 0;
        return this.roll(Number(m[1]), Number(m[2]));
    }

    between(lo: number, hi: number): number {
        return hi <= lo ? lo : lo + this.rnd(hi - lo + 1);
    }

    chance(p: number): boolean {
        return this.next() < p;
    }

    pick<T>(arr: readonly T[]): T | undefined {
        return arr.length === 0 ? undefined : arr[this.rnd(arr.length)];
    }

    shuffle<T>(arr: T[]): T[] {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = this.rnd(i + 1);
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    get state(): number {
        return this.s;
    }
    set state(v: number) {
        this.s = v >>> 0;
    }
}

export function maxOfDice(spec: string): number {
    const m = /^(\d+)d(\d+)$/.exec(spec.trim());
    return m ? Number(m[1]) * Number(m[2]) : 0;
}
