import { ResearchPreviewGate } from "@/components/research-preview-gate";
import CompareScreen from "./CompareScreen";

export default async function Page({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    return <ResearchPreviewGate mode="compare" searchParams={searchParams}><CompareScreen /></ResearchPreviewGate>;
}
