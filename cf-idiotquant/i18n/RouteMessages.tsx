import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';
import { pickMessages, routeNamespaces, type MessageRoute } from './client-messages';
import { MergedMessages } from './MergedMessages';

export async function RouteMessages({ route, children }: { route: MessageRoute; children: ReactNode }) {
    return <MergedMessages messages={pickMessages(await getMessages(), routeNamespaces[route])}>{children}</MergedMessages>;
}
