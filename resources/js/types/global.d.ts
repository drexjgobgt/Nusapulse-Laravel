import type { Auth } from '@/types/auth';
import type { Freshness } from '@/types/nusapulse';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth & { isAdmin: boolean };
            unreadNotifications: number;
            freshness: Freshness;
            sidebarOpen: boolean;
            [key: string]: unknown;
        };
    }
}
