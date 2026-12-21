import type { CollectionStrategy } from './discovery';

const links = {
    "ncav": "https://www.ivey.uwo.ca/media/3775553/testing_benjamin_grahams_net_current_asset_value_strategy_in_london.pdf",
    "pbr": "https://doi.org/10.1111/j.1540-6261.1992.tb04398.x",
    "per": "https://ww.e-m-h.org/Basu1977.pdf",
    "srim": "https://www.yes24.com/product/goods/86017987",
    "graham": "https://www.grahamvalue.com/quick-reference",
    "magic": "https://images.forbes.com/media/pdfs/2010/04/Joel_Greenblatt_Briefing_Book.pdf",
    "quality": "https://www.msci.com/eqb/methodology/meth_docs/MSCI_Quality_Indexes_Meth_Aug14.pdf"
};

export const collectionSources = {
    near_ncav: { kind: 'adapted', url: links.ncav },
    ncav: { kind: 'adapted', url: links.ncav },
    low_pbr: { kind: 'research', url: links.pbr },
    low_per: { kind: 'research', url: links.per },
    s_rim: { kind: 'adapted', url: links.srim },
    graham_number: { kind: 'adapted', url: links.graham },
    magic_formula: { kind: 'adapted', url: links.magic },
    quality_value: { kind: 'research', url: links.quality },
    balanced_value: { kind: 'custom', url: links.graham },
    graham_net_net: { kind: 'adapted', url: links.ncav },
    extreme_value: { kind: 'custom', url: links.graham },
    contrarian_value: { kind: 'custom', url: null },
    profitable_bottom: { kind: 'custom', url: null },
    cash_quality: { kind: 'custom', url: links.quality },
    high_return_value: { kind: 'custom', url: links.magic },
    asset_quality: { kind: 'custom', url: links.quality },
    defensive_value: { kind: 'custom', url: links.graham },
    margin_of_safety: { kind: 'custom', url: links.graham },
} satisfies Record<CollectionStrategy, { kind: 'adapted' | 'research' | 'custom'; url: string | null }>;
