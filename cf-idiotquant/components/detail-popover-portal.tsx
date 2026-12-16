'use client';

import * as Popover from '@radix-ui/react-popover';
import { createContext, useContext, type ReactNode } from 'react';

export const DetailPortalContainer = createContext<HTMLElement | null>(null);

export function DetailPopoverPortal({ children }: { children: ReactNode }) {
  const container = useContext(DetailPortalContainer);
  return <Popover.Portal container={container ?? undefined}>{children}</Popover.Portal>;
}
