"use client";

import { NextIntlClientProvider } from 'next-intl';
import type { ComponentProps } from 'react';

export function ShellMessages(props: ComponentProps<typeof NextIntlClientProvider>) {
    return <NextIntlClientProvider {...props} />;
}
