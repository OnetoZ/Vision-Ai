import React, { useState } from 'react';
import { useTheme } from 'next-themes';
import { Search, TrendingUp, Link2, Gauge, Target, ChevronDown, ChevronUp, AlertCircle, Info, RefreshCw, Sparkles, X } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import Header from '@/components/layout/Header';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import { useSEOAdvisor } from '@/hooks/useSEOAdvisor';
import { useCompetitors } from '@/hooks/useCompetitors';
import ConfirmActionDialog from '@/components/ConfirmActionDialog';
import { Tooltip, ResponsiveContainer, Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis } from 'recharts';

type ScoreMetricTab = 'overall' | 'onPage' | 'technical' | 'content';
type BreakdownViewTab = 'radar' | 'pillars';

const SEO = () => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== 'light';
  const { data: advisorData, isLoading, refetch } = useSEOAdvisor();
  const { rescanCompetitor } = useCompetitors();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [scoreTab, setScoreTab] = useState<ScoreMetricTab>('overall');
  const [breakdownTab, setBreakdownTab] = useState<BreakdownViewTab>('radar');
  const [hoveredCompId, setHoveredCompId] = useState<string | null>(null);
  const [confirmRescanTarget, setConfirmRescanTarget] = useState<{ id: string; name: string } | null>(null);

  const totalCriticalIssues = (advisorData || []).reduce((acc, c) => acc + (c.critical_issues || 0), 0);

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-600 dark:text-emerald-400';
    if (score >= 60) return 'text-amber-600 dark:text-amber-400';
    return 'text-rose-600 dark:text-rose-400';
  };

  const getScoreBarStyle = (score: number) => {
    if (score >= 80) {
      return {
        gradient: 'from-emerald-400 via-teal-400 to-emerald-500',
        orb: 'bg-emerald-300 ring-emerald-400/50 shadow-[0_0_12px_rgba(52,211,153,0.75)]',
        badge: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
        label: 'Strong',
      };
    }
    if (score >= 60) {
      return {
        gradient: isDark
          ? 'from-[#e5ccf0] via-[#c8a8ce] to-[#9b72a5]'
          : 'from-[#9d6ca8] via-[#84578f] to-[#6b4675]',
        orb: isDark
          ? 'bg-[#f4e4fa] ring-[#d8b9de]/50 shadow-[0_0_12px_rgba(216,185,222,0.8)]'
          : 'bg-[#d8b9de] ring-[#7c5286]/40 shadow-[0_0_10px_rgba(124,82,134,0.5)]',
        badge: 'bg-[#c8a8ce]/20 dark:bg-[#c8a8ce]/15 text-[#6b4675] dark:text-[#dfc4e5] border-[#8f6b97]/30 dark:border-[#c8a8ce]/30',
        label: 'Good',
      };
    }
    return {
      gradient: 'from-rose-400 via-rose-500 to-pink-600',
      orb: 'bg-rose-300 ring-rose-400/50 shadow-[0_0_12px_rgba(251,113,133,0.75)]',
      badge: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30',
      label: 'Needs Work',
    };
  };

  const sortedByActiveTab = [...(advisorData || [])].sort(
    (a, b) => (b.scores?.[scoreTab] ?? 0) - (a.scores?.[scoreTab] ?? 0)
  );

  const selectedComp = expandedId && advisorData ? advisorData.find(c => c.id === expandedId) : null;

  const getCategoryData = () => {
    if (selectedComp) {
      return [
        { subject: 'On-Page', label: `On-Page (${selectedComp.scores.onPage})`, score: selectedComp.scores.onPage, fullMark: 100 },
        { subject: 'Technical', label: `Technical (${selectedComp.scores.technical})`, score: selectedComp.scores.technical, fullMark: 100 },
        { subject: 'Content', label: `Content (${selectedComp.scores.content})`, score: selectedComp.scores.content, fullMark: 100 },
      ];
    }

    if (advisorData && advisorData.length > 0) {
      const avgOnPage = Math.round(advisorData.reduce((acc, curr) => acc + curr.scores.onPage, 0) / advisorData.length);
      const avgTechnical = Math.round(advisorData.reduce((acc, curr) => acc + curr.scores.technical, 0) / advisorData.length);
      const avgContent = Math.round(advisorData.reduce((acc, curr) => acc + curr.scores.content, 0) / advisorData.length);
      return [
        { subject: 'On-Page', label: `On-Page (${avgOnPage})`, score: avgOnPage, fullMark: 100 },
        { subject: 'Technical', label: `Technical (${avgTechnical})`, score: avgTechnical, fullMark: 100 },
        { subject: 'Content', label: `Content (${avgContent})`, score: avgContent, fullMark: 100 },
      ];
    }

    return [];
  };

  const categoryData = getCategoryData();
  const topCompetitor = advisorData?.length
    ? [...advisorData].sort((a, b) => b.scores.overall - a.scores.overall)[0]
    : null;

  return (
    <AppLayout>
      <Header
        title="SEO Advisor"
        subtitle="Compare SEO strength across competitors and identify winning strategies"
      />
      <div className="p-6 space-y-6">
        {/* Top Competitor Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {(advisorData || []).slice(0, 5).map(comp => {
            const isSelected = expandedId === comp.id;
            return (
              <button
                key={comp.id}
                type="button"
                onClick={() => setExpandedId(isSelected ? null : comp.id)}
                className={cn(
                  "glass-card rounded-xl p-4 border text-left shadow-sm flex flex-col justify-between relative overflow-hidden transition-all duration-200 hover:border-[#8f6b97]/45 dark:hover:border-[#c8a8ce]/45 cursor-pointer",
                  isSelected
                    ? "border-[#7c5286] dark:border-[#c8a8ce]/70 ring-2 ring-[#7c5286]/25 dark:ring-[#c8a8ce]/30 bg-[#c8a8ce]/5"
                    : "border-border"
                )}
              >
                {comp.scores.overall >= 90 ? (
                  <div className="absolute top-3 right-3 flex items-center gap-1 text-[10px] font-bold text-primary">
                    <Target className="w-3 h-3" /> SEO Leader
                  </div>
                ) : isSelected ? (
                  <span className="absolute top-3 right-3 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#c8a8ce]/20 text-[#6b4675] dark:text-[#dfc4e5]">
                    Selected
                  </span>
                ) : null}
                <div className="flex items-start gap-2.5 mb-3 min-w-0 pr-16">
                  <div
                    className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0",
                      comp.scores.overall >= 80
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : comp.scores.overall >= 60
                          ? "bg-[#c8a8ce]/20 text-[#6b4675] dark:text-[#dfc4e5]"
                          : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                    )}
                  >
                    {comp.name.substring(0, 2).toUpperCase()}
                  </div>
                  <span className="font-semibold text-foreground text-xs sm:text-[13px] leading-snug break-words min-w-0 pt-0.5">
                    {comp.name}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className={cn("text-2xl sm:text-3xl font-black tabular-nums", getScoreColor(comp.scores.overall))}>
                      {comp.scores.overall}
                    </span>
                    <span className="text-[10px] font-medium text-muted-foreground ml-1">/ 100</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    {comp.pages_crawled ? `${comp.pages_crawled} pages` : comp.source === 'vision_report' ? 'Vision audit' : 'Not scanned'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Immediate Selected Competitor Breakdown Panel (appears right below cards on click) */}
        {selectedComp && (
          <div className="glass-card rounded-2xl p-6 border border-[#8f6b97]/40 dark:border-[#c8a8ce]/35 animate-in fade-in slide-in-from-top-2 duration-200 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-lg font-bold text-foreground">{selectedComp.name}</h3>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-secondary text-muted-foreground border border-border">
                    {selectedComp.source === 'crawl'
                      ? `Multi-Page Crawl • ${selectedComp.pages_crawled || 0} pages`
                      : selectedComp.source === 'vision_report'
                      ? 'Single-URL Vision Audit'
                      : 'No Crawl Yet'}
                  </span>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold">
                    {selectedComp.total_issues || 0} Total Issues
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1 truncate">{selectedComp.url}</p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmRescanTarget({ id: selectedComp.id, name: selectedComp.name })}
                  disabled={rescanCompetitor.isPending}
                  className="gap-1.5 h-8 text-xs"
                >
                  <RefreshCw className={cn("w-3.5 h-3.5", rescanCompetitor.isPending && "animate-spin")} />
                  Rescan Site
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setExpandedId(null)}
                  className="h-8 w-8 p-0 text-muted-foreground"
                  title="Close details"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* On-Page */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-primary" /> On-Page SEO
                  </h4>
                  <span className={cn("text-sm font-bold", getScoreColor(selectedComp.scores.onPage))}>
                    {selectedComp.scores.onPage}/100
                  </span>
                </div>
                <div className="space-y-3">
                  {selectedComp.details.onPage.checks.map((check, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">{check.label}</span>
                        <span className={cn("font-bold", getScoreColor(check.score))}>{check.score}</span>
                      </div>
                      <Progress value={check.score} className="h-1.5" />
                      {check.issue && (
                        <p className="text-[11px] text-destructive flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          {check.issue}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Technical */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                    <Search className="w-3.5 h-3.5 text-accent" /> Technical SEO
                  </h4>
                  <span className={cn("text-sm font-bold", getScoreColor(selectedComp.scores.technical))}>
                    {selectedComp.scores.technical}/100
                  </span>
                </div>
                <div className="space-y-3">
                  {selectedComp.details.technical.checks.map((check, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">{check.label}</span>
                        <span className={cn("font-bold", getScoreColor(check.score))}>{check.score}</span>
                      </div>
                      <Progress value={check.score} className="h-1.5" />
                      {check.issue && (
                        <p className="text-[11px] text-destructive flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          {check.issue}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Content & Top Findings */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-success" /> Content &amp; Top Findings
                  </h4>
                  <span className={cn("text-sm font-bold", getScoreColor(selectedComp.scores.content))}>
                    {selectedComp.scores.content}/100
                  </span>
                </div>
                <div className="space-y-3">
                  {selectedComp.details.content.checks.map((check, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">{check.label}</span>
                        <span className={cn("font-bold", getScoreColor(check.score))}>{check.score}</span>
                      </div>
                      <Progress value={check.score} className="h-1.5" />
                      {check.issue && (
                        <p className="text-[11px] text-destructive flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          {check.issue}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {selectedComp.suggestions && selectedComp.suggestions.length > 0 && (
                  <div className="pt-2 space-y-1.5 border-t border-border/50">
                    <p className="text-[10px] font-bold uppercase text-primary">Top Detected Issues</p>
                    <ul className="space-y-1">
                      {selectedComp.suggestions.slice(0, 3).map((sug, idx) => (
                        <li key={idx} className="text-[11px] text-muted-foreground leading-snug">
                          • {sug}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Top Section: Redesigned Graphs */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Left Card: Unique Luminous Capsule Score Graph */}
          <div className="glass-card rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden">
            <div className="pointer-events-none absolute -top-16 -right-12 w-52 h-52 rounded-full bg-[#c8a8ce]/[0.09] blur-3xl" />

            {/* Card Header + Compact Proportional Graph Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 relative z-10">
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-foreground flex items-center gap-2">
                  Overall SEO Scores
                  <span className="inline-flex items-center rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-100/80 dark:bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                    {sortedByActiveTab.length} {sortedByActiveTab.length === 1 ? 'Site' : 'Sites'}
                  </span>
                </h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Click any site bar to inspect its category breakdown
                </p>
              </div>

              {/* Compact Metric Switch Tabs matching chart proportions */}
              <div className="inline-flex items-center gap-1 rounded-full border border-zinc-200 dark:border-white/[0.08] bg-zinc-100/90 dark:bg-[#09080b] p-0.5 self-start sm:self-auto">
                {(
                  [
                    { id: 'overall', label: 'Overall' },
                    { id: 'onPage', label: 'On-Page' },
                    { id: 'technical', label: 'Tech' },
                    { id: 'content', label: 'Content' },
                  ] as { id: ScoreMetricTab; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setScoreTab(tab.id)}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[10px] sm:text-[11px] font-medium whitespace-nowrap transition-all',
                      scoreTab === tab.id
                        ? 'helios-pill-tab-active text-white'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Chart Canvas with Benchmark Scale & Full Company Names */}
            <div className="relative flex-1 flex flex-col justify-center min-h-[225px] z-10">
              {isLoading ? (
                <div className="flex items-center justify-center py-12 text-xs text-muted-foreground gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Loading SEO telemetry...
                </div>
              ) : sortedByActiveTab.length === 0 ? (
                <div className="flex items-center justify-center py-12 text-xs text-muted-foreground text-center border border-dashed border-border rounded-xl">
                  No SEO audit scores recorded yet. Add or rescan a site to populate the graph.
                </div>
              ) : (
                <div className="relative space-y-3.5">
                  {/* Top Benchmark Ruler */}
                  <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 dark:text-zinc-500 px-0.5 border-b border-zinc-200/70 dark:border-white/[0.06] pb-1.5">
                    <span>0</span>
                    <span>25</span>
                    <span>50</span>
                    <span>75</span>
                    <span>100</span>
                  </div>

                  {/* Interactive Glow Bars */}
                  <div className="relative space-y-3 max-h-[220px] overflow-y-auto scrollbar-thin pr-1">
                    {/* Subtle vertical dashed guide lines */}
                    <div className="pointer-events-none absolute inset-0 flex justify-between">
                      {[0, 25, 50, 75, 100].map((mark) => (
                        <div
                          key={mark}
                          className="h-full border-l border-dashed border-zinc-200/80 dark:border-white/[0.05]"
                        />
                      ))}
                    </div>

                    {sortedByActiveTab.map((comp, idx) => {
                      const val = Math.max(0, Math.min(100, comp.scores?.[scoreTab] ?? 0));
                      const barStyle = getScoreBarStyle(val);
                      const isSelected = expandedId === comp.id;
                      const isHovered = hoveredCompId === comp.id;

                      return (
                        <div
                          key={comp.id}
                          onClick={() => setExpandedId(isSelected ? null : comp.id)}
                          onMouseEnter={() => setHoveredCompId(comp.id)}
                          onMouseLeave={() => setHoveredCompId(null)}
                          className={cn(
                            "relative rounded-xl p-2.5 border transition-all duration-200 cursor-pointer",
                            isSelected
                              ? "bg-zinc-100/90 dark:bg-white/[0.06] border-[#7c5286]/50 dark:border-[#c8a8ce]/50 shadow-sm"
                              : "bg-zinc-50/70 dark:bg-white/[0.02] border-zinc-200/70 dark:border-white/[0.06] hover:border-[#8f6b97]/40 dark:hover:border-[#c8a8ce]/35 hover:bg-zinc-100/70 dark:hover:bg-white/[0.04]"
                          )}
                        >
                          {/* Full Untruncated Company Name + Numeric Score Pill */}
                          <div className="flex items-center justify-between gap-3 mb-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <span className="w-5 h-5 rounded-md bg-zinc-200/80 dark:bg-[#1a1622] border border-zinc-300/80 dark:border-white/[0.1] flex items-center justify-center text-[10px] font-bold text-[#6b4675] dark:text-[#dfc4e5] shrink-0">
                                {idx + 1}
                              </span>
                              <span className="text-xs sm:text-[13px] font-semibold text-zinc-900 dark:text-white break-words leading-snug">
                                {comp.name}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-semibold border", barStyle.badge)}>
                                {barStyle.label}
                              </span>
                              <span className="text-xs sm:text-sm font-bold tabular-nums text-zinc-900 dark:text-white">
                                {val}
                                <span className="text-[10px] font-normal text-muted-foreground">/100</span>
                              </span>
                            </div>
                          </div>

                          {/* Luminous Capsule Track */}
                          <div className="relative h-3 w-full rounded-full bg-zinc-200/80 dark:bg-[#08070b] border border-zinc-300/70 dark:border-white/[0.07] overflow-hidden">
                            <div
                              className={cn(
                                "h-full rounded-full bg-gradient-to-r transition-all duration-500 relative flex items-center justify-end pr-0.5",
                                barStyle.gradient
                              )}
                              style={{ width: `${Math.max(val, 4)}%` }}
                            >
                              <span className={cn("w-2 h-2 rounded-full ring-2 shrink-0", barStyle.orb)} />
                            </div>
                          </div>

                          {/* Hover Breakdown Tooltip Strip */}
                          {isHovered && (
                            <div className="mt-2 pt-2 border-t border-zinc-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-[10px] text-zinc-600 dark:text-zinc-300 animate-in fade-in duration-150">
                              <span>On-Page: <strong className="text-foreground">{comp.scores.onPage}</strong></span>
                              <span>Technical: <strong className="text-foreground">{comp.scores.technical}</strong></span>
                              <span>Content: <strong className="text-foreground">{comp.scores.content}</strong></span>
                              <span>Overall: <strong className="text-foreground">{comp.scores.overall}</strong></span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Legend */}
            <div className="mt-4 pt-3 border-t border-zinc-200/80 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted-foreground z-10">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> 80+ Strong</span>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#c8a8ce]" /> 60-79 Good</span>
                <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400" /> &lt;60 Focus</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[#6b4675] dark:text-[#dfc4e5]">
                <Sparkles className="w-3 h-3" /> Live Crawl Benchmark
              </span>
            </div>
          </div>

          {/* Right Card: Enhanced SEO Category Breakdown */}
          <div className="glass-card rounded-2xl p-5 flex flex-col justify-between relative overflow-hidden">
            <div className="pointer-events-none absolute -bottom-16 -left-12 w-52 h-52 rounded-full bg-[#9e78a6]/[0.09] blur-3xl" />

            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-2 relative z-10">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-semibold text-foreground">SEO Category Breakdown</h3>
                <p className="text-[11px] text-muted-foreground mt-0.5 break-words">
                  {selectedComp
                    ? `Performance profile for ${selectedComp.name}`
                    : 'Average performance across all tracked websites'}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 self-start">
                {selectedComp && (
                  <button
                    type="button"
                    onClick={() => setExpandedId(null)}
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-300 dark:border-white/[0.12] bg-zinc-100 dark:bg-white/[0.05] px-2.5 py-1 text-[10px] font-medium text-zinc-700 dark:text-zinc-200 hover:border-[#8f6b97]/50"
                  >
                    <X className="w-2.5 h-2.5" />
                    All Avg
                  </button>
                )}
                <div className="inline-flex items-center gap-1 rounded-full border border-zinc-200 dark:border-white/[0.08] bg-zinc-100/90 dark:bg-[#09080b] p-0.5">
                  <button
                    type="button"
                    onClick={() => setBreakdownTab('radar')}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[10px] sm:text-[11px] font-medium whitespace-nowrap transition-all',
                      breakdownTab === 'radar'
                        ? 'helios-pill-tab-active text-white'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                    )}
                  >
                    Radar
                  </button>
                  <button
                    type="button"
                    onClick={() => setBreakdownTab('pillars')}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[10px] sm:text-[11px] font-medium whitespace-nowrap transition-all',
                      breakdownTab === 'pillars'
                        ? 'helios-pill-tab-active text-white'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                    )}
                  >
                    Pillars
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 w-full flex items-center justify-center min-h-[290px] relative z-10">
              {categoryData.length > 0 ? (
                breakdownTab === 'radar' ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <RadarChart
                      cx="50%"
                      cy="61%"
                      outerRadius="94%"
                      margin={{ top: 22, right: 44, bottom: 10, left: 44 }}
                      data={categoryData}
                    >
                      <defs>
                        <linearGradient id="seoRadarFill" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor={isDark ? '#e8d0ee' : '#9d6ca8'} stopOpacity={0.55} />
                          <stop offset="100%" stopColor={isDark ? '#8f6b97' : '#653d6f'} stopOpacity={0.22} />
                        </linearGradient>
                      </defs>
                      <PolarGrid stroke={isDark ? 'rgba(255,255,255,0.12)' : 'rgba(24,24,27,0.14)'} />
                      <PolarAngleAxis
                        dataKey="label"
                        tick={{
                          fill: isDark ? '#e4e4e7' : '#27272a',
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      />
                      <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                      <Radar
                        name="Category Score"
                        dataKey="score"
                        stroke={isDark ? '#e4cce9' : '#7c5286'}
                        strokeWidth={2.5}
                        fill="url(#seoRadarFill)"
                        fillOpacity={1}
                        dot={{
                          r: 5.5,
                          fill: isDark ? '#f8ebfb' : '#7c5286',
                          stroke: isDark ? '#c8a8ce' : '#d6b2de',
                          strokeWidth: 2,
                        }}
                      />
                      <Tooltip
                        formatter={(value: any) => [`${value} / 100`, 'Score']}
                        contentStyle={{
                          backgroundColor: isDark ? '#16131a' : '#ffffff',
                          color: isDark ? '#f4f4f5' : '#18181b',
                          border: isDark ? '1px solid rgba(200,168,206,0.35)' : '1px solid rgba(113,113,122,0.25)',
                          borderRadius: '12px',
                          fontSize: '12px',
                        }}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="grid grid-cols-3 gap-3 w-full py-4">
                    {categoryData.map((cat) => {
                      const style = getScoreBarStyle(cat.score);
                      return (
                        <div
                          key={cat.subject}
                          className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/80 dark:bg-white/[0.03] p-4 flex flex-col justify-between items-center text-center min-h-[175px]"
                        >
                          <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-200">
                            {cat.subject}
                          </span>
                          <div className="w-6 h-24 rounded-full bg-zinc-200/80 dark:bg-[#08070b] border border-zinc-300/70 dark:border-white/[0.08] p-0.5 flex items-end overflow-hidden my-2">
                            <div
                              className={cn("w-full rounded-full bg-gradient-to-t transition-all duration-500", style.gradient)}
                              style={{ height: `${Math.max(cat.score, 6)}%` }}
                            />
                          </div>
                          <div>
                            <p className="text-base font-bold tabular-nums text-foreground">{cat.score}</p>
                            <p className="text-[10px] text-muted-foreground">/ 100</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                <div className="opacity-60 text-center">
                  <p className="text-xs text-muted-foreground italic text-center max-w-sm">
                    Select a competitor from the graph or comparison table below to view their category breakdown.
                  </p>
                </div>
              )}
            </div>

            {/* Proportional Score Summary Pills */}
            {categoryData.length > 0 && (
              <div className="mt-3 pt-3 border-t border-zinc-200/80 dark:border-white/[0.06] grid grid-cols-3 gap-2 relative z-10">
                {categoryData.map((cat) => (
                  <div
                    key={cat.subject}
                    className="rounded-lg bg-zinc-100/80 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.06] px-2.5 py-1.5 flex items-center justify-between gap-1"
                  >
                    <span className="text-[10px] sm:text-[11px] text-muted-foreground truncate">{cat.subject}</span>
                    <span className={cn("text-[11px] sm:text-xs font-bold tabular-nums", getScoreColor(cat.score))}>
                      {cat.score}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Detailed Comparison Table */}
        <div className="glass-card rounded-xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Detailed Comparison</h3>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Info className="w-3.5 h-3.5" />
              <span>Click a competitor to view detailed drill-down</span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-secondary/30">
                  <th className="px-5 py-4 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider w-[200px]">Competitor</th>
                  <th className="px-5 py-4 text-center text-xs font-bold text-muted-foreground uppercase tracking-wider">On-Page SEO</th>
                  <th className="px-5 py-4 text-center text-xs font-bold text-muted-foreground uppercase tracking-wider">Technical SEO</th>
                  <th className="px-5 py-4 text-center text-xs font-bold text-muted-foreground uppercase tracking-wider">Content SEO</th>
                  <th className="px-5 py-4 text-center text-xs font-bold text-muted-foreground uppercase tracking-wider">Overall</th>
                  <th className="px-5 py-4 w-[50px]"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-muted-foreground">
                      <div className="flex items-center justify-center gap-2">
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        Analyzing SEO landscape...
                      </div>
                    </td>
                  </tr>
                ) : (advisorData || []).map((item) => (
                  <React.Fragment key={item.id}>
                    <tr
                      className={cn(
                        "hover:bg-secondary/50 transition-colors cursor-pointer group",
                        expandedId === item.id && "bg-secondary/40"
                      )}
                      onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                    >
                      <td className="px-5 py-5">
                        <div className="font-semibold text-foreground group-hover:text-primary transition-colors break-words">{item.name}</div>
                        <div className="text-[10px] text-muted-foreground truncate max-w-[240px]">{item.url}</div>
                      </td>
                      <td className="px-5 py-5 text-center">
                        <div className="flex items-center justify-center gap-2">
                           <span className={cn("text-sm font-bold w-6", getScoreColor(item.scores.onPage))}>{item.scores.onPage}</span>
                           <Progress value={item.scores.onPage} className={cn("w-16 h-1.5", item.scores.onPage >= 80 ? "[&>div]:bg-success" : item.scores.onPage >= 60 ? "[&>div]:bg-warning" : "[&>div]:bg-destructive")} />
                        </div>
                      </td>
                      <td className="px-5 py-5 text-center">
                        <div className="flex items-center justify-center gap-2">
                           <span className={cn("text-sm font-bold w-6", getScoreColor(item.scores.technical))}>{item.scores.technical}</span>
                           <Progress value={item.scores.technical} className={cn("w-16 h-1.5", item.scores.technical >= 80 ? "[&>div]:bg-success" : item.scores.technical >= 60 ? "[&>div]:bg-warning" : "[&>div]:bg-destructive")} />
                        </div>
                      </td>
                      <td className="px-5 py-5 text-center">
                        <div className="flex items-center justify-center gap-2">
                           <span className={cn("text-sm font-bold w-6", getScoreColor(item.scores.content))}>{item.scores.content}</span>
                           <Progress value={item.scores.content} className={cn("w-16 h-1.5", item.scores.content >= 80 ? "[&>div]:bg-success" : item.scores.content >= 60 ? "[&>div]:bg-warning" : "[&>div]:bg-destructive")} />
                        </div>
                      </td>
                      <td className="px-5 py-5 text-center">
                        <div className="flex items-center justify-center gap-2">
                           <span className={cn("text-sm font-bold w-6 text-primary")}>{item.scores.overall}</span>
                        </div>
                      </td>
                      <td className="px-5 py-5 text-right">
                        {expandedId === item.id ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
                      </td>
                    </tr>

                    {/* Drill-down Section */}
                    {expandedId === item.id && (
                      <tr className="bg-secondary/20 animate-in fade-in slide-in-from-top-2 duration-200">
                        <td colSpan={6} className="px-10 py-8 border-y border-border/10">
                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                            {/* On-Page SEO Drill-down */}
                            <div className="space-y-5">
                              <h4 className="text-sm font-bold flex items-center gap-2 text-foreground">
                                <Gauge className="w-4 h-4 text-primary" />
                                On-Page SEO Breakdown
                              </h4>
                              <div className="space-y-4">
                                {item.details.onPage.checks.map((check, i) => (
                                  <div key={i} className="space-y-1.5">
                                    <div className="flex justify-between text-xs">
                                      <span className="text-muted-foreground">{check.label}</span>
                                      <span className={cn("font-bold", getScoreColor(check.score))}>{check.score}</span>
                                    </div>
                                    <Progress value={check.score} className="h-1.5" />
                                    {check.issue && (
                                      <p className="text-[10px] text-destructive flex items-center gap-1">
                                        <AlertCircle className="w-2.5 h-2.5" />
                                        {check.issue}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Technical SEO Drill-down */}
                            <div className="space-y-5">
                              <h4 className="text-sm font-bold flex items-center gap-2 text-foreground">
                                <Search className="w-4 h-4 text-accent" />
                                Technical SEO Checklist
                              </h4>
                              <div className="space-y-4">
                                {item.details.technical.checks.map((check, i) => (
                                  <div key={i} className="space-y-1.5">
                                    <div className="flex justify-between text-xs">
                                      <span className="text-muted-foreground">{check.label}</span>
                                      <span className={cn("font-bold", getScoreColor(check.score))}>{check.score}</span>
                                    </div>
                                    <Progress value={check.score} className="h-1.5" />
                                    {check.issue && (
                                      <p className="text-[10px] text-destructive flex items-center gap-1">
                                        <AlertCircle className="w-2.5 h-2.5" />
                                        {check.issue}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Content SEO Drill-down */}
                            <div className="space-y-5">
                              <h4 className="text-sm font-bold flex items-center gap-2 text-foreground">
                                <TrendingUp className="w-4 h-4 text-success" />
                                Content Strategy Insights
                              </h4>
                              <div className="space-y-4">
                                {item.details.content.checks.map((check, i) => (
                                  <div key={i} className="space-y-1.5">
                                    <div className="flex justify-between text-xs">
                                      <span className="text-muted-foreground">{check.label}</span>
                                      <span className={cn("font-bold", getScoreColor(check.score))}>{check.score}</span>
                                    </div>
                                    <Progress value={check.score} className="h-1.5" />
                                    {check.issue && (
                                      <p className="text-[10px] text-destructive flex items-center gap-1">
                                        <AlertCircle className="w-2.5 h-2.5" />
                                        {check.issue}
                                      </p>
                                    )}
                                  </div>
                                ))}
                                <div className="pt-4 bg-primary/5 rounded-lg p-3 border border-primary/10">
                                  <p className="text-[10px] font-bold text-primary uppercase mb-1">Top Real Finding</p>
                                  <p className="text-xs text-muted-foreground">
                                    {item.suggestions && item.suggestions.length > 0
                                      ? item.suggestions[0]
                                      : 'No SEO crawl findings recorded yet. Trigger a site rescan to audit all pages.'}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="metric-card">
            <div className="flex items-center gap-2 text-muted-foreground mb-3">
              <Search className="w-4 h-4" />
              <span className="text-sm">Avg. Landscape Score</span>
            </div>
            <p className="text-3xl font-bold text-foreground">
              {advisorData?.length ? Math.round(advisorData.reduce((acc, curr) => acc + curr.scores.overall, 0) / advisorData.length) : 0}
            </p>
          </div>
          <div className="metric-card">
            <div className="flex items-center gap-2 text-muted-foreground mb-3">
              <Target className="w-4 h-4" />
              <span className="text-sm">Critical &amp; High Issues</span>
            </div>
            <p className="text-3xl font-bold text-destructive">{totalCriticalIssues}</p>
          </div>
          <div className="metric-card">
            <div className="flex items-center gap-2 text-muted-foreground mb-3">
              <Link2 className="w-4 h-4" />
              <span className="text-xs sm:text-sm">Top Competitor</span>
            </div>
            <p className="text-base sm:text-lg font-bold text-foreground leading-snug break-words">
              {topCompetitor?.name || 'N/A'}
            </p>
          </div>
          <div className="metric-card">
            <div className="flex items-center gap-2 text-muted-foreground mb-3">
              <Gauge className="w-4 h-4" />
              <span className="text-sm">Scan Refresh</span>
            </div>
            <p className="text-lg font-medium text-foreground">Ready</p>
            <Button
              variant="ghost"
              size="sm"
              className="px-0 h-auto text-primary text-xs mt-1"
              onClick={() => {
                if (advisorData?.[0]?.id) {
                  setConfirmRescanTarget({ id: advisorData[0].id, name: advisorData[0].name });
                } else {
                  refetch();
                }
              }}
            >
              Request new scan
            </Button>
          </div>
        </div>
      </div>

      <ConfirmActionDialog
        open={!!confirmRescanTarget}
        onOpenChange={(open) => !open && setConfirmRescanTarget(null)}
        title="Rescan & Replace SEO Data?"
        description={`Rescanning ${confirmRescanTarget?.name || 'this site'} will crawl live pages again using the updated SEO analyzer and replace existing cached scores and findings.`}
        confirmLabel="Rescan & Replace"
        onConfirm={() => {
          if (confirmRescanTarget) {
            rescanCompetitor.mutate(confirmRescanTarget.id);
            setConfirmRescanTarget(null);
          }
        }}
      />
    </AppLayout>
  );
};

export default SEO;
