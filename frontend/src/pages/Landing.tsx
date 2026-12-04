import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart2,
  Bell,
  Bot,
  Home,
  Mic,
  Search,
  Settings,
  Sparkles,
  Wallet,
  Wifi,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { fetchApi } from '@/lib/api';
import { cn } from '@/lib/utils';

type DashboardFilterTab = 'All' | 'Withdrawal' | 'Savings' | 'Deposit';

const NAV_LINKS = ['Home', 'About', 'Feature', 'Pricing', 'Integration', 'Blog'] as const;

const DASHBOARD_BARS: Record<DashboardFilterTab, { month: string; height: number; active?: boolean; badge?: string }[]> = {
  All: [
    { month: 'May', height: 64 },
    { month: 'Jun', height: 48 },
    { month: 'Jul', height: 70 },
    { month: 'Aug', height: 44 },
    { month: 'Sep', height: 54 },
    { month: 'Oct', height: 78, active: true, badge: '+$32.45' },
    { month: 'Nov', height: 58 },
    { month: 'Dec', height: 68 },
  ],
  Withdrawal: [
    { month: 'May', height: 42 },
    { month: 'Jun', height: 60 },
    { month: 'Jul', height: 38 },
    { month: 'Aug', height: 72, active: true, badge: '+$18.90' },
    { month: 'Sep', height: 48 },
    { month: 'Oct', height: 54 },
    { month: 'Nov', height: 40 },
    { month: 'Dec', height: 50 },
  ],
  Savings: [
    { month: 'May', height: 52 },
    { month: 'Jun', height: 58 },
    { month: 'Jul', height: 66 },
    { month: 'Aug', height: 62 },
    { month: 'Sep', height: 76 },
    { month: 'Oct', height: 84, active: true, badge: '+$64.20' },
    { month: 'Nov', height: 72 },
    { month: 'Dec', height: 80 },
  ],
  Deposit: [
    { month: 'May', height: 70 },
    { month: 'Jun', height: 54 },
    { month: 'Jul', height: 64 },
    { month: 'Aug', height: 58 },
    { month: 'Sep', height: 82, active: true, badge: '+$49.10' },
    { month: 'Oct', height: 68 },
    { month: 'Nov', height: 74 },
    { month: 'Dec', height: 62 },
  ],
};

const FEATURE_MONTH_BARS = [
  { label: 'June', height: 68 },
  { label: 'July', height: 48 },
  { label: 'August', height: 62 },
  { label: 'September', height: 52 },
  { label: 'October', height: 84, active: true },
  { label: 'November', height: 64 },
  { label: 'December', height: 72 },
];

const WAVE_BAR_HEIGHTS = [10, 18, 14, 26, 16, 32, 22, 14, 24, 18, 12, 20, 14];

const CloverLogoGlyph = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={cn('fill-white', className)} aria-hidden="true">
    <circle cx="9" cy="9" r="3.1" />
    <circle cx="15" cy="9" r="3.1" />
    <circle cx="9" cy="15" r="3.1" />
    <circle cx="15" cy="15" r="3.1" />
  </svg>
);

const DiagonalLightBeam = () => (
  <div
    className="pointer-events-none absolute -top-20 -right-12 w-72 h-72 rotate-[32deg] opacity-40"
    style={{
      background:
        'linear-gradient(180deg, rgba(233, 213, 255, 0.34) 0%, rgba(139, 92, 246, 0.14) 55%, transparent 100%)',
      filter: 'blur(18px)',
    }}
  />
);

