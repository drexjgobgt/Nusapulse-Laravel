import AppLogoIcon from '@/components/app-logo-icon';

export default function AppLogo() {
    return (
        <>
            <AppLogoIcon className="size-8 shrink-0 text-sidebar-primary [--logo-trace:var(--sidebar)]" />
            <div className="ml-1 grid flex-1 text-left group-data-[collapsible=icon]:hidden">
                <span className="truncate text-base leading-tight font-semibold tracking-tight">
                    NusaPulse
                </span>
                <span className="truncate text-xs text-muted-foreground">
                    Monitor harga pangan
                </span>
            </div>
        </>
    );
}
