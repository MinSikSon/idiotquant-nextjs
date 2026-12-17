"use client";


import { Component, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import { clear } from "@/lib/rogue/storage";

interface Props {
    children: ReactNode;
}

interface State {
    error: Error | null;
}

function Say({ k }: { k: "boundary.title" | "boundary.body" | "boundary.reset" }) {
    return useTranslations("gameUi")(k);
}

export default class GameBoundary extends Component<Props, State> {
    state: State = { error: null };

    static getDerivedStateFromError(error: Error): State {
        return { error };
    }

    componentDidCatch(error: Error) {
        console.error("[rogue] 판이 터졌다:", error);
    }

    private restart = () => {
        clear();
        window.location.reload();
    };

    render() {
        if (!this.state.error) return this.props.children;

        return (
            <div className="grid h-full w-full place-items-center bg-[var(--rg-bg)] p-4">
                <div className="max-w-[420px] border border-[var(--rg-line)] bg-[var(--rg-panel)] p-4 font-[family-name:var(--font-plex-mono)] text-[13px] text-[var(--rg-text)]">
                    <p className="mb-2 text-[var(--rg-strong)]"><Say k="boundary.title" /></p>
                    <p className="mb-3 text-[var(--rg-muted)]">
                        <Say k="boundary.body" />
                    </p>
                    <button
                        type="button"
                        onClick={this.restart}
                        className="rounded-[2px] border border-[var(--rg-line)] px-3 py-1 text-[var(--rg-strong)] hover:bg-[var(--rg-raised)]"
                    >
                        <Say k="boundary.reset" />
                    </button>
                    <pre className="mt-3 max-h-24 overflow-auto whitespace-pre-wrap text-[11px] text-[var(--rg-ghost)]">
                        {this.state.error.message}
                    </pre>
                </div>
            </div>
        );
    }
}
