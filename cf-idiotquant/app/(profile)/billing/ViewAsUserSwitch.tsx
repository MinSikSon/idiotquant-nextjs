"use client";

import type { ReactNode } from "react";
import { useViewAsUser } from "@/lib/viewAsUser";

/** 관리자가 일반 사용자 화면 보기를 켜면 일반 회원이 보는 화면을 보여 준다. 권한은 바꾸지 않는다. */
export default function ViewAsUserSwitch({ user, admin }: { user: ReactNode; admin: ReactNode }) {
    return useViewAsUser() ? user : admin;
}
