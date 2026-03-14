import React from 'react';
import { Link, useLocation } from 'wouter';
import { LayoutDashboard, GitBranch, TrendingUp, BarChart3, Bot, Clock, CloudRain, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/routes', icon: GitBranch, label: 'Routes' },
  { href: '/market', icon: TrendingUp, label: 'Market Pulse' },
  { href: '/scenarios', icon: BarChart3, label: 'Scenarios' },
  { href: '/optimizer', icon: Sparkles, label: 'Crop Optimizer' },
  { href: '/weather', icon: CloudRain, label: 'Weather Impact' },
  { href: '/history', icon: Clock, label: 'Decision History' },
  { href: '/advisor', icon: Bot, label: 'AI Advisor' },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Slim icon nav */}
      <nav className="w-14 shrink-0 flex flex-col items-center py-4 gap-1 bg-card border-r border-border z-50">
        {/* Logo */}
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-emerald-500 flex items-center justify-center mb-3 shrink-0">
          <span className="text-white text-base">🌾</span>
        </div>

        {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
          const active = href === '/' ? location === '/' : location.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              title={label}
              className={cn(
                "relative group w-10 h-10 rounded-xl flex items-center justify-center transition-all",
                active
                  ? "bg-primary text-white shadow-lg shadow-primary/30"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
            >
              <Icon className="w-[18px] h-[18px]" />
              <span className="absolute left-full ml-2 px-2 py-1 rounded-md bg-popover border border-border text-xs font-medium text-foreground whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity shadow-md z-50">
                {label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Page content */}
      <div className="flex-1 overflow-hidden">
        {children}
      </div>
    </div>
  );
}
