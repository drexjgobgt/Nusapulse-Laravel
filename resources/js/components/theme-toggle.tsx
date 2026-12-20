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
            className="size-9 text-muted-foreground hover:text-foreground"
        >
            {dark ? <Sun /> : <Moon />}
        </Button>
    );
}
