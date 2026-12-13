import { applyDiscovery, discoveryCode, discoverySteps, readDiscoveryCode, topDiscovery, TRIAL_PICKS } from "@/app/(screener)/screener/discovery";
import { latestScanDate, loadMailingScan } from "@/lib/server/mailingScan";

export const runtime = "edge";
const privateHeaders = { "Cache-Control": "private, no-store" };

/** 체험 모드의 투자 빌드. 화면은 리서치 권한이 없으면 전체 스캔을 받지 못하므로, 빌드의 종목 수와 상위 종목만 돌려준다.
 *  counts 는 빌드와 그 단계별 빌드의 종목 수를 빌드 코드로 찾게 둔다. 화면의 하단 바와 단계 표가 쓴다. */
export async function GET(request: Request) {
    const shared = readDiscoveryCode(new URL(request.url).searchParams.get("r"));
    if (!shared) return Response.json({ error: true }, { status: 400, headers: privateHeaders });
    try {
        // 공유 빌드 화면(/build)·메일 미리보기와 같은 이름으로 스캔을 읽는다.
        const rows = await loadMailingScan(shared.country, "member-mailing");
        const { country, recipe } = shared;
        const { total, ranked } = topDiscovery(rows, country, recipe);
        const counts = Object.fromEntries(discoverySteps(recipe).map(step =>
            [discoveryCode(country, step.recipe), applyDiscovery(rows, country, step.recipe).length]));
        counts[discoveryCode(country, recipe)] = total;
        return Response.json({ total, counts, rows: ranked.slice(0, TRIAL_PICKS).map(entry => entry.row), scanDate: latestScanDate(rows) }, { headers: privateHeaders });
    } catch {
        return Response.json({ error: true }, { status: 502, headers: privateHeaders });
    }
}
