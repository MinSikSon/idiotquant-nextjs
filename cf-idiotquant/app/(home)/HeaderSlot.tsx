"use client";

import type { ReactNode } from "react";
import { useMobilePageHeader } from "@/components/mobile-page-header";
import { createPortal } from "react-dom";

export default function HeaderSlot({ children }: { children: ReactNode }) {
    const target = useMobilePageHeader()?.tickerTarget;
    return target && createPortal(children, target);
}
