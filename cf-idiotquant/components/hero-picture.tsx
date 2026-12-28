"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useSession } from "next-auth/react";
import { useForge } from "@/app/(screener)/screener/components/useForge";
import { gearedImage } from "@/app/(screener)/screener/land/heroImages";
import type { HeroGear } from "@/app/(screener)/screener/land/heroes";
import { heroStance, type HeroForm } from "@/app/(screener)/screener/land/skills";

export type HeroLook = { form: HeroForm; gear: HeroGear };

const ROOKIE: HeroLook = { form: "rookie", gear: {} };
const never = () => () => {};
const lookKey = (userId: string) => `iq:heroLook:${userId}`;

function savedLook(userId: string) {
  try {
    return window.localStorage.getItem(lookKey(userId));
  } catch {
    return null;
  }
}

function useHeroLook(): HeroLook | null {
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const { forge, failed } = useForge(userId);
  const saved = useSyncExternalStore(never, () => userId ? savedLook(userId) : null, () => null);
  const current = forge && JSON.stringify({ form: heroStance(new Set(forge.lands)).form, gear: forge.gear } satisfies HeroLook);

  useEffect(() => {
    if (!userId || !current) return;
    try {
      window.localStorage.setItem(lookKey(userId), current);
    } catch {
    }
  }, [userId, current]);

  if (status === "loading") return null;
  if (!userId) return ROOKIE;
  const known = current ?? saved;
  return known ? JSON.parse(known) : failed ? ROOKIE : null;
}

export default function HeroPicture({ look: given }: { look?: HeroLook }) {
  const own = useHeroLook(), look = given ?? own;
  if (!look) return null;
  const hat = look.gear.pbr !== undefined || look.gear.roe !== undefined;
  return <img alt="" src={gearedImage(look.form, look.gear)} data-hat={hat || undefined} />;
}
