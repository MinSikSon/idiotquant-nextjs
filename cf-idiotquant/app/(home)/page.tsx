import { Suspense } from "react";
import { auth } from "@/auth";
import MailingOnboarding from "../(profile)/mailing/onboarding/MailingOnboarding";
import HomeMarketIndicators, { MarketTicker } from "./HomeMarketIndicators";

export const runtime = "edge";

export default async function HomePage() {
    const session = await auth();
    return (
        <MailingOnboarding
            home
            signedIn={Boolean(session?.user)}
            email={session?.user?.email ?? null}
            marketIndicators={
                <Suspense fallback={<MarketTicker pending />}>
                    <HomeMarketIndicators />
                </Suspense>
            }
        />
    );
}
