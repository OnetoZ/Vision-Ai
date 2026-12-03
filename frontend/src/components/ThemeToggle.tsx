import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  variant?: 'icon' | 'pill';
  className?: string;
}

const ThemeToggle = ({ variant = 'icon', className }: ThemeToggleProps) => {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentTheme = mounted ? (resolvedTheme || theme || 'dark') : 'dark';
  const isDark = currentTheme === 'dark';

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        className={cn(
          'group relative inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium transition-all duration-300 border backdrop-blur-xl overflow-hidden',
          isDark
            ? 'border-white/15 bg-[#0e0d12]/90 text-zinc-200 hover:border-amber-300/45 hover:text-white shadow-[0_4px_18px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)]'
            : 'border-zinc-300/80 bg-white/90 text-zinc-800 hover:border-indigo-400/50 hover:text-zinc-950 shadow-[0_4px_16px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]',
          className
        )}
      >
        <span className="relative flex h-4 w-4 items-center justify-center">
          <Sun
            className={cn(
              'h-4 w-4 text-amber-400 transition-all duration-500 ease-out drop-shadow-[0_0_6px_rgba(251,191,36,0.6)]',
              isDark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-0 opacity-0 absolute'
            )}
          />
          <Moon
            className={cn(
              'h-4 w-4 text-indigo-500 transition-all duration-500 ease-out drop-shadow-[0_0_6px_rgba(99,102,241,0.45)]',
              isDark ? '-rotate-90 scale-0 opacity-0 absolute' : 'rotate-0 scale-100 opacity-100'
            )}
          />
        </span>
        <span>{isDark ? 'Light' : 'Dark'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={cn(
        'group relative inline-flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-300 overflow-hidden',
        isDark
          ? 'border-white/[0.14] bg-gradient-to-b from-[#1a1920] to-[#0c0c10] text-amber-300 hover:border-amber-300/45 hover:shadow-[0_0_20px_rgba(251,191,36,0.22),inset_0_1px_0_rgba(255,255,255,0.2)]'
          : 'border-zinc-300/80 bg-gradient-to-b from-white to-zinc-100 text-indigo-600 hover:border-indigo-400/50 hover:shadow-[0_0_18px_rgba(99,102,241,0.2),inset_0_1px_0_rgba(255,255,255,0.9)]',
        className
      )}
    >
      {/* Subtle ambient inner glow */}
      <span
        className={cn(
          'pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100',
          isDark
            ? 'bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.18)_0%,transparent_70%)]'
            : 'bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.15)_0%,transparent_70%)]'
        )}
      />

      {/* Sun Icon (shown in dark mode to invite light mode, or swap cleanly) */}
      <span className="relative z-10 flex h-5 w-5 items-center justify-center">
        <Sun
          className={cn(
            'h-[18px] w-[18px] text-amber-300 transition-all duration-500 ease-out drop-shadow-[0_0_8px_rgba(251,191,36,0.65)] group-hover:rotate-45',
            isDark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-0 opacity-0 absolute'
          )}
        />
        <Moon
          className={cn(
            'h-[18px] w-[18px] text-indigo-600 transition-all duration-500 ease-out drop-shadow-[0_0_6px_rgba(99,102,241,0.4)] group-hover:-rotate-12',
            isDark ? '-rotate-90 scale-0 opacity-0 absolute' : 'rotate-0 scale-100 opacity-100'
          )}
        />
      </span>
    </button>
  );
};

export default ThemeToggle;
