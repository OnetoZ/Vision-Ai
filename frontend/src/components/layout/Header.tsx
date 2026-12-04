import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import AddCompetitorModal from '../competitors/AddCompetitorModal';

interface HeaderProps {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  className?: string;
}

const Header = ({ title, subtitle, children, className }: HeaderProps) => {
  const navigate = useNavigate();
  const [headerSearch, setHeaderSearch] = useState('');

  return (
    <header
      className={cn(
        "sticky top-0 z-30 bg-white/90 dark:bg-[#09080b]/95 backdrop-blur-2xl border-b border-zinc-200/90 dark:border-white/[0.08] shadow-[0_6px_22px_rgba(15,23,42,0.05)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)] px-6 pt-5 pb-3.5 transition-colors duration-300",
        className
      )}
    >
      {/* Subtle highlight line along the bottom of the navbar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-zinc-300/60 dark:via-white/15 to-transparent" />

      <div className="flex items-center justify-between gap-4 flex-wrap">
        {/* Title / Greeting */}
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        {/* Right Actions */}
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
                  className="w-56 pl-10 h-9 rounded-full bg-zinc-100/90 dark:bg-[#121016] border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white placeholder:text-zinc-500 focus:border-zinc-500 dark:focus:border-[#c8a8ce]/40"
                />
              </form>
              <AddCompetitorModal />
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
