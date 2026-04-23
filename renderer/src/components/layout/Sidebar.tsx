'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { LayoutDashboard, Library, Settings, ChevronRight, Zap } from 'lucide-react';

const navItems = [
  { href: '/',         icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/scripts',  icon: Library,         label: 'Script Library' },
  { href: '/settings', icon: Settings,        label: 'Settings' },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-14 flex-col items-center gap-1 border-r border-border/50 bg-card/40 py-3 hover:w-48 transition-all duration-200 overflow-hidden group">
      <div className="mb-4 flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 shrink-0">
        <Zap className="h-4 w-4 text-primary" />
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 w-full px-2">
        {navItems.map(({ href, icon: Icon, label }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex h-9 items-center gap-2.5 rounded-md px-2 text-sm transition-colors whitespace-nowrap',
                active
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-150">{label}</span>
              {active && <ChevronRight className="ml-auto h-3 w-3 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
