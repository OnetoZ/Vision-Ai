import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  DollarSign,
  FileText,
  Search,
  Package,
  Lightbulb,
  FileBarChart,
  Settings,
  ChevronLeft,
  ChevronRight,
  Target,
  LogOut,
  Shield,
  Activity,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';

const navItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
  { icon: Users, label: 'Competitors', path: '/competitors' },
  { icon: Target, label: 'Gap Finder', path: '/gap-finder' },
  { icon: DollarSign, label: 'Pricing Analysis', path: '/pricing' },
  { icon: FileText, label: 'Content Tracker', path: '/content' },
  { icon: Search, label: 'SEO Insights', path: '/seo' },
  { icon: Package, label: 'Products', path: '/products' },
  { icon: Lightbulb, label: 'AI Insights', path: '/insights' },
  { icon: FileBarChart, label: 'Reports', path: '/reports' },
  { icon: Activity, label: 'Site Health', path: '/maintenance' },
];

const Sidebar = () => {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const { signOut, user } = useAuth();

  return (
    <aside
      className={cn(
        'sticky top-0 z-40 h-screen md:h-[calc(100vh-1.5rem)] shrink-0 bg-white/90 dark:bg-[#08070a] border-r border-zinc-200/90 dark:border-white/[0.08] transition-all duration-300 flex flex-col',
        collapsed ? 'w-20' : 'w-56'
      )}
    >
      {/* Logo */}
      <Link to="/" title="View VisionAI Website" className="flex items-center gap-3 px-5 pt-7 pb-5 group">
        <div className={cn(
          'w-7 h-7 rounded-md bg-zinc-100 dark:bg-[#18141e] border border-[#8f6b97]/35 dark:border-[#c8a8ce]/30 flex items-center justify-center shrink-0 transition-transform group-hover:scale-105',
          collapsed && 'mx-auto'
        )}>
          <span className="text-xs font-extrabold text-[#6b4675] dark:text-[#e4cce9]">V</span>
        </div>
        {!collapsed && (
          <span className="text-base font-bold tracking-tight text-zinc-900 dark:text-white group-hover:text-[#6b4675] dark:group-hover:text-[#dfc4e5] transition-colors">
            VisionAI
          </span>
        )}
      </Link>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto scrollbar-thin">
        {navItems.map((item) => {
          const isActive =
            item.path === '/dashboard'
              ? location.pathname === '/dashboard'
              : location.pathname.startsWith(item.path);

          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                'relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 text-zinc-600 dark:text-zinc-400 border border-transparent hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-white/[0.05] hover:border-zinc-300/60 dark:hover:border-white/[0.08]',
                isActive && 'bg-gradient-to-r from-[#c8a8ce]/35 via-[#a683ad]/15 to-zinc-100/90 dark:from-[#c8a8ce]/45 dark:via-[#a683ad]/22 dark:to-[#15111a]/75 text-zinc-950 dark:text-white font-semibold border-[#8f6b97]/35 dark:border-[#c8a8ce]/40 shadow-[0_4px_14px_rgba(143,107,151,0.14)] dark:shadow-[0_0_24px_rgba(200,168,206,0.22),inset_0_1px_0_rgba(255,255,255,0.22)]'
              )}
            >
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-[#7c5286] dark:bg-[#eedcf2] dark:shadow-[0_0_10px_#e4cce9]" />
              )}
              <item.icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-[#6b4675] dark:text-[#f2e2f6]' : 'text-zinc-500 dark:text-zinc-400')} />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* User & Settings */}
      <div className="px-3 py-4 space-y-1">
        <Link
          to="/settings"
          className={cn(
            'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-all text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-white/[0.04]',
            location.pathname === '/settings' && 'bg-gradient-to-r from-[#c8a8ce]/35 via-[#c8a8ce]/15 to-transparent dark:from-[#c8a8ce]/50 dark:via-[#c8a8ce]/20 dark:to-transparent text-zinc-950 dark:text-white font-semibold'
          )}
        >
          <Settings className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Settings</span>}
        </Link>

        {user?.is_admin && (
          <Link
            to="/admin"
            className={cn(
              'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-all text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-200/60 dark:hover:bg-white/[0.04]',
              location.pathname === '/admin' && 'bg-gradient-to-r from-[#c8a8ce]/35 via-[#c8a8ce]/15 to-transparent dark:from-[#c8a8ce]/50 dark:via-[#c8a8ce]/20 dark:to-transparent text-zinc-950 dark:text-white font-semibold'
            )}
          >
            <Shield className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Admin</span>}
          </Link>
        )}

        <button
          onClick={signOut}
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-colors w-full text-zinc-600 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-500/10"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-white/[0.04] w-full justify-center mt-1 transition-colors"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4 shrink-0" />
          ) : (
            <>
              <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
