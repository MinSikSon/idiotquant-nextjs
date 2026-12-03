import { ResearchPreviewGate } from "@/components/research-preview-gate";
import AnalyzeScreen from "./AnalyzeScreen";
import AnalyzeSearchEntry from "./components/AnalyzeSearchEntry";

export default async function Page({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const params = await searchParams;
    const ticker = Array.isArray(params.ticker) ? params.ticker[0] : params.ticker;

    return <ResearchPreviewGate mode="analyze" searchParams={searchParams}>
        {ticker ? <AnalyzeScreen /> : <AnalyzeSearchEntry />}
    </ResearchPreviewGate>;
}
