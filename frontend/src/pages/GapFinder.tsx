import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';
import Header from '@/components/layout/Header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Target,
  Loader2,
  Search,
  Sparkles,
  Zap,
  ArrowRight,
  Layers,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  BarChart,
  Globe,
} from 'lucide-react';
import { useGapFinder } from '@/hooks/useGapFinder';
import { cn } from '@/lib/utils';
import { useCompetitors } from '@/hooks/useCompetitors';
import ConfirmActionDialog from '@/components/ConfirmActionDialog';

export interface GeneralGap {
  title: string;
  description: string;
  impact: 'High' | 'Medium' | 'Low';
  effort: 'High' | 'Medium' | 'Low';
  company?: string;
}

export interface TopicComparison {
  topic: string;
  best_competitor: string;
  best_practice: string;
  my_company_situation: string;
  improvements: { action: string; impact: string }[];
}

export interface FinalSuggestion {
  category: string;
  suggestion: string;
}

const GapFinder = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'all' | 'features' | 'pricing' | 'quick-wins'>('all');
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const { data: analysis, isLoading, generateAnalysis, isGenerating } = useGapFinder();
  const { competitors } = useCompetitors();

  // Combine feature and pricing gaps from hook
  const featureGaps = analysis?.feature_gaps || [];
  const pricingGaps = analysis?.pricing_gaps || [];
  const allWebsiteGaps: GeneralGap[] = [...featureGaps, ...pricingGaps];
  const quickWinGaps = allWebsiteGaps.filter(
    (g) => g.impact?.toLowerCase() === 'high' && g.effort?.toLowerCase() === 'low'
  );

  const getImpactColor = (impact: string = 'medium') => {
    switch (impact.toLowerCase()) {
      case 'high': return 'text-destructive border-destructive/30 bg-destructive/10';
      case 'medium': return 'text-amber-500 border-amber-500/30 bg-amber-500/10';
      case 'low': return 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10';
      default: return 'text-muted-foreground border-border bg-secondary';
    }
  };

  const getEffortColor = (effort: string = 'medium') => {
    switch (effort.toLowerCase()) {
      case 'high': return 'text-destructive border-destructive/30 bg-destructive/10';
      case 'medium': return 'text-amber-500 border-amber-500/30 bg-amber-500/10';
      case 'low': return 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10';
      default: return 'text-muted-foreground border-border bg-secondary';
    }
  };

  const getPriorityInfo = (impact: string = 'medium', effort: string = 'medium') => {
    const i = impact.toLowerCase();
    const e = effort.toLowerCase();

    if (i === 'high' && e === 'low') {
      return { label: 'Quick Win', color: 'bg-primary/10 text-primary border-primary/20', icon: Zap };
    }
    if (i === 'high') {
      return { label: 'Strategic Priority', color: 'bg-destructive/10 text-destructive border-destructive/20', icon: Target };
    }
    if (i === 'medium' && (e === 'low' || e === 'medium')) {
      return { label: 'Consider', color: 'bg-amber-500/10 text-amber-500 border-amber-500/20', icon: Layers };
    }
    return { label: 'Secondary', color: 'bg-secondary text-muted-foreground border-border', icon: CheckCircle2 };
  };

  return (
    <AppLayout>
      <Header
        title="Market Gap Finder"
        subtitle="Deep competitive analysis and strategic growth opportunities"
      >
        <Button
          onClick={() => {
            if (allWebsiteGaps.length > 0) {
              setConfirmRegenerate(true);
            } else {
              generateAnalysis();
            }
          }}
          disabled={isGenerating || competitors?.length === 0}
          className="rounded-full mauve-btn-primary px-4 h-9 text-xs gap-2"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Analyzing Market...
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              Run AI Gap Analysis
            </>
          )}
        </Button>
      </Header>

      <div className="p-6 space-y-5">
        {/* AI Insight Summary Banner */}
        <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#09080b] p-5 relative overflow-hidden shadow-sm dark:shadow-none">
          <div className="pointer-events-none absolute -right-10 -bottom-10 w-56 h-36 rounded-full bg-[#c8a8ce]/25 dark:bg-[#c8a8ce]/15 blur-2xl" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="mauve-icon-box w-10 h-10 rounded-xl shrink-0">
                <Sparkles className="w-5 h-5 text-[#6b4675] dark:text-[#dfc4e5]" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-white">AI Opportunity Intelligence</h3>
                <p className="text-zinc-600 dark:text-zinc-400 text-xs mt-1 leading-relaxed">
                  Analyzing market positioning across {competitors?.length || 0} competitors. Discover feature whitespace, pricing discrepancies, and positioning advantages.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="mauve-pill">{allWebsiteGaps.length} Total Gaps</span>
              <span className="mauve-pill">{competitors?.length || 0} Tracked</span>
            </div>
          </div>
        </div>

        {/* Enhanced Pill Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-zinc-200 dark:border-white/[0.08] bg-zinc-100/90 dark:bg-[#09080b] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-medium transition-all flex items-center gap-1.5',
                activeTab === 'all'
                  ? 'helios-pill-tab-active text-white'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              )}
            >
              <span>All Gaps</span>
              <span className="px-1.5 py-0.2 rounded-full bg-black/[0.08] dark:bg-white/[0.08] text-[10px]">{allWebsiteGaps.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('features')}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-medium transition-all flex items-center gap-1.5',
                activeTab === 'features'
                  ? 'helios-pill-tab-active text-white'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              )}
            >
              <Target className="w-3 h-3" />
              <span>Feature Whitespace</span>
              <span className="px-1.5 py-0.2 rounded-full bg-black/[0.08] dark:bg-white/[0.08] text-[10px]">{featureGaps.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pricing')}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-medium transition-all flex items-center gap-1.5',
                activeTab === 'pricing'
                  ? 'helios-pill-tab-active text-white'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              )}
            >
              <BarChart className="w-3 h-3" />
              <span>Pricing Gaps</span>
              <span className="px-1.5 py-0.2 rounded-full bg-black/[0.08] dark:bg-white/[0.08] text-[10px]">{pricingGaps.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('quick-wins')}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-medium transition-all flex items-center gap-1.5',
                activeTab === 'quick-wins'
                  ? 'helios-pill-tab-active text-white'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              )}
            >
              <Zap className="w-3 h-3" />
              <span>Quick Wins</span>
              <span className="px-1.5 py-0.2 rounded-full bg-black/[0.08] dark:bg-white/[0.08] text-[10px]">{quickWinGaps.length}</span>
            </button>
          </div>
        </div>

        <div>
            {isGenerating || isLoading ? (
              <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#09080b] p-16 text-center shadow-sm dark:shadow-none">
                <div className="relative w-14 h-14 mx-auto mb-4">
                  <div className="absolute inset-0 border-4 border-[#8f6b97]/20 dark:border-[#c8a8ce]/20 rounded-full" />
                  <div className="absolute inset-0 border-4 border-[#7c5286] dark:border-[#c8a8ce] border-t-transparent rounded-full animate-spin" />
                  <Sparkles className="w-5 h-5 text-[#6b4675] dark:text-[#dfc4e5] absolute inset-0 m-auto animate-pulse" />
                </div>
                <h3 className="text-lg font-semibold text-zinc-900 dark:text-white mb-1">Generating Gap Intelligence...</h3>
                <p className="text-zinc-600 dark:text-zinc-400 text-xs max-w-sm mx-auto">
                  AI is analyzing market signals, competitor pricing tiers, and product feature parity.
                </p>
                {competitors.length === 0 ? (
                  <Button size="sm" className="rounded-full mauve-btn-primary px-5" onClick={() => navigate('/competitors')}>
                    Add Competitors
                  </Button>
                ) : (
                  <Button size="sm" className="rounded-full mauve-btn-primary px-5" onClick={() => generateAnalysis()} disabled={isGenerating}>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Run AI Gap Analysis Now
                  </Button>
                )}
              </div>
            ) : allWebsiteGaps.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#09080b] p-12 text-center relative overflow-hidden shadow-sm dark:shadow-none">
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-[radial-gradient(ellipse_at_bottom,rgba(160,112,172,0.18)_0%,transparent_72%)] dark:bg-[radial-gradient(ellipse_at_bottom,rgba(200,168,206,0.28)_0%,transparent_72%)]" />
                <div className="relative z-10">
                  <div className="mauve-icon-box w-12 h-12 rounded-2xl mx-auto mb-4">
                    <Search className="w-5 h-5 text-[#6b4675] dark:text-[#dfc4e5]" />
                  </div>
                  <h3 className="text-lg font-semibold text-zinc-900 dark:text-white mb-1">No Market Gaps Generated Yet</h3>
                  <p className="text-zinc-600 dark:text-zinc-400 text-xs max-w-md mx-auto mb-6">
                    {competitors.length === 0
                      ? 'Add competitors first to enable automated gap analysis.'
                      : 'Run AI Gap Analysis to evaluate feature deficits and market opportunities.'}
                  </p>
                  {competitors.length === 0 ? (
                    <Button size="sm" className="rounded-full mauve-btn-primary px-5" onClick={() => navigate('/competitors')}>
                      Add Competitors
                    </Button>
                  ) : (
                    <Button size="sm" className="rounded-full mauve-btn-primary px-5" onClick={() => generateAnalysis()} disabled={isGenerating}>
                      <Sparkles className="w-4 h-4 mr-2" />
                      Run AI Gap Analysis Now
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Feature Gaps Section */}
                {(activeTab === 'all' || activeTab === 'features') && featureGaps.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4 text-[#6b4675] dark:text-[#dfc4e5]" />
                      <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Feature &amp; Capability Whitespace</h2>
                    </div>
                    <div className="grid grid-cols-1 gap-3">
                      {featureGaps.map((gap, idx) => (
                        <GeneralGapCard
                          key={`feature-${idx}`}
                          gap={gap}
                          getPriorityInfo={getPriorityInfo}
                          getImpactColor={getImpactColor}
                          getEffortColor={getEffortColor}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* Pricing Gaps Section */}
                {(activeTab === 'all' || activeTab === 'pricing') && pricingGaps.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <BarChart className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                      <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Pricing &amp; Packaging Gaps</h2>
                    </div>
                    <div className="grid grid-cols-1 gap-3">
                      {pricingGaps.map((gap, idx) => (
                        <GeneralGapCard
                          key={`pricing-${idx}`}
                          gap={gap}
                          getPriorityInfo={getPriorityInfo}
                          getImpactColor={getImpactColor}
                          getEffortColor={getEffortColor}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* Quick Wins Section */}
                {activeTab === 'quick-wins' && (
                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Zap className="w-4 h-4 text-[#6b4675] dark:text-[#dfc4e5]" />
                      <h2 className="text-base font-semibold text-zinc-900 dark:text-white">High-Impact Quick Wins</h2>
                    </div>
                    {quickWinGaps.length === 0 ? (
                      <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#09080b] p-8 text-center text-xs text-zinc-600 dark:text-zinc-400">
                        No low-effort high-impact quick wins found in this analysis.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3">
                        {quickWinGaps.map((gap, idx) => (
                          <GeneralGapCard
                            key={`qw-${idx}`}
                            gap={gap}
                            getPriorityInfo={getPriorityInfo}
                            getImpactColor={getImpactColor}
                            getEffortColor={getEffortColor}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                )}
              </div>
            )}
          </div>
      </div>

      <ConfirmActionDialog
        open={confirmRegenerate}
        onOpenChange={setConfirmRegenerate}
        title="Replace Existing Gap Analysis?"
        description={`You already have ${allWebsiteGaps.length} cached competitive gap(s) saved. Re-running AI Gap Analysis will check live sites and replace the old gap data with fresh results.`}
        confirmLabel="Re-run & Replace"
        onConfirm={() => generateAnalysis()}
      />
    </AppLayout>
  );
};

const GeneralGapCard = ({
  gap,
  getPriorityInfo,
  getImpactColor,
  getEffortColor,
}: {
  gap: GeneralGap;
  getPriorityInfo: any;
  getImpactColor: any;
  getEffortColor: any;
}) => {
  const priority = getPriorityInfo(gap.impact, gap.effort);
  const PriorityIcon = priority.icon;

  return (
    <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#09080b] hover:border-[#8f6b97]/40 dark:hover:border-[#c8a8ce]/35 shadow-sm dark:shadow-none transition-all">
      <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-foreground text-sm">{gap.title}</h3>
            <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-1', priority.color)}>
              <PriorityIcon className="w-2.5 h-2.5" />
              {priority.label}
            </span>
            {gap.company && (
              <span className="text-[10px] text-muted-foreground bg-secondary px-2 py-0.5 rounded border border-border">
                {gap.company}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">{gap.description}</p>
        </div>

        <div className="flex items-center gap-4 shrink-0 border-t md:border-t-0 md:border-l border-border/50 pt-2 md:pt-0 md:pl-4">
          <div className="text-right">
            <p className="text-[10px] text-muted-foreground font-semibold">Impact</p>
            <span className={cn('text-xs font-bold px-2 py-0.5 rounded border inline-block mt-0.5', getImpactColor(gap.impact))}>
              {gap.impact}
            </span>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-muted-foreground font-semibold">Effort</p>
            <span className={cn('text-xs font-bold px-2 py-0.5 rounded border inline-block mt-0.5', getEffortColor(gap.effort))}>
              {gap.effort}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GapFinder;
