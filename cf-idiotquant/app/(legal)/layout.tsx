import { RouteMessages } from "@/i18n/RouteMessages";
import { LegalShell } from "./LegalShell";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
    return <RouteMessages route="legal"><LegalShell>{children}</LegalShell></RouteMessages>;
}
