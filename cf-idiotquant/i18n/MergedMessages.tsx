"use client";

import { NextIntlClientProvider, useLocale, useMessages } from 'next-intl';
import { useMemo, type ReactNode } from 'react';
import { mergeMessages } from './client-messages';

export function MergedMessages({ messages, children }: { messages: object; children: ReactNode }) {
    const parent = useMessages();
    const locale = useLocale();
    const merged = useMemo(() => mergeMessages(parent, messages), [parent, messages]);
    return <NextIntlClientProvider locale={locale} messages={merged}>{children}</NextIntlClientProvider>;
}
