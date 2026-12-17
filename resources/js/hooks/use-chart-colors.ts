import { useEffect, useState } from 'react';

type ChartColors = {
    ink: string;
    muted: string;
    soft: string;
    accent: string;
    alert: string;
    grid: string;
    text: string;
};

function read(): ChartColors {
    const style = getComputedStyle(document.documentElement);
    const v = (name: string) => style.getPropertyValue(name).trim();

    return {
        ink: v('--chart-1'),
        muted: v('--chart-2'),
        soft: v('--chart-3'),
        accent: v('--chart-4'),
        alert: v('--chart-5'),
        grid: v('--border'),
        text: v('--muted-foreground'),
    };
}

/** SVG attributes cannot read CSS variables reliably, so resolve them and follow theme changes. */
export function useChartColors(): ChartColors {
    const [colors, setColors] = useState<ChartColors>(read);

    useEffect(() => {
        const observer = new MutationObserver(() => setColors(read()));
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['class'],
        });
        return () => observer.disconnect();
    }, []);

    return colors;
}
