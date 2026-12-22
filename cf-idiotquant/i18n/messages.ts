import type messages from '../messages/ko.json';

export type NavMessage = Exclude<keyof typeof messages.nav, 'board'>;

declare module 'next-intl' {
    interface AppConfig {
        Messages: typeof messages;
    }
}
