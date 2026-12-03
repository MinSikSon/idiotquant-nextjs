import type { Metadata } from "next";
import WatchlistScreen from "./WatchlistScreen";

export const metadata: Metadata = {
    title: "내 관심종목",
    robots: { index: false, follow: false },
};

export default function WatchlistPage() {
    return <WatchlistScreen />;
}
