import { buildingStage, landFamily, type LandFamily } from './buildings';
import type { LandId, StarNodeId } from './grid';
import { hash, hex, noise, shade, type Color } from './pixels';

export type Terrain = 'grass' | 'lava' | 'desert' | 'snow' | 'swamp' | 'waste' | 'dirt' | 'beach';
export type Biome = 'meadow' | 'maple' | 'wheat' | 'ash' | 'lava' | 'magma' | 'dune' | 'oasis' | 'mesa' | 'taiga' | 'snow' | 'glacier'
    | 'reed' | 'swamp' | 'gloom' | 'waste' | 'canyon' | 'coast' | 'furrow' | 'bamboo' | 'blossom' | 'beach';
type Growth = readonly [Biome, Biome, Biome];
type Pool = { size: number; from: number; deep: Color; light: Color; rim: Color };
type Spot = { x: number; y: number; grain: number; roll: number; wobble: number; plain: Color; ground: readonly Color[] };
type Land = { terrain: Terrain; ground: readonly Color[]; hill: Color; pool?: Pool; texture?: (spot: Spot) => Color };

const colors = (...values: string[]) => values.map(hex);
const pool = (size: number, from: number, deep: string, light: string, rim: string): Pool => ({ size, from, deep: hex(deep), light: hex(light), rim: hex(rim) });
const patches = (size: number, seed: number, scatter: number, from: number) => ({ x, y, grain, roll, plain, ground }: Spot) =>
    shade(noise(x / size, y / size, seed) + grain * scatter > from ? ground[3] : plain, roll);
const cracks = (width: number) => ({ x, y, grain, roll, plain, ground }: Spot) =>
    Math.abs(noise(x / 6, y / 6, 8) - .5) < width ? shade(ground[3], grain * .3 - .1) : shade(plain, roll);
const strata = ({ y, grain, roll, wobble, ground }: Spot) =>
    shade(ground[[0, 1, 3, 2][Math.floor((y + wobble * 1.8) / 4) % 4]], roll * .5 + (grain - .5) * .1);

const STUBBLE = hex('#a08a2c');
const DUNE_SHADE = hex('#b98d49');
const CREVASSE = hex('#4b8fc4');
const FURROW = 6;
const WHEAT_ROW = 7;
const RIPPLE = 9;

