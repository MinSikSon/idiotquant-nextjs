import { RouteMessages } from "@/i18n/RouteMessages";

export default function BuildLayout({ children }: { children: React.ReactNode }) {
    return <RouteMessages route="build">{children}</RouteMessages>;
}
