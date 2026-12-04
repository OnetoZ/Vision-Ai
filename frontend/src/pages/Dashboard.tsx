import { useState } from 'react';
import { Lightbulb, AlertTriangle, Loader2, RefreshCw, Gauge, TrendingUp, Search, ArrowUpRight, ChevronDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import AppLayout from '@/components/layout/AppLayout';
import Header from '@/components/layout/Header';
import MetricCard from '@/components/dashboard/MetricCard';
import ActivityFeed from '@/components/dashboard/ActivityFeed';
import InsightsPanel from '@/components/dashboard/InsightsPanel';
import AnalyticsChart from '@/components/dashboard/AnalyticsChart';
import { useCompetitors, useSEOGaps, type SEOGap } from '@/hooks/useCompetitors';
import { useInsights } from '@/hooks/useInsights';
import { useSEOAdvisor } from '@/hooks/useSEOAdvisor';
import { Button } from '@/components/ui/button';
import AddCompetitorModal from '@/components/competitors/AddCompetitorModal';

const Dashboard = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const { competitors, isLoading: competitorsLoading, refetch: refetchCompetitors } = useCompetitors();
  const { data: seoGaps, refetch: refetchGaps } = useSEOGaps();
  const { insights, generateInsights } = useInsights();
  const { data: advisorData } = useSEOAdvisor();

  const myCompany = competitors.find(c => c.competitor_type === 'self') || competitors[0];
  const mySEO = advisorData?.find(c => c.id === myCompany?.id) || advisorData?.[0];
  const overallScore = mySEO?.scores?.overall ?? 0;
  const contentScore = mySEO?.scores?.content ?? 0;
  const technicalScore = mySEO?.scores?.technical ?? 0;
  const rawGaps: SEOGap[] = Array.isArray(seoGaps) ? seoGaps : ((seoGaps as any)?.gaps || []);
  const highPriorityGaps = rawGaps.filter((g: SEOGap) => g?.severity === 'high' || g?.severity === 'critical').length;

  const handleRefresh = async () => {
    await Promise.all([
      refetchCompetitors(),
      refetchGaps()
    ]);
  };

  const formatLastScan = () => {
    if (!myCompany?.last_scanned_at) return 'Scan Now';
    try {
      const d = new Date(myCompany.last_scanned_at);
      if (isNaN(d.getTime())) return 'Scan Now';
      return `Last scanned ${formatDistanceToNow(d, { addSuffix: true })}`;
    } catch {
      return 'Scan Now';
    }
  };

  return (
    <AppLayout>
      <Header
        title="Dashboard"
        subtitle={`Welcome back! Here's the latest analysis for ${myCompany?.name || 'your company'}.`}
      />
      <div className="px-6 pb-6 pt-1 space-y-4">
        {/* Row 2: Quick Filter Pills (left) + Pill Search Input (right) matching reference */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="helios-pill-tab helios-pill-tab-active px-5 py-2"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => navigate('/competitors')}
              className="helios-pill-tab px-5 py-2"
            >
              Competitors
            </button>
            <button
              type="button"
              onClick={() => navigate('/gap-finder')}
              className="helios-pill-tab px-5 py-2"
            >
              Tools
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              className="helios-pill-tab px-4 py-2 gap-1.5"
              title="Refresh data"
            >
              <RefreshCw className={`w-3 h-3 ${competitorsLoading ? 'animate-spin' : ''}`} />
              <span>{formatLastScan()}</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchQuery.trim()) {
                  navigate(`/competitors?q=${encodeURIComponent(searchQuery.trim())}`);
                }
              }}
              className="relative flex-1 sm:w-64"
            >
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ask VisionAI or search..."
                className="w-full h-9 pl-9 pr-4 rounded-full bg-white/95 dark:bg-[#09080b] border border-zinc-300 dark:border-white/[0.12] text-xs text-zinc-900 dark:text-white placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-[#8f6b97]/60 dark:focus:border-[#c8a8ce]/50 transition-colors"
              />
            </form>
            <AddCompetitorModal />
          </div>
        </div>

        {/* Row 3: Exact 3-Column Asymmetric Bento Grid matching reference */}
        <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1fr_1.32fr] gap-4 items-stretch">
          {/* Column 1: Overall SEO Score + Insights Powered by AI CTA */}
          <div className="flex flex-col gap-4">
            {/* Top Card: Overall SEO Score (Total Holding layout) */}
            <div
              onClick={() => navigate('/seo')}
              className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#09080b] p-5 relative overflow-hidden cursor-pointer hover:border-[#8f6b97]/40 dark:hover:border-[#c8a8ce]/35 shadow-sm dark:shadow-none transition-all flex flex-col justify-between min-h-[140px]"
            >
              <div className="pointer-events-none absolute -right-4 -bottom-6 w-44 h-36 rounded-full bg-[#c8a8ce]/30 dark:bg-[#c8a8ce]/25 blur-2xl" />
              <div className="flex items-center justify-between gap-2 relative z-10">
                <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">Overall SEO</span>
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center rounded-full border border-zinc-300 dark:border-white/[0.18] bg-zinc-100 dark:bg-[#131117] px-3 py-0.5 text-[11px] text-zinc-700 dark:text-zinc-200">
                    {myCompany?.name ? myCompany.name.slice(0, 10) : 'Live'}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRefresh();
                    }}
                    aria-label="Refresh metrics"
                    className="w-6 h-6 rounded-full border border-zinc-300 dark:border-white/[0.18] bg-zinc-100 dark:bg-[#131117] flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:border-[#8f6b97]/45 dark:hover:border-[#c8a8ce]/45"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-4 relative z-10">
                <p className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-white tabular-nums">
                  {overallScore}
                  <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400 ml-1.5">/ 100</span>
                </p>
              </div>
            </div>

            {/* Bottom Card: Decisions / Insights Powered by AI (exact bottom-glow CTA layout) */}
            <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#09080b] p-5 relative overflow-hidden flex-1 flex flex-col justify-between text-center min-h-[196px] shadow-sm dark:shadow-none">
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-[radial-gradient(ellipse_at_bottom,rgba(160,112,172,0.28)_0%,rgba(148,108,158,0.12)_45%,transparent_75%)] dark:bg-[radial-gradient(ellipse_at_bottom,rgba(200,168,206,0.52)_0%,rgba(148,108,158,0.2)_45%,transparent_75%)]" />
              <div className="relative z-10 space-y-2 pt-1">
                <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white">
                  Insights Powered by AI
                </h3>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-[230px] mx-auto">
                  Move beyond guesswork with AI-driven SEO &amp; competitive insights tailored to your strategy.
                </p>
              </div>

              <div className="relative z-10 pt-4 pb-1 flex justify-center">
                <Button
                  onClick={() => generateInsights.mutate({})}
                  disabled={generateInsights.isPending}
                  className="rounded-full mauve-btn-primary px-5 h-9 text-xs"
                >
                  {generateInsights.isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Lightbulb className="w-3.5 h-3.5 mr-1.5" />
                      Explore AI Insights
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>

          {/* Column 2: AI Intelligences (Watchlist layout) */}
          <InsightsPanel />

          {/* Column 3: Key Metrics 2x2 Grid (My Portfolio layout) */}
          <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#09080b] p-5 flex flex-col justify-between shadow-sm dark:shadow-none">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white">Key Metrics</h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => navigate('/seo')}
                  className="helios-pill-tab py-1 px-3 text-[11px]"
                >
                  See all
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/seo')}
                  aria-label="Open SEO Insights"
                  className="w-7 h-7 rounded-full border border-zinc-300 dark:border-white/[0.15] bg-zinc-100 dark:bg-[#131117] flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:border-[#8f6b97]/45 dark:hover:border-[#c8a8ce]/45 hover:text-zinc-950 dark:hover:text-white transition-colors"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 flex-1">
              <MetricCard
                title="SEO Score"
                value={overallScore}
                valueSuffix="/100"
                change={overallScore - 50}
                changeLabel="Score"
                icon={<Gauge className="w-4 h-4" />}
                variant={overallScore >= 80 ? 'success' : overallScore >= 60 ? 'warning' : 'danger'}
                onClick={() => navigate('/seo')}
              />
              <MetricCard
                title="Content"
                value={contentScore}
                valueSuffix="/100"
                change={contentScore - 50}
                changeLabel="Quality"
                icon={<TrendingUp className="w-4 h-4" />}
                variant={contentScore >= 80 ? 'success' : contentScore >= 60 ? 'warning' : 'danger'}
                onClick={() => navigate('/seo')}
              />
              <MetricCard
                title="Technical"
                value={technicalScore}
                valueSuffix="/100"
                change={technicalScore - 50}
                changeLabel="Health"
                icon={<Search className="w-4 h-4" />}
                variant={technicalScore >= 80 ? 'success' : technicalScore >= 60 ? 'warning' : 'danger'}
                onClick={() => navigate('/seo')}
              />
              <MetricCard
                title="Alerts"
                value={highPriorityGaps}
                change={0}
                changeLabel={`Gaps ${rawGaps.length}`}
                icon={<AlertTriangle className="w-4 h-4" />}
                variant={highPriorityGaps > 0 ? "danger" : "success"}
                onClick={() => navigate('/gap-finder')}
              />
            </div>
          </div>
        </div>

        {/* Row 4: Full-Width Bottom Performance Chart */}
        <AnalyticsChart showOnlySelf={true} />

        {/* Activity Timeline */}
        <ActivityFeed />
      </div>
    </AppLayout>
  );
};

export default Dashboard;
