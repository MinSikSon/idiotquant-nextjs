"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BuildSky } from "@/app/(screener)/screener/components/BuildSky";
import { useRecipeText } from "@/app/(screener)/screener/components/useRecipeText";
import { readDiscoveryCode, recipePoints } from "@/app/(screener)/screener/discovery";
import { fetchSavedScreenerBuild } from "@/app/(screener)/screener/savedBuild";
import { selectLikedList, selectLikesState, type LikedStockItem } from "@/lib/features/stockLikes/stockLikesSlice";
import { useLoadWatchlist } from "@/lib/features/stockLikes/useLoadWatchlist";
import { useAppSelector } from "@/lib/hooks";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { krStockCode, krStockDisplayName } from "@/lib/utils/krStockNames";
import styles from "./menu-board.module.css";

type SavedRecipe = NonNullable<ReturnType<typeof readDiscoveryCode>>;

const WATCHLIST_ROWS = 3;

const loadSavedRecipe = async (signal: AbortSignal) => {
  const saved = await fetchSavedScreenerBuild(signal);
  return saved?.build ? readDiscoveryCode(saved.build.code) : null;
};

function RecipeSummary({ country, recipe }: SavedRecipe) {
  const t = useTranslations("nav.board");
  const { name } = useRecipeText(country, recipe);
  return <>
    <span className={styles.buildText}>
      <small className="line-clamp-2">{name}</small>
      <span className={styles.figure}>{t.rich("points", { count: recipePoints(recipe), n: chunks => <b>{chunks}</b> })}</span>
    </span>
    <BuildSky className={styles.sky} recipe={recipe} width={140} height={104} dot={5} />
  </>;
}

export function MenuBuildStatus() {
  const t = useTranslations("nav.board");
  const { result } = useClientQuery(loadSavedRecipe);
  if (!result) return null;
  return result.data ? <RecipeSummary {...result.data} /> : <small className={styles.hint}>{t("buildHint")}</small>;
}

function WatchlistRow({ item }: { item: LikedStockItem }) {
  const locale = useLocale();
  const name = item.stock_name || item.ticker;
  const label = item.is_us ? item.ticker : krStockDisplayName(krStockCode(item.ticker) ?? item.ticker, name, locale);
  const price = item.scan_date && item.last_price ? item.last_price : null;
  return <span className={styles.stock}>
    <span className="truncate">{label}</span>
    <b>{price === null ? "–" : `${item.is_us ? "$" : "₩"}${price.toLocaleString(locale, { minimumFractionDigits: item.is_us ? 2 : 0, maximumFractionDigits: item.is_us ? 2 : 0 })}`}</b>
  </span>;
}

export function MenuWatchlistStatus() {
  const t = useTranslations("nav.board");
  const items = useAppSelector(selectLikedList);
  const state = useAppSelector(selectLikesState);
  const [needsLoad] = useState(state === "init" || state === "rejected");
  useLoadWatchlist(needsLoad);
  if (items.length) return <>
    <small>{t("watchlistCaption", { count: items.length })}</small>
    {items.slice(0, WATCHLIST_ROWS).map(item => <WatchlistRow key={`${item.is_us}:${item.ticker}`} item={item} />)}
  </>;
  if (state === "rejected") return <small>{t("watchlistFailed")}</small>;
  if (state === "fulfilled") return <small>{t("watchlistEmpty")}</small>;
  return null;
}
