"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export default function HeaderSlot({ children }: { children: ReactNode }) {
    const [target, setTarget] = useState<Element | null>(null);
    useEffect(() => setTarget(document.querySelector("[data-navigation-ticker]")), []);
    return target && createPortal(children, target);
}
