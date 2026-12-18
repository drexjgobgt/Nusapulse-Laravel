import type { SVGAttributes } from 'react';

/** NusaPulse mark: a pulse trace inside a circle, same as the favicon. */
export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            focusable="false"
            {...props}
        >
            <circle cx="32" cy="32" r="32" fill="currentColor" />
            <path
                d="M9 33h14l3-7 4 15 4-8h21"
                fill="none"
                stroke="var(--logo-trace, #e9ecdf)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}
