import { cookies } from "next/headers";
import { auth } from "@/auth";
import { localeCookie } from "@/i18n/locales";
import { SKILLS, activeBuild, buildSetting, buildVariants, maxLevel, readBuildSetting, withAppliedLevel, withLevel } from "@/app/(screener)/screener/build";
import { filterMailingScan, isMailingLocale, latestScanDate, loadMailingScan, mailingPicks } from "@/lib/server/mailingScan";

export const runtime = "edge";
const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const country = searchParams.get("country");
    const setting = readBuildSetting(searchParams.get("build") ?? "");
    if ((country !== "KR" && country !== "US") || !setting) {
        return Response.json({ error: true }, { status: 400, headers: privateHeaders });
    }

    const userId = (await auth())?.user?.id ?? "member-mailing";
    if (!process.env.NEXT_PUBLIC_API_URL) return Response.json({ error: true }, { status: 503, headers: privateHeaders });
    try {
        const rows = await loadMailingScan(country, userId);
        const { build, applied } = setting;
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
