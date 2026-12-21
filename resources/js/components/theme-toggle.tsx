import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';

/** One-tap light/dark switch for the top bar; the full Terang/Gelap/Sistem control lives in Pengaturan. */
export function ThemeToggle() {
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const dark = resolvedAppearance === 'dark';
    const nextLabel = dark ? 'terang' : 'gelap';

    return (
        <Button
            variant="ghost"
            size="icon"
            onClick={() => updateAppearance(dark ? 'light' : 'dark')}
            aria-label={`Ganti ke tema ${nextLabel}`}
            title={`Ganti ke tema ${nextLabel}`}
            className="size-9 text-muted-foreground transition-transform duration-200 hover:text-foreground active:scale-95 [&_svg]:transition-transform [&_svg]:duration-300 [&_svg]:ease-[cubic-bezier(.34,1.56,.64,1)] hover:[&_svg]:scale-110 hover:[&_svg]:rotate-[25deg]"
        >
            {dark ? <Sun /> : <Moon />}
        </Button>
    );
}
