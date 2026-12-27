import { useSyncExternalStore } from 'react';

const WIDE = '(min-width: 1280px), (min-width: 1024px) and (orientation: landscape)';

const subscribe = (onChange: () => void) => {
    const query = window.matchMedia(WIDE);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
};

export const useWideScreen = () => useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches, () => false);