const Landing = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const [activeNav, setActiveNav] = useState<(typeof NAV_LINKS)[number]>('Home');
  const [activeDashTab, setActiveDashTab] = useState<DashboardFilterTab>('All');
  const [dashSearch, setDashSearch] = useState('');
  const [backendHealthy, setBackendHealthy] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchApi('/health')
      .then((res) => {
        if (mounted && res?.status === 'ok') {
          setBackendHealthy(true);
        }
      })
      .catch(() => {
        if (mounted) {
          setBackendHealthy(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleViewDashboard = (targetRoute = '/dashboard') => {
    const safeTarget =
      targetRoute.startsWith('/') && !targetRoute.startsWith('//') ? targetRoute : '/dashboard';

    if (isAuthenticated) {
      navigate(safeTarget);
      return;
    }

    const params = new URLSearchParams();
    params.set('next', safeTarget);
    navigate(`/auth?${params.toString()}`);
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const bars = DASHBOARD_BARS[activeDashTab];
  const displayName = user?.full_name?.split(' ')[0] || 'David';

  return (
    <div className="min-h-screen bg-[#05020c] text-white selection:bg-[#7c3aed]/40 selection:text-white overflow-x-hidden font-sans relative">
      {/* Subtle Top Grid & Violet Eclipse Glow Atmosphere */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[820px] overflow-hidden">
        {/* Soft Violet Upper Sky Glow */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 68% 48% at 50% 10%, rgba(124, 58, 237, 0.34) 0%, rgba(76, 29, 149, 0.16) 52%, transparent 82%)',
          }}
        />
        {/* Subtle Square Grid Over Sky */}
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.07) 1px, transparent 1px)',
            backgroundSize: '46px 46px',
            maskImage:
              'radial-gradient(ellipse 70% 55% at 50% 18%, black 0%, rgba(0,0,0,0.4) 55%, transparent 85%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 70% 55% at 50% 18%, black 0%, rgba(0,0,0,0.4) 55%, transparent 85%)',
          }}
        />
        {/* Luminous Horizon Eclipse Arc */}
        <div
          className="absolute left-1/2 -translate-x-1/2 top-[118px] w-[1320px] h-[900px] rounded-full"
          style={{
            background:
              'radial-gradient(circle at 50% 0%, rgba(243, 232, 255, 0.42) 0%, rgba(167, 139, 250, 0.32) 10%, rgba(109, 40, 217, 0.25) 26%, rgba(18, 8, 36, 0.85) 52%, #05020c 72%)',
            boxShadow:
              'inset 0 2px 36px rgba(245, 235, 255, 0.55), 0 -18px 80px rgba(139, 92, 246, 0.42)',
            borderTop: '1.5px solid rgba(245, 235, 255, 0.65)',
          }}
        />
        {/* Crisp Mask Fading Horizon Edges */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to right, #05020c 0%, transparent 18%, transparent 82%, #05020c 100%)',
          }}
        />
      </div>

      {/* Top Navigation Header */}
      <header className="relative z-30 max-w-[1180px] mx-auto px-5 sm:px-8 pt-5 pb-3 flex items-center justify-between gap-4">
        {/* Brand Left */}
        <button
          type="button"
          onClick={() => scrollToSection('hero-section')}
          className="flex items-center gap-2.5 group cursor-pointer"
        >
          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#8b5cf6] to-[#5b21b6] flex items-center justify-center shadow-[0_0_16px_rgba(139,92,246,0.6),inset_0_1px_0_rgba(255,255,255,0.3)] group-hover:scale-105 transition-transform">
            <CloverLogoGlyph className="w-4 h-4" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-white">VisionAI</span>
        </button>

        {/* Center Glass Pill Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-1 rounded-full border border-white/[0.12] bg-white/[0.06] backdrop-blur-xl p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
        >
          {NAV_LINKS.map((item) => {
            const isActive = activeNav === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setActiveNav(item);
                  if (item === 'Feature') scrollToSection('features-section');
                  else if (item === 'Home') scrollToSection('hero-section');
                  else scrollToSection('preview-section');
                }}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-[11px] font-medium transition-all cursor-pointer',
                  isActive
                    ? 'bg-[#7c3aed] text-white shadow-[0_0_18px_rgba(124,58,237,0.75)]'
                    : 'text-zinc-300/85 hover:text-white'
                )}
              >
                {item}
              </button>
            );
          })}
        </nav>

        {/* Right Primary Button: View Dashboard */}
        <button
          type="button"
          onClick={() => handleViewDashboard('/dashboard')}
          className="rounded-full bg-gradient-to-r from-[#7c3aed] to-[#6d28d9] hover:brightness-110 text-white text-xs font-medium px-4 py-2 inline-flex items-center gap-1.5 shadow-[0_0_24px_rgba(124,58,237,0.6),inset_0_1px_0_rgba(255,255,255,0.28)] transition-all whitespace-nowrap cursor-pointer"
        >
          <span>View Dashboard</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </header>

      <main className="relative z-10">
        {/* Hero Section */}
        <section id="hero-section" className="max-w-[920px] mx-auto px-4 sm:px-6 pt-12 sm:pt-16 text-center">
          {/* Top Glass Pill Badge */}
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.18] bg-white/[0.08] backdrop-blur-md px-3.5 py-1 text-[11px] font-medium text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]">
            {backendHealthy ? (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            ) : (
              <Sparkles className="w-3 h-3 text-[#d8b4fe]" />
            )}
            <span>Optimize Your Workflow</span>
          </div>

          {/* Hero Title */}
          <h1 className="mt-5 text-3xl sm:text-5xl lg:text-[54px] font-semibold tracking-tight leading-[1.12] text-white">
            <span className="block">Elevate Your Business Using</span>
            <span className="block">AI-Driven Automation</span>
          </h1>

          {/* Hero Subtitle */}
          <p className="mt-4 text-xs sm:text-sm text-zinc-300/80 max-w-[460px] mx-auto leading-relaxed">
            An innovative software platform that simplifies your tasks, enhances efficiency, and helps your business grow seamlessly.
          </p>

          {/* Dual Pill CTA Buttons */}
          <div className="mt-7 flex items-center justify-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => handleViewDashboard('/dashboard')}
              className="rounded-full bg-gradient-to-r from-[#7c3aed] to-[#6d28d9] hover:brightness-110 text-white text-xs font-medium px-5 py-2.5 inline-flex items-center gap-2 shadow-[0_0_28px_rgba(124,58,237,0.65),inset_0_1px_0_rgba(255,255,255,0.28)] transition-all cursor-pointer"
            >
              <span>Start Free Trial</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features-section')}
              className="rounded-full border border-white/[0.2] bg-white/[0.03] hover:bg-white/[0.08] text-white text-xs font-medium px-5 py-2.5 inline-flex items-center gap-2 backdrop-blur-md transition-all cursor-pointer"
            >
              <span>Book a Demo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Embedded "My Dashboard" Showcase Window */}
        <section id="preview-section" className="max-w-[960px] mx-auto px-4 sm:px-6 mt-12 sm:mt-14 relative">
          {/* Upper Violet Rim Backlight Behind Dashboard Frame */}
          <div
            className="pointer-events-none absolute -inset-x-6 -top-8 h-48 blur-3xl opacity-70"
            style={{
              background:
                'radial-gradient(ellipse 72% 70% at 50% 45%, rgba(124, 58, 237, 0.55) 0%, transparent 78%)',
            }}
          />

          <div
            className="relative rounded-2xl border border-white/[0.14] bg-[#0b0616]/95 backdrop-blur-2xl overflow-hidden shadow-[0_-8px_60px_rgba(124,58,237,0.3),0_28px_75px_rgba(0,0,0,0.9)]"
            style={{
              maskImage: 'linear-gradient(to bottom, black 64%, rgba(0,0,0,0.6) 86%, transparent 100%)',
              WebkitMaskImage:
                'linear-gradient(to bottom, black 64%, rgba(0,0,0,0.6) 86%, transparent 100%)',
            }}
          >
            {/* Top Inner App Bar */}
            <div className="px-5 py-3.5 flex items-center justify-between gap-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-gradient-to-br from-[#8b5cf6] to-[#5b21b6] flex items-center justify-center">
                  <CloverLogoGlyph className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-semibold text-white">VisionAI</span>
              </div>

              <div className="hidden sm:flex items-center w-64 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 gap-2">
                <Search className="w-3.5 h-3.5 text-zinc-400" />
                <input
                  type="text"
                  value={dashSearch}
                  onChange={(e) => setDashSearch(e.target.value)}
                  placeholder="Search bar"
                  aria-label="Dashboard search preview"
                  className="bg-transparent text-[11px] text-white placeholder:text-zinc-400 focus:outline-none w-full"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleViewDashboard('/insights')}
                  aria-label="Notifications"
                  className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleViewDashboard('/settings')}
                  aria-label="Settings"
                  className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleViewDashboard('/dashboard')}
                  className="flex items-center gap-2 text-xs font-medium text-zinc-200 hover:text-white transition-colors cursor-pointer"
                >
                  <span>Hi {displayName}!</span>
                  <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#c084fc] to-[#5b21b6] border border-white/25 text-[10px] font-bold flex items-center justify-center text-white">
                    {displayName[0]?.toUpperCase() || 'D'}
                  </span>
                </button>
              </div>
            </div>

            {/* Inner Workspace Grid */}
            <div className="p-5 sm:p-6 flex gap-5">
              {/* Floating Left Icon Rail */}
              <div className="hidden sm:flex flex-col items-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-1.5 self-start mt-10">
                <button
                  type="button"
                  onClick={() => handleViewDashboard('/dashboard')}
                  aria-label="Dashboard Home"
                  className="w-7 h-7 rounded-full bg-white text-[#120826] flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleViewDashboard('/pricing')}
                  aria-label="Pricing Analytics"
                  className="w-7 h-7 rounded-full text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Wallet className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleViewDashboard('/seo')}
                  aria-label="SEO Charts"
                  className="w-7 h-7 rounded-full text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Dashboard Main Content */}
              <div className="flex-1 min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left Column: My Dashboard + Filters + Revenue Flow Bar Chart */}
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">My Dashboard</h2>
                    <div className="flex items-center gap-2 mt-3 flex-wrap">
                      {(['All', 'Withdrawal', 'Savings', 'Deposit'] as DashboardFilterTab[]).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setActiveDashTab(tab)}
                          className={cn(
                            'rounded-full px-3.5 py-1 text-[11px] font-medium transition-all cursor-pointer',
                            activeDashTab === tab
                              ? 'bg-[#7c3aed] text-white shadow-[0_0_16px_rgba(124,58,237,0.55)]'
                              : 'text-zinc-400 hover:text-white bg-white/[0.03] border border-white/[0.07]'
                          )}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Revenue Flow Bar Chart Card */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#0f081e]/75 p-4">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-xs font-semibold text-white">Revenue Flow</span>
                      <button
                        type="button"
                        onClick={() => handleViewDashboard('/pricing')}
                        className="text-[10px] text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        View all <ArrowRight className="w-2.5 h-2.5" />
                      </button>
                    </div>

                    <div className="flex items-end gap-3 h-40">
                      {/* Y-axis values */}
                      <div className="flex flex-col justify-between h-full text-[9px] text-zinc-500 pb-4 shrink-0">
                        <span>3.0k$</span>
                        <span>2.5k$</span>
                        <span>2.0k$</span>
                        <span>1.5k$</span>
                        <span>1.0k$</span>
                        <span>0.0$</span>
                      </div>

                      {/* Vertical Pill Bars */}
                      <div className="flex-1 grid grid-cols-8 gap-2 sm:gap-2.5 items-end h-full pb-4 relative">
                        {bars.map((bar) => (
                          <div key={bar.month} className="relative h-full flex flex-col justify-end items-center">
                            {bar.active && bar.badge && (
                              <div className="absolute -top-3 z-20 whitespace-nowrap rounded-full border border-white/25 bg-[#1b1132] px-2 py-0.5 text-[9px] font-semibold text-white shadow-lg">
                                {bar.badge}
                              </div>
                            )}
                            <div
                              className={cn(
                                'w-full rounded-t-xl transition-all duration-300 relative flex justify-center',
                                bar.active
                                  ? 'bg-gradient-to-b from-[#a855f7] via-[#7c3aed] to-[#2e1065]/40 shadow-[0_0_24px_rgba(168,85,247,0.55)]'
                                  : 'bg-gradient-to-b from-[#3b2566]/65 to-[#150c2b]/40 border border-white/[0.06]'
                              )}
                              style={{
                                height: `${bar.height}%`,
                                backgroundImage: bar.active
                                  ? undefined
                                  : 'repeating-linear-gradient(135deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 2px, transparent 2px, transparent 6px)',
                              }}
                            >
                              {bar.active && (
                                <span className="w-2.5 h-2.5 rounded-full bg-white ring-2 ring-[#7c3aed] -mt-1 shadow-[0_0_8px_#fff]" />
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Balance Card + Transactions */}
                <div className="lg:col-span-5 space-y-4">
                  {/* Glossy Card Balance */}
                  <div className="rounded-xl border border-white/[0.1] bg-[#0f081e]/85 p-4 relative overflow-hidden">
                    <div
                      className="pointer-events-none absolute -right-10 -bottom-10 w-44 h-44 rounded-full blur-2xl"
                      style={{ background: 'radial-gradient(circle, rgba(139,92,246,0.55), transparent 70%)' }}
                    />
                    <div className="flex items-center justify-between mb-4 relative z-10">
                      <span className="text-[11px] text-zinc-300 font-medium">Revenue Flow</span>
                      <button
                        type="button"
                        onClick={() => handleViewDashboard('/dashboard')}
                        className="text-[10px] text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        View all <ArrowRight className="w-2.5 h-2.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between relative z-10 mb-5">
                      <span className="text-2xl font-bold text-white tabular-nums">$456000</span>
                      <Wifi className="w-4 h-4 text-zinc-300 rotate-90" />
                    </div>
                    <div className="text-[10px] text-zinc-300/75 font-mono relative z-10">
                      <p>4500 3212 0202 1894</p>
                      <p className="text-[9px] text-zinc-400">06/24</p>
                    </div>
                  </div>

                  {/* Overlapping Transactions Box */}
                  <div className="rounded-xl border border-white/[0.1] bg-[#0d071a]/85 p-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold text-white">Transactions</span>
                      <button
                        type="button"
                        onClick={() => handleViewDashboard('/reports')}
                        className="text-[10px] text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        View all <ArrowRight className="w-2.5 h-2.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-xs text-zinc-300">
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#a855f7] to-[#4c1d95] border border-white/20 flex items-center justify-center text-[10px] font-bold">
                          H
                        </span>
                        <span className="text-zinc-300">@herislady</span>
                      </div>
                      <span className="text-zinc-300 font-medium tabular-nums">-$1400</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Trusted Partner Logo Strip */}
        <section className="max-w-[960px] mx-auto px-4 sm:px-6 pt-10 pb-16 text-center space-y-5">
          <p className="text-[11px] font-medium text-zinc-400">Trusted by 10,000+ Teams Worldwide</p>
          <div
            className="flex items-center justify-center flex-wrap sm:flex-nowrap gap-8 sm:gap-11 text-zinc-300/90 text-sm font-semibold tracking-tight py-1"
            style={{
              maskImage: 'linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%)',
              WebkitMaskImage:
                'linear-gradient(to right, transparent 0%, black 14%, black 86%, transparent 100%)',
            }}
          >
            <span className="inline-flex items-center gap-1.5 opacity-60">
              <span className="w-4 h-4 rounded-full border-2 border-zinc-400 inline-block" /> Logoipsum
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-white text-[#05020c] text-[10px] font-black flex items-center justify-center">✦</span> Logoipsum
            </span>
            <span className="font-extrabold tracking-widest text-xs uppercase">IPSUM</span>
            <span className="inline-flex items-center gap-1 font-medium text-xs sm:text-sm">
              logo <span className="w-4 h-4 rounded-full border border-zinc-300 inline-flex items-center justify-center text-[9px]">⊕</span> ipsum
            </span>
            <span className="font-black tracking-tight text-sm">LOQO</span>
            <span className="inline-flex items-center gap-1.5 opacity-60">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-zinc-300 inline-block" /> Logoips
            </span>
          </div>
        </section>

        {/* Features Header & 5-Card Diagonal-Beam Grid */}
        <section id="features-section" className="max-w-[960px] mx-auto px-4 sm:px-6 pb-20 space-y-10">
          <div className="text-center space-y-3">
            {/* Horizontal Violet Streak Header Tag */}
            <div className="flex items-center justify-center gap-3 text-[11px] font-medium text-zinc-300">
              <span className="w-16 h-px bg-gradient-to-r from-transparent to-[#8b5cf6]" />
              <span>Features</span>
              <span className="w-16 h-px bg-gradient-to-l from-transparent to-[#8b5cf6]" />
            </div>

            <h2 className="text-2xl sm:text-3xl md:text-[34px] font-semibold tracking-tight text-white leading-[1.2] max-w-[560px] mx-auto">
              Accelerate your setup using streamlined low-code processes.
            </h2>

            <p className="text-[11px] sm:text-xs text-zinc-400 max-w-[430px] mx-auto leading-relaxed">
              All the tools you need to optimize operations, enhance productivity, and grow confidently. Fueled by AI for intelligent expansion.
            </p>
          </div>

          {/* Row 1: 3 Feature Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Card 1: Quantix / VisionAI Solutions */}
            <div
              onClick={() => handleViewDashboard('/dashboard')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleViewDashboard('/dashboard')}
              className="rounded-2xl border border-white/[0.1] bg-gradient-to-br from-[#080412] via-[#0c061d] to-[#1e0f42] p-5 flex flex-col justify-between min-h-[260px] relative overflow-hidden group cursor-pointer hover:border-[#8b5cf6]/50 transition-all"
            >
              <DiagonalLightBeam />
              {/* Center Glowing Hub & Circuit Traces */}
              <div className="relative h-36 flex items-center justify-center">
                <svg viewBox="0 0 240 130" className="w-full h-full" aria-hidden="true">
                  <path d="M 10 65 L 65 65 L 80 50 L 95 50" fill="none" stroke="rgba(167,139,250,0.45)" strokeWidth="1" />
                  <path d="M 230 65 L 175 65 L 160 50 L 145 50" fill="none" stroke="rgba(167,139,250,0.45)" strokeWidth="1" />
                  <path d="M 120 90 L 120 125" fill="none" stroke="rgba(167,139,250,0.4)" strokeWidth="1" />
                  <path d="M 65 65 L 82 86 L 96 86" fill="none" stroke="rgba(139,92,246,0.3)" strokeWidth="1" />
                  <path d="M 175 65 L 158 86 L 144 86" fill="none" stroke="rgba(139,92,246,0.3)" strokeWidth="1" />
                  <circle cx="52" cy="65" r="2" fill="#e9d5ff" />
                  <circle cx="188" cy="65" r="2" fill="#e9d5ff" />
                  <circle cx="120" cy="112" r="2" fill="#c084fc" />
                </svg>
                <div className="absolute w-16 h-16 rounded-full border border-white/15 bg-[#120928]/90 flex items-center justify-center shadow-[0_0_28px_rgba(139,92,246,0.55)] group-hover:scale-105 transition-transform">
                  <div className="w-10 h-10 rounded-full bg-white text-[#120928] flex items-center justify-center shadow-lg">
                    <CloverLogoGlyph className="w-5 h-5 fill-[#120928]" />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 relative z-10">
                <h3 className="text-sm font-semibold text-white">VisionAI Solutions</h3>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  AI-powered task management for streamlined and effective workflows.
                </p>
              </div>
            </div>

            {/* Card 2: Custom Support Solutions */}
            <div
              onClick={() => handleViewDashboard('/insights')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleViewDashboard('/insights')}
              className="rounded-2xl border border-white/[0.1] bg-gradient-to-br from-[#080412] via-[#0c061d] to-[#1e0f42] p-5 flex flex-col justify-between min-h-[260px] relative overflow-hidden group cursor-pointer hover:border-[#8b5cf6]/50 transition-all"
            >
              <DiagonalLightBeam />
              <div className="relative h-36 flex items-center justify-center">
                <div className="w-32 h-32 rounded-full border border-white/[0.08] flex items-center justify-center relative">
                  <div className="w-22 h-22 rounded-full border border-white/[0.1] p-3 flex items-center justify-center">
                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#c084fc] to-[#7c3aed] flex items-center justify-center text-white shadow-[0_0_24px_rgba(168,85,247,0.75)] group-hover:scale-105 transition-transform">
                      <Bot className="w-5 h-5" />
                    </div>
                  </div>
                  {/* 3 Orbiting Team Avatar Badges */}
                  <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-[#241345] border border-white/25 text-[9px] font-bold flex items-center justify-center">
                    AK
                  </span>
                  <span className="absolute bottom-3 left-0 w-6 h-6 rounded-full bg-[#2e1657] border border-white/25 text-[9px] font-bold flex items-center justify-center">
                    SR
                  </span>
                  <span className="absolute top-10 -right-1 w-6 h-6 rounded-full bg-[#3b1c70] border border-white/25 text-[9px] font-bold flex items-center justify-center">
                    JD
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 relative z-10">
                <h3 className="text-sm font-semibold text-white">Custom Support Solutions</h3>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Many tasks are now automated, allowing our users to work more effectively.
                </p>
              </div>
            </div>

            {/* Card 3: Data Integration Made Easy */}
            <div
              onClick={() => handleViewDashboard('/competitors')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleViewDashboard('/competitors')}
              className="rounded-2xl border border-white/[0.1] bg-gradient-to-br from-[#080412] via-[#0c061d] to-[#1e0f42] p-5 flex flex-col justify-between min-h-[260px] relative overflow-hidden group cursor-pointer hover:border-[#8b5cf6]/50 transition-all"
            >
              <DiagonalLightBeam />
              <div className="relative h-36 flex items-center justify-center">
                <svg viewBox="0 0 240 120" className="w-full h-full" preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="card3WaveFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 0 92 L 32 76 L 56 84 L 78 58 L 96 74 L 114 38 L 128 84 L 146 34 L 178 16 L 210 38 L 240 24 L 240 120 L 0 120 Z"
                    fill="url(#card3WaveFill)"
                  />
                  <path
                    d="M 0 92 L 32 76 L 56 84 L 78 58 L 96 74 L 114 38 L 128 84 L 146 34 L 178 16 L 210 38 L 240 24"
                    fill="none"
                    stroke="#a78bfa"
                    strokeWidth="1.6"
                  />
                  <line x1="146" y1="10" x2="146" y2="112" stroke="rgba(255,255,255,0.4)" strokeWidth="1" strokeDasharray="3 3" />
                  <circle cx="146" cy="34" r="3.2" fill="#fff" stroke="#a855f7" strokeWidth="2" />
                </svg>
              </div>

              <div className="space-y-1.5 relative z-10">
                <h3 className="text-sm font-semibold text-white">Data Integration Made Easy</h3>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Easily connect your analytics, domains, competitors, and SEO accounts.
                </p>
              </div>
            </div>
          </div>

          {/* Row 2: 2 Wider Feature Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Card 4: Intelligent Automation */}
            <div
              onClick={() => handleViewDashboard('/gap-finder')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleViewDashboard('/gap-finder')}
              className="rounded-2xl border border-white/[0.1] bg-gradient-to-br from-[#080412] via-[#0c061d] to-[#1e0f42] p-6 flex flex-col justify-between min-h-[250px] relative overflow-hidden group cursor-pointer hover:border-[#8b5cf6]/50 transition-all"
            >
              <DiagonalLightBeam />
              <div className="relative h-32 flex items-center justify-center gap-3">
                {/* Left Sound Wave Equalizer Bars */}
                <div className="flex items-center gap-1 opacity-75">
                  {WAVE_BAR_HEIGHTS.map((h, i) => (
                    <span
                      key={`l-${i}`}
                      className="w-0.5 rounded-full bg-gradient-to-b from-[#d8b4fe] to-[#6d28d9]"
                      style={{ height: `${h}px` }}
                    />
                  ))}
                </div>

                {/* Glowing Center Mic / AI Orb */}
                <div className="w-16 h-16 rounded-full border border-white/20 bg-white/[0.06] flex items-center justify-center shadow-[0_0_32px_rgba(168,85,247,0.55)] shrink-0 group-hover:scale-105 transition-transform">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#c084fc] to-[#7c3aed] flex items-center justify-center text-white shadow-inner">
                    <Mic className="w-4 h-4" />
                  </div>
                </div>

                {/* Right Sound Wave Equalizer Bars */}
                <div className="flex items-center gap-1 opacity-75">
                  {[...WAVE_BAR_HEIGHTS].reverse().map((h, i) => (
                    <span
                      key={`r-${i}`}
                      className="w-0.5 rounded-full bg-gradient-to-b from-[#d8b4fe] to-[#6d28d9]"
                      style={{ height: `${h}px` }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 relative z-10">
                <h3 className="text-sm font-semibold text-white">Intelligent Automation</h3>
                <p className="text-[11px] text-zinc-400 leading-relaxed max-w-[330px]">
                  Harnessing AI to create workflows that simplify tasks and boost productivity.
                </p>
              </div>
            </div>

            {/* Card 5: Data Visualization */}
            <div
              onClick={() => handleViewDashboard('/seo')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleViewDashboard('/seo')}
              className="rounded-2xl border border-white/[0.1] bg-gradient-to-br from-[#080412] via-[#0c061d] to-[#1e0f42] p-6 flex flex-col justify-between min-h-[250px] relative overflow-hidden group cursor-pointer hover:border-[#8b5cf6]/50 transition-all"
            >
              <DiagonalLightBeam />
              <div className="relative h-32 pt-5 flex flex-col justify-end">
                <div className="grid grid-cols-7 gap-2.5 items-end h-24">
                  {FEATURE_MONTH_BARS.map((m) => (
                    <div key={m.label} className="h-full flex flex-col justify-end items-center relative">
                      {m.active && (
                        <div className="absolute -top-4 whitespace-nowrap rounded-full border border-white/25 bg-[#1b1132] px-2 py-0.5 text-[8px] font-semibold text-white shadow">
                          +$32.45 USD
                        </div>
                      )}
                      <div
                        className={cn(
                          'w-full rounded-t-lg relative flex justify-center',
                          m.active
                            ? 'bg-gradient-to-b from-[#a855f7] to-[#5b21b6] shadow-[0_0_22px_rgba(168,85,247,0.55)]'
                            : 'bg-[#251544]/75 border border-white/[0.06]'
                        )}
                        style={{ height: `${m.height}%` }}
                      >
                        {m.active && (
                          <span className="w-2 h-2 rounded-full bg-white ring-2 ring-[#7c3aed] -mt-1" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-2.5 text-center text-[8px] text-zinc-500 mt-1.5">
                  {FEATURE_MONTH_BARS.map((m) => (
                    <span key={m.label} className={m.active ? 'text-zinc-300 font-medium' : ''}>
                      {m.label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 relative z-10 mt-3">
                <h3 className="text-sm font-semibold text-white">Data Visualization</h3>
                <p className="text-[11px] text-zinc-400 leading-relaxed max-w-[340px]">
                  Effortlessly visualize and organize complex datasets for clearer insights and quicker decisions.
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Centered CTA Pill */}
          <div className="pt-4 flex justify-center">
            <button
              type="button"
              onClick={() => handleViewDashboard('/dashboard')}
              className="rounded-full bg-gradient-to-r from-[#7c3aed] to-[#6d28d9] hover:brightness-110 text-white text-xs font-medium px-5 py-2.5 inline-flex items-center gap-2 shadow-[0_0_26px_rgba(124,58,237,0.6),inset_0_1px_0_rgba(255,255,255,0.28)] transition-all cursor-pointer"
            >
              <span>Explore Features</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Landing;
