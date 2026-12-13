import { cookies } from "next/headers";
import { auth } from "@/auth";
import { localeCookie } from "@/i18n/locales";
import { SKILLS, activeBuild, buildSetting, buildVariants, maxLevel, readBuildSetting, withAppliedLevel, withLevel } from "@/app/(screener)/screener/build";
import { filterMailingScan, isMailingLocale, latestScanDate, loadMailingScan, mailingPicks } from "@/lib/server/mailingScan";

export const runtime = "edge";
const privateHeaders = { "Cache-Control": "private, no-store" };

/** 메일 신청 화면의 빌드 미리보기. 고른 빌드의 상위 종목과, 화면이 물을 수 있는 빌드(트리별 단계·스킬 레벨별)의 종목 수를 한 번에 돌려준다. */
export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const country = searchParams.get("country");
    const setting = readBuildSetting(searchParams.get("build") ?? "");
    if ((country !== "KR" && country !== "US") || !setting) {
        return Response.json({ error: true }, { status: 400, headers: privateHeaders });
    }

    // 로그인 전에도 /mailing 에서 빌드를 찍어 본다. 공유 빌드 화면(/build)과 같은 이름으로 스캔을 읽는다.
    const userId = (await auth())?.user?.id ?? "member-mailing";
    if (!process.env.NEXT_PUBLIC_API_URL) return Response.json({ error: true }, { status: 503, headers: privateHeaders });
    try {
        const rows = await loadMailingScan(country, userId);
        const { build, applied } = setting;
        // 낮추거나 꺼 둔 스킬은 어느 빌드에서든 그 적용 레벨로 센다. 화면이 같은 설정 문자열로 찾도록 그것을 키로 쓴다.
        // 낮춘 스킬의 레벨 줄은 그 레벨로 적용했을 때의 수를 보이므로, 그 스킬만 찍은 레벨 그대로 둔 설정도 센다.
        const settings = [
            ...buildVariants(build).map(variant => ({ variant, applied })),
            ...SKILLS.filter(skill => applied[skill.id] !== undefined).flatMap(skill => Array.from({ length: maxLevel(skill) }, (_, index) => {
                const variant = withLevel(build, skill.id, index + 1);
                return { variant, applied: withAppliedLevel(variant, applied, skill.id, index + 1) };
            })),
        ];
        const counts = Object.fromEntries(settings.map(({ variant, applied }) =>
            [buildSetting(variant, applied), filterMailingScan(rows, country, activeBuild(variant, applied)).length]));
        const saved = (await cookies()).get(localeCookie)?.value;
        return Response.json({ ...mailingPicks(rows, country, build, isMailingLocale(saved) ? saved : "ko", applied), counts, scanDate: latestScanDate(rows) }, { headers: privateHeaders });
    } catch {
        return Response.json({ error: true }, { status: 502, headers: privateHeaders });
    }
}
