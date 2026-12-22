import { buildCode, buildTreeView, readBuildCode } from "@/app/(screener)/screener/build";
import { discoveryCode, readDiscoveryCode, type DiscoveryRecipe } from "@/app/(screener)/screener/discovery";
import { mailingPicks, screenerMailingPicks, type MailingLocale } from "@/lib/server/mailingScan";

type Param = string | string[] | undefined;
type Rows = Parameters<typeof screenerMailingPicks>[0];

export function readSharedBuild({ r, b }: { r?: Param; b?: Param }) {
    const star = readDiscoveryCode(typeof r === "string" ? r : null);
    if (star) {
        const code = encodeURIComponent(discoveryCode(star.country, star.recipe));
        return {
            country: star.country, recipe: star.recipe as DiscoveryRecipe | null, trees: null,
            path: `/build?r=${code}`, start: `/screener?r=${code}`,
            picks: (rows: Rows, locale: MailingLocale) => screenerMailingPicks(rows, star.country, star.recipe, locale),
        };
    }
    const mailed = readBuildCode(typeof b === "string" ? b : null);
    if (!mailed) return null;
    return {
        country: mailed.country, recipe: null, trees: buildTreeView(mailed.build),
        path: `/build?b=${buildCode(mailed.country, mailed.build)}`, start: "/screener?mailing=1",
        picks: (rows: Rows, locale: MailingLocale) => mailingPicks(rows, mailed.country, mailed.build, locale),
    };
}
