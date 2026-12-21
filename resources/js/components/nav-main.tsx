import { Link } from '@inertiajs/react';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuBadge,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import type { NavItem } from '@/types';

export function NavMain({
    items,
    label,
}: {
    items: (NavItem & { badge?: number })[];
    label: string;
}) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel>{label}</SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => (
                    <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                            asChild
                            isActive={isCurrentOrParentUrl(item.href)}
                            tooltip={{ children: item.title }}
                            className="group/nav-item relative isolate before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:origin-center before:scale-y-0 before:rounded-full before:bg-current before:opacity-0 before:transition before:duration-200 before:ease-out after:absolute after:top-1/2 after:left-0 after:-z-10 after:size-8 after:-translate-y-1/2 after:scale-50 after:rounded-full after:bg-sidebar-ring/20 after:opacity-0 after:transition after:duration-300 after:ease-out hover:bg-sidebar-accent hover:before:scale-y-100 hover:before:opacity-60 hover:after:scale-110 hover:after:opacity-100 focus-visible:before:scale-y-100 focus-visible:before:opacity-60 focus-visible:after:scale-110 focus-visible:after:opacity-100 data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground data-[active=true]:before:scale-y-100 data-[active=true]:before:opacity-100 [&>span]:transition-transform [&>span]:duration-200 [&>span]:ease-out hover:[&>span]:translate-x-0.5 focus-visible:[&>span]:translate-x-0.5"
                        >
                            <Link href={item.href} prefetch>
                                {item.icon && <item.icon aria-hidden="true" />}
                                <span>{item.title}</span>
                            </Link>
                        </SidebarMenuButton>
                        {item.badge ? (
                            <SidebarMenuBadge
                                aria-label={`${item.badge} belum dibaca`}
                            >
                                {item.badge}
                            </SidebarMenuBadge>
                        ) : null}
                    </SidebarMenuItem>
                ))}
            </SidebarMenu>
        </SidebarGroup>
    );
}
