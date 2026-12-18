import { auth } from "@/auth";
import { readDiscoveryCode } from "@/app/(screener)/screener/discovery";
import { trialPoints, trialScan, withinTrialPoints } from "@/app/(screener)/screener/trial";
import { latestScanDate, loadMailingScan } from "@/lib/server/mailingScan";
import { attendanceXp } from "@/lib/server/attendance";
import { attendanceLevel } from "@/lib/attendance";

export const runtime = "edge";
const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
    const shared = readDiscoveryCode(new URL(request.url).searchParams.get("r"));
    if (!shared) return Response.json({ error: true }, { status: 400, headers: privateHeaders });
    const userId = (await auth())?.user?.id;
    const signedIn = !!userId;
    const bonus = userId ? attendanceLevel(await attendanceXp(userId)).points : 0;
    if (!withinTrialPoints(shared.recipe, signedIn, bonus)) {
        return Response.json({ error: true, points: trialPoints(signedIn) + bonus }, { status: 403, headers: privateHeaders });
    }
    try {
        const rows = await loadMailingScan(shared.country, "member-mailing");
        return Response.json({ ...trialScan(rows, shared.country, shared.recipe), scanDate: latestScanDate(rows) }, { headers: privateHeaders });
    } catch {
        return Response.json({ error: true }, { status: 502, headers: privateHeaders });
    }
}
