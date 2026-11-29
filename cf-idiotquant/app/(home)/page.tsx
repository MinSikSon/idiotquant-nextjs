import { auth } from "@/auth";
import MailingOnboarding from "../(profile)/mailing/onboarding/MailingOnboarding";

export const runtime = "edge";

export default async function HomePage() {
    const session = await auth();
    return <MailingOnboarding home signedIn={Boolean(session?.user)} email={session?.user?.email ?? null} />;
}
