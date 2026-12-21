import { Link, usePage } from '@inertiajs/react';
import {
    ArrowLeftRight,
    Bell,
    Database,
    Inbox,
    LayoutDashboard,
    MapPin,
    MessageSquareText,
    Radar,
    RefreshCw,
    ShoppingBasket,
    Table2,
    Tags,
    TriangleAlert,
    Wheat,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { ask, basket, compare, dashboard, signals, sources } from '@/routes';
import admin from '@/routes/admin';
import anomalies from '@/routes/anomalies';
import prices from '@/routes/prices';
import watchlist from '@/routes/watchlist';

// Icons are picked for what each page holds (a table for prices, a pin for regions),
// not for decoration.
export function AppSidebar() {
    const { auth, unreadNotifications } = usePage().props;

    const monitor = [
        { title: 'Ringkasan', href: dashboard(), icon: LayoutDashboard },
        { title: 'Harga harian', href: prices.index(), icon: Table2 },
        { title: 'Bandingkan wilayah', href: compare(), icon: ArrowLeftRight },
        { title: 'Keranjang pangan', href: basket(), icon: ShoppingBasket },
        { title: 'Sinyal dini', href: signals(), icon: Radar },
        { title: 'Anomali', href: anomalies.index(), icon: TriangleAlert },
        { title: 'Tanya data', href: ask(), icon: MessageSquareText },
        {
            title: 'Watchlist',
            href: watchlist.index(),
            icon: Bell,
            badge: unreadNotifications,
        },
        { title: 'Sumber data', href: sources(), icon: Database },
    ];

    const manage = [
        { title: 'Pipeline', href: admin.runs.index(), icon: RefreshCw },
        { title: 'Karantina', href: admin.quarantine.index(), icon: Inbox },
        { title: 'Komoditas', href: admin.commodities.index(), icon: Wheat },
        { title: 'Wilayah', href: admin.regions.index(), icon: MapPin },
        { title: 'Alias wilayah', href: admin.aliases.index(), icon: Tags },
    ];

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link
                                href={dashboard()}
                                prefetch
                                aria-label="NusaPulse, ke ringkasan"
                                className="group-data-[collapsible=icon]:justify-center"
                            >
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent className="gap-4">
                <NavMain items={monitor} label="Pantau" />
                {auth.isAdmin && (
                    <NavMain items={manage} label="Kelola (admin)" />
                )}
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
