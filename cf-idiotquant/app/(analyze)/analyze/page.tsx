import { ResearchPreviewGate } from "@/components/research-preview-gate";
import AnalyzeScreen from "./AnalyzeScreen";

export default async function Page({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    return <ResearchPreviewGate mode="analyze" searchParams={searchParams}><AnalyzeScreen /></ResearchPreviewGate>;
}
