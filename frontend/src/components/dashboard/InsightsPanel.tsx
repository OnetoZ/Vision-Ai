import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Lightbulb, TrendingUp, AlertTriangle, Search, Globe } from 'lucide-react';
import { useInsights } from '@/hooks/useInsights';
import { useSEOGaps, useCompetitors, type SEOGap } from '@/hooks/useCompetitors';
import { useSEOAdvisor } from '@/hooks/useSEOAdvisor';
import { Button } from '@/components/ui/button';

interface IntelligenceRow {
  id: string;
  title: string;
  subtitle: string;
  rightTop: string;
  rightBottom: string;
  isPositive: boolean;
  isHigh: boolean;
  isActioned: boolean;
  kind: 'insight' | 'gap' | 'seo' | 'competitor';
  link: string;
}

const InsightsPanel = () => {
  const navigate = useNavigate();
  const { insights, isLoading, generateInsights } = useInsights();
  const { data: seoGaps } = useSEOGaps();
  const { data: advisorData } = useSEOAdvisor();
  const { competitors } = useCompetitors();
  const [filter, setFilter] = useState<'all' | 'high' | 'actioned'>('all');

  const combinedRows = useMemo<IntelligenceRow[]>(() => {
    const rows: IntelligenceRow[] = [];

    for (const insight of insights || []) {
      const priority = (insight.priority || 'medium').toLowerCase();
      rows.push({
        id: `insight-${insight.id || rows.length}`,
        title: insight.title || 'AI Strategy Insight',
        subtitle: (insight.category || insight.insight_type || 'AI Strategy').toUpperCase(),
        rightTop: priority.charAt(0).toUpperCase() + priority.slice(1),
        rightBottom: insight.is_actioned ? 'Done' : '+Active',
        isPositive: Boolean(insight.is_actioned) || priority !== 'high',
        isHigh: priority === 'high' || priority === 'critical',
        isActioned: Boolean(insight.is_actioned),
        kind: 'insight',
        link: '/insights',
      });
    }

    // Fill with real SEO gaps and site scores when fewer than 4 AI insights exist yet
    const rawGaps: SEOGap[] = Array.isArray(seoGaps) ? seoGaps : ((seoGaps as any)?.gaps || []);
    for (const gap of rawGaps as any[]) {
      if (rows.length >= 6) break;
      const sev = (gap.severity || 'medium').toLowerCase();
      rows.push({
        id: `gap-${gap.id || rows.length}`,
        title: gap.issue_type || 'SEO Opportunity',
        subtitle: (gap.company || gap.competitor_scans?.competitors?.name || 'SEO GAP').toUpperCase(),
        rightTop: sev.toUpperCase(),
        rightBottom: sev === 'high' || sev === 'critical' ? 'Action' : 'Monitor',
        isPositive: sev !== 'high' && sev !== 'critical',
        isHigh: sev === 'high' || sev === 'critical',
        isActioned: false,
        kind: 'gap',
        link: '/gap-finder',
      });
    }

    for (const site of advisorData || []) {
      if (rows.length >= 6) break;
      const score = site.scores?.overall ?? 0;
      rows.push({
        id: `seo-${site.id}`,
        title: site.name || 'Site Audit',
        subtitle: 'SEO AUDIT SCORE',
        rightTop: `${score}/100`,
        rightBottom: score >= 70 ? `+${score - 50}%` : `${score - 50}%`,
        isPositive: score >= 60,
        isHigh: score < 60,
        isActioned: score >= 75,
        kind: 'seo',
        link: '/seo',
      });
    }

    for (const comp of competitors || []) {
      if (rows.length >= 6) break;
      if (rows.some((r) => r.title === comp.name)) continue;
      rows.push({
        id: `comp-${comp.id}`,
        title: comp.name,
        subtitle: (comp.competitor_type || 'TRACKED').toUpperCase(),
        rightTop: 'Tracked',
        rightBottom: 'Live',
        isPositive: true,
        isHigh: false,
        isActioned: true,
        kind: 'competitor',
        link: '/competitors',
      });
    }

    return rows;
  }, [insights, seoGaps, advisorData, competitors]);

  const filtered = combinedRows.filter((item) => {
    if (filter === 'high') return item.isHigh;
    if (filter === 'actioned') return item.isActioned;
    return true;
  });

  const displayRows = filtered.slice(0, 4);

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#09080b] p-5 space-y-4 h-full shadow-sm dark:shadow-none">
        <div className="flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white">AI Intelligences</h3>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">Analyzing market signals...</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#09080b] p-5 flex flex-col h-full shadow-sm dark:shadow-none">
      {/* Header matching Watchlist card */}
      <div className="space-y-3 mb-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white">AI Intelligences</h3>
          <div className="flex items-center gap-2">
            {(!insights || insights.length === 0) && (
              <button
                type="button"
                onClick={() => generateInsights.mutate({})}
                disabled={generateInsights.isPending}
                className="text-[11px] text-[#7c5286] dark:text-[#d4b8db] hover:text-zinc-900 dark:hover:text-white transition-colors"
              >
                {generateInsights.isPending ? 'Generating...' : '+ Generate'}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/insights')}
              className="text-[11px] text-zinc-500 dark:text-zinc-400 hover:text-[#7c5286] dark:hover:text-[#dfc4e5] transition-colors"
            >
              See all
            </button>
          </div>
        </div>

        {/* 3 Filter Pills matching Most Viewed | Gain | Lose */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`helios-pill-tab py-1 px-3 text-[11px] ${filter === 'all' ? 'helios-pill-tab-active' : ''}`}
          >
            Most Viewed
          </button>
          <button
            type="button"
            onClick={() => setFilter('high')}
            className={`helios-pill-tab py-1 px-3 text-[11px] ${filter === 'high' ? 'helios-pill-tab-active' : ''}`}
          >
            Priority
          </button>
          <button
            type="button"
            onClick={() => setFilter('actioned')}
            className={`helios-pill-tab py-1 px-3 text-[11px] ${filter === 'actioned' ? 'helios-pill-tab-active' : ''}`}
          >
            Active
          </button>
        </div>
      </div>

      {/* 4 Clean List Rows matching Watchlist */}
      <div className="flex-1 flex flex-col justify-center">
        {displayRows.length === 0 ? (
          <div className="text-center py-6">
            <Lightbulb className="w-8 h-8 text-zinc-400 dark:text-zinc-500 mx-auto mb-2 opacity-60" />
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-3">
              {combinedRows.length > 0 ? 'No matching intelligence items in this view.' : 'No intelligence items yet.'}
            </p>
            {combinedRows.length === 0 && (
              <Button size="sm" className="rounded-full mauve-btn-primary px-4" onClick={() => generateInsights.mutate({})} disabled={generateInsights.isPending}>
                {generateInsights.isPending ? 'Generating...' : 'Generate Insights'}
              </Button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-zinc-200/80 dark:divide-white/[0.06]">
            {displayRows.map((row) => (
              <div
                key={row.id}
                onClick={() => navigate(row.link)}
                className="py-2.5 first:pt-1.5 last:pb-1 flex items-center justify-between gap-3 cursor-pointer group hover:bg-zinc-100/80 dark:hover:bg-white/[0.025] rounded-lg px-1.5 -mx-1.5 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-[#19161f] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center shrink-0 text-[#6b4675] dark:text-[#dfc4e5]">
                    {row.kind === 'gap' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                    ) : row.kind === 'seo' ? (
                      <Search className="w-3.5 h-3.5" />
                    ) : row.kind === 'competitor' ? (
                      <Globe className="w-3.5 h-3.5" />
                    ) : row.isHigh ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-zinc-900 dark:text-white group-hover:text-[#6b4675] dark:group-hover:text-[#dfc4e5] transition-colors truncate">
                      {row.title}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-zinc-500 truncate">
                      {row.subtitle}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-white">
                    {row.rightTop}
                  </p>
                  <p className={`text-[10px] font-medium ${row.isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    {row.rightBottom}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default InsightsPanel;
