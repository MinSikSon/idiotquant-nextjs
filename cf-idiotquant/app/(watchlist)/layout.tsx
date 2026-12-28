import { RouteMessages } from "@/i18n/RouteMessages";

export default function WatchlistLayout({ children }: { children: React.ReactNode }) {
    return <RouteMessages route="watchlist">{children}</RouteMessages>;
}
