"use client";

import { useTheme } from "@/lib/themePreference";
import { Theme } from "@radix-ui/themes";

export function ThemeProviderClient({ children }: { children: React.ReactNode }) {
    const theme = useTheme();

    return (
        <Theme
            appearance={theme}
            accentColor="iris"
            grayColor="gray"
            panelBackground="solid"
            scaling="100%"
            radius="small"
            className="w-full"
        >
            {children}
        </Theme>
    );
}