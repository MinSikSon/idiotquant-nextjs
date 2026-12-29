import { Suspense } from "react";
import { auth } from "@/auth";
import LandWelcome from "./LandWelcome";
import HomeMarketIndicators, { MarketTicker } from "./HomeMarketIndicators";

export const runtime = "edge";

export default async function HomePage() {
    const session = await auth();
    return (
        <LandWelcome
            accountId={session?.user?.id}
            marketIndicators={
                <Suspense fallback={<MarketTicker pending />}>
                    <HomeMarketIndicators />
                </Suspense>
            }
        />
    );
}
