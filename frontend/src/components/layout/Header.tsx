import React, { useState } from 'react';
import { Bell, Search, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuthContext } from '@/lib/auth';
import { useInsights } from '@/hooks/useInsights';
import { cn } from '@/lib/utils';
import AddCompetitorModal from '../competitors/AddCompetitorModal';
import ThemeToggle from '@/components/ThemeToggle';

interface HeaderProps {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  className?: string;
}

const Header = ({ title, subtitle, children, className }: HeaderProps) => {
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const { unreadCount } = useInsights();
  const [headerSearch, setHeaderSearch] = useState('');
  const displayName = user?.full_name || user?.email?.split('@')[0] || 'VisionAI';
  const userInitial = (displayName[0] || 'V').toUpperCase();

  return (
    <header
      className={cn(
        "sticky top-0 z-30 bg-white/85 dark:bg-gradient-to-r dark:from-[#18181c]/80 dark:via-[#111114]/85 dark:to-[#0b0b0e]/85 backdrop-blur-2xl border-b border-zinc-200/90 dark:border-white/[0.12] shadow-[0_8px_28px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_36px_rgba(0,0,0,0.45)] px-6 pt-5 pb-3.5 transition-colors duration-300",
        className
      )}
    >
      {/* Luminous subtle highlight line along the bottom of the navbar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-zinc-400/50 dark:via-white/35 to-transparent" />

      <div className="flex items-center justify-between gap-4 flex-wrap">
        {/* Title / Greeting */}
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            {title === 'Dashboard' ? (
              <>
                Welcome,{' '}
                <span className="bg-gradient-to-r from-zinc-900 via-zinc-700 to-zinc-500 dark:from-white dark:via-zinc-200 dark:to-zinc-400 bg-clip-text text-transparent">
                  {displayName}
                </span>
              </>
            ) : (
              title
            )}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        {/* Right Utility Icons + User */}
        <div className="flex items-center gap-3 flex-wrap">
          {children}

          {/* Search & Add Competitor on non-dashboard pages */}
          {title !== 'Dashboard' && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = headerSearch.trim();
                  navigate(q ? `/competitors?q=${encodeURIComponent(q)}` : '/competitors');
                }}
                className="relative hidden md:block"
              >
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 dark:text-zinc-400" />
                <Input
                  value={headerSearch}
                  onChange={(e) => setHeaderSearch(e.target.value)}
                  placeholder="Search competitors..."
                  className="w-56 pl-10 h-9 rounded-full bg-zinc-100/90 dark:bg-[#09090b]/90 border-zinc-300 dark:border-white/[0.12] text-sm text-zinc-900 dark:text-white placeholder:text-zinc-500 focus:border-zinc-500 dark:focus:border-white/35"
                />
              </form>
              <AddCompetitorModal />
            </>
          )}

          {/* Theme Toggle */}
          <ThemeToggle />

          {/* Notifications */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/insights')}
            className="relative rounded-full border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#0d0d10] hover:bg-zinc-100 dark:hover:bg-white/[0.1] hover:border-zinc-300 dark:hover:border-white/25 hover:shadow-[0_4px_14px_rgba(15,23,42,0.08)] dark:hover:shadow-[0_0_16px_rgba(255,255,255,0.12)] text-zinc-700 dark:text-zinc-200 h-10 w-10 transition-all"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-zinc-900 dark:bg-white rounded-full pulse-dot shadow-[0_0_8px_rgba(24,24,27,0.35)] dark:shadow-[0_0_8px_rgba(255,255,255,0.85)]" />
            )}
          </Button>

          {/* Settings shortcut */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/settings')}
            className="rounded-full border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#0d0d10] hover:bg-zinc-100 dark:hover:bg-white/[0.1] hover:border-zinc-300 dark:hover:border-white/25 hover:shadow-[0_4px_14px_rgba(15,23,42,0.08)] dark:hover:shadow-[0_0_16px_rgba(255,255,255,0.12)] text-zinc-700 dark:text-zinc-200 h-10 w-10 transition-all"
          >
            <Settings className="w-4 h-4" />
          </Button>

          {/* User Profile Display */}
          {user && (
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="hidden sm:flex items-center gap-2.5 pl-1 py-0.5 text-left group"
            >
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-zinc-900 via-zinc-700 to-zinc-600 dark:from-white dark:via-zinc-200 dark:to-zinc-400 text-white dark:text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0 ring-1 ring-zinc-300 dark:ring-white/40 shadow-sm dark:shadow-[0_0_16px_rgba(255,255,255,0.16)]">
                {userInitial}
              </div>
              <div className="max-w-[150px]">
                <p className="text-xs font-medium text-zinc-900 dark:text-white group-hover:text-zinc-600 dark:group-hover:text-zinc-200 transition-colors truncate leading-tight">
                  {displayName}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate leading-tight">
                  {user.email}
                </p>
              </div>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
