import { ResearchPreviewGate } from "@/components/research-preview-gate";
import ScreenerScreen from "./ScreenerScreen";

export default async function Page({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    return <ResearchPreviewGate mode="screener" searchParams={searchParams}><ScreenerScreen /></ResearchPreviewGate>;
}