export const BIOMES: Record<Biome, Land> = {
    meadow: { terrain: 'grass', ground: colors('#1f7a24', '#2a8c2c', '#37a035', '#176420'), hill: hex('#2f9133') },
    maple: { terrain: 'grass', ground: colors('#8a6a2c', '#a3762c', '#75591f', '#d0702a'), hill: hex('#8c6b34'), texture: patches(5, 52, .3, .8) },
    wheat: {
        terrain: 'grass', ground: colors('#d8aa3c', '#e9c357', '#c4932e', '#f4d878'), hill: hex('#9a8a3c'),
        texture: ({ x, y, roll, wobble, plain, ground }) => {
            const row = Math.floor(y + wobble * .35) % WHEAT_ROW;
            return row === 0 ? shade(STUBBLE, roll) : shade(row === 1 ? ground[3] : plain, roll * .6 + (hash(x, row, 61) - .5) * .3);
        },
    },
    ash: { terrain: 'lava', ground: colors('#3d3837', '#494341', '#312d2c', '#c24a1c'), hill: hex('#57504d'), texture: cracks(.011) },
    lava: { terrain: 'lava', ground: colors('#4a2c26', '#5a342b', '#3a221f', '#d8551c'), hill: hex('#6b4a42'), texture: cracks(.035) },
    magma: { terrain: 'lava', ground: colors('#33201d', '#3f2723', '#281917', '#ff8a1e'), hill: hex('#4a2f2a'), pool: pool(10, .56, '#e8571a', '#ffc13a', '#120b0a') },
    dune: {
        terrain: 'desert', ground: colors('#d3a95f', '#dfb970', '#c79a50', '#ecca85'), hill: hex('#c08f4e'),
        texture: ({ x, y, roll, wobble, plain, ground }) => {
            const ripple = (y + Math.sin(x / 6 + wobble / 3) * 2.4 + wobble + RIPPLE) % RIPPLE;
            return ripple < 1.2 ? shade(ground[3], roll * .5 + .15) : shade(ripple < 2.6 ? DUNE_SHADE : plain, roll * .5);
        },
    },
    oasis: { terrain: 'desert', ground: colors('#d9b56c', '#e4c47e', '#c9a55c', '#efd394'), hill: hex('#c79a58'), pool: pool(12, .55, '#2f9fb8', '#7fdbe0', '#5c9a45') },
    mesa: { terrain: 'desert', ground: colors('#c9793f', '#d98b4c', '#b3672f', '#eba566'), hill: hex('#c46f3a'), texture: strata },
    taiga: { terrain: 'snow', ground: colors('#52705a', '#5d7d64', '#46624e', '#dce8f2'), hill: hex('#70867a'), texture: patches(8, 51, 0, .56) },
    snow: { terrain: 'snow', ground: colors('#cfdcec', '#e2ebf6', '#b9cae0', '#f5f9ff'), hill: hex('#dfe8f4') },
    glacier: {
        terrain: 'snow', ground: colors('#8fc3e4', '#a8d5f0', '#78b0d6', '#d4effc'), hill: hex('#a4d2ee'), pool: pool(12, .64, '#3a7fb8', '#6fb4e0', '#eefaff'),
        texture: ({ x, y, roll, plain, ground }) => {
            const crevasse = Math.abs(noise(x / 9 + y / 14, y / 8, 41) - .5);
            return crevasse < .025 ? CREVASSE : crevasse < .05 ? ground[3] : shade(plain, roll * .8);
        },
    },
    reed: { terrain: 'swamp', ground: colors('#6f8a48', '#7d9852', '#5f783d', '#a9b866'), hill: hex('#6b8046'), pool: pool(11, .6, '#4d8f9a', '#8cc4c4', '#4c6433') },
    swamp: { terrain: 'swamp', ground: colors('#3f5f58', '#4b7065', '#34504c', '#5d8a72'), hill: hex('#4f7a5e'), pool: pool(10, .56, '#26423f', '#5c8a70', '#2a3f38') },
    gloom: { terrain: 'swamp', ground: colors('#4c4066', '#584a75', '#3f3556', '#8a6fb4'), hill: hex('#5c4d7c'), pool: pool(10, .6, '#7fd65a', '#c9f58a', '#2b2340') },
    waste: { terrain: 'waste', ground: colors('#b2502c', '#c25f36', '#9d4325', '#d5774a'), hill: hex('#a9512f') },
    canyon: { terrain: 'waste', ground: colors('#b45a34', '#c97146', '#9a4629', '#e39560'), hill: hex('#b3582f'), texture: strata },
    coast: { terrain: 'beach', ground: colors('#8d8f94', '#9ea0a5', '#7a7c82', '#c4c6c9'), hill: hex('#85888e'), pool: pool(10, .52, '#2b86a8', '#9fe0ea', '#e4e2d6') },
    furrow: {
        terrain: 'dirt', ground: colors('#7c4a22', '#8d572b', '#6b3e1b', '#9d6636'), hill: hex('#8f6136'),
        texture: ({ x, y, roll, wobble, plain, ground }) => {
            const row = Math.floor(y + x * .25 + wobble * .4) % FURROW;
            return row === 0 ? shade(ground[2], roll * .7 - .22) : shade(row === 3 ? ground[3] : plain, roll * .7);
        },
    },
    bamboo: { terrain: 'grass', ground: colors('#4f7030', '#5b7f38', '#436127', '#86a550'), hill: hex('#5c7a3a') },
    blossom: { terrain: 'grass', ground: colors('#6f9a4e', '#7ca958', '#608944', '#f3b4c8'), hill: hex('#75984f'), texture: patches(6, 53, .25, .74) },
    beach: { terrain: 'beach', ground: colors('#cdbb93', '#dccca6', '#bba67c', '#eadcb9'), hill: hex('#a98f63') },
};

const FAMILY_BIOMES: Partial<Record<LandFamily, Biome | Growth>> = {
    root: 'meadow', profit: 'meadow', graham: 'ash', cash: 'oasis', tax: 'oasis', key: 'furrow',
    pbr: ['ash', 'lava', 'magma'], per: ['meadow', 'maple', 'wheat'], ncav: ['furrow', 'bamboo', 'blossom'], roe: ['dune', 'oasis', 'mesa'],
    mktcap: ['taiga', 'snow', 'glacier'], liquid: ['reed', 'swamp', 'gloom'], w52: ['waste', 'canyon', 'coast'],
};

export function biomeOf(id: LandId): Biome {
    const biome = FAMILY_BIOMES[landFamily(id)] ?? 'beach';
    return typeof biome === 'string' ? biome : biome[buildingStage(id as StarNodeId)];
}
export const terrainOf = (id: LandId): Terrain => BIOMES[biomeOf(id)].terrain;

const POOL_CLEARANCE = 13;
const POOL_SHORE = 19;
const POOL_RIM = .035;
const POOL_GLINT = .28;

export function groundColor(biome: Biome, x: number, y: number, fromCenter: number): Color {
    const { ground, pool: water, texture } = BIOMES[biome], grain = hash(x, y, 3);
    if (water && fromCenter > POOL_CLEARANCE) {
        const depth = noise(x / water.size, y / water.size * 1.35, 21) + Math.min(0, (fromCenter - POOL_SHORE) * .02) - water.from;
        if (depth > POOL_GLINT || depth > POOL_RIM && y % 4 === 0 && grain > .45) return water.light;
        if (depth > POOL_RIM) return shade(water.deep, depth * .5 + (grain - .5) * .06);
        if (depth > 0) return water.rim;
    }
    const plain = ground[grain < .5 ? 0 : grain < .78 ? 1 : 2], roll = (noise(x / 7, y / 7, 4) - .5) * .34;
    return texture ? texture({ x, y, grain, roll, wobble: noise(x / 11, y / 11, 31) * 12, plain, ground }) : shade(plain, roll + (grain > .93 ? .14 : 0));
}
