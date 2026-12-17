"use client";

import type { ReactNode } from "react";
import { useViewAsUser } from "@/lib/viewAsUser";

export default function ViewAsUserSwitch({ user, admin }: { user: ReactNode; admin: ReactNode }) {
    return useViewAsUser() ? user : admin;
}
