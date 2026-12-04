import React, { useState } from 'react';
import { useTheme } from 'next-themes';
import { Info, Zap, Shield, Target, Sparkles, RefreshCw, Download } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import Header from '@/components/layout/Header';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { usePriceMonitor } from '@/hooks/usePriceMonitor';
import ConfirmActionDialog from '@/components/ConfirmActionDialog';
import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

const Pricing = () => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== 'light';
  const [planTab, setPlanTab] = useState<'all' | 'priced' | 'custom'>('all');
  const [confirmRescan, setConfirmRescan] = useState(false);
  const { data: monitorData = [], isLoading, extractPricing } = usePriceMonitor();

  const allPlans = monitorData.flatMap((c) =>
    c.plans.map((p) => ({ ...p, competitorName: c.name }))
  );
  const pricedPlans = allPlans.filter((p) => p.price !== null && p.price > 0);
  const customPlans = allPlans.filter((p) => p.price === null);
  const filteredMonitorData = monitorData
    .map((item) => ({
      ...item,
      plans: item.plans.filter((p) => {
        if (planTab === 'priced') return p.price !== null && p.price > 0;
        if (planTab === 'custom') return p.price === null;
        return true;
      }),
    }))
    .filter((item) => item.plans.length > 0);
  const visiblePlansCount = filteredMonitorData.reduce((sum, item) => sum + item.plans.length, 0);
  const entryAvg = pricedPlans.length
    ? Math.round(pricedPlans.reduce((sum, p) => sum + (p.price || 0), 0) / pricedPlans.length)
    : 0;
  const primaryCurrency = pricedPlans[0]?.currency || '';

  const getStrategyIcon = (strategy: string) => {
    if (strategy.toLowerCase().includes('aggressive')) return <Zap className="w-4 h-4 text-warning" />;
    if (strategy.toLowerCase().includes('public')) return <Shield className="w-4 h-4 text-primary" />;
    if (strategy.toLowerCase().includes('custom')) return <Sparkles className="w-4 h-4 text-[#7c5286] dark:text-[#dfc4e5]" />;
    return <Target className="w-4 h-4 text-success" />;
  };

  const getTierBadge = (tier: string) => {
    switch (tier) {
      case 'Entry': return 'bg-secondary text-muted-foreground';
      case 'Mid': return 'bg-primary/10 text-primary border-primary/20';
      case 'Premium': return 'bg-[#c8a8ce]/20 dark:bg-[#c8a8ce]/15 text-[#6b4675] dark:text-[#dfc4e5] border-[#8f6b97]/30 dark:border-[#c8a8ce]/30';
      case 'Enterprise': return 'bg-success/10 text-success border-success/20';
      default: return 'bg-secondary';
    }
  };

  const chartData = monitorData
    .filter((item) => item.plans.some((p) => p.price !== null && p.price > 0))
    .map((item) => ({
      name: item.name,
      entry: item.plans[0]?.price || 0,
      mid: item.plans[1]?.price || 0,
    }));

  const handleExportPricing = () => {
    if (allPlans.length === 0) return;
    const blob = new Blob([JSON.stringify(monitorData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vision-pricing-analysis.json';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Real pricing data exported as JSON!');
  };

  return (
    <AppLayout>
      <Header
        title="Pricing Analysis"
        subtitle="Real pricing tiers extracted directly from tracked competitor websites"
      >
        <Button
          size="sm"
          onClick={() => {
            if (allPlans.length > 0) {
              setConfirmRescan(true);
            } else {
              extractPricing.mutate();
            }
          }}
          disabled={extractPricing.isPending}
          className="rounded-full mauve-btn-primary gap-1.5 h-8 px-4 text-xs"
        >
          <RefreshCw className={cn("w-3.5 h-3.5", extractPricing.isPending && "animate-spin")} />
          {extractPricing.isPending ? 'Scanning Pricing Pages...' : 'Scan Real Pricing'}
        </Button>
      </Header>

      <div className="p-6 space-y-6">
        {/* Highlighted Page Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-zinc-200 dark:border-white/[0.08] bg-zinc-100/90 dark:bg-[#09080b] p-1">
            <button
              type="button"
              onClick={() => setPlanTab('all')}
              className={cn(
                'rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap transition-all flex items-center gap-1.5',
                planTab === 'all' ? 'helios-pill-tab-active' : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              )}
            >
              <span>All Plans</span>
              <span className="px-1.5 rounded-full bg-black/[0.08] dark:bg-white/[0.12] text-[10px]">{allPlans.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setPlanTab('priced')}
              className={cn(
                'rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap transition-all flex items-center gap-1.5',
                planTab === 'priced' ? 'helios-pill-tab-active' : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              )}
            >
              <span>Priced Tiers</span>
              <span className="px-1.5 rounded-full bg-black/[0.08] dark:bg-white/[0.12] text-[10px]">{pricedPlans.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setPlanTab('custom')}
              className={cn(
                'rounded-full px-3 py-1 text-[11px] font-medium whitespace-nowrap transition-all flex items-center gap-1.5',
                planTab === 'custom' ? 'helios-pill-tab-active' : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              )}
            >
              <span>Custom / Contact</span>
              <span className="px-1.5 rounded-full bg-black/[0.08] dark:bg-white/[0.12] text-[10px]">{customPlans.length}</span>
            </button>
          </div>
        </div>

        {/* Price Monitor Table */}
        <div className="glass-card rounded-2xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-zinc-200/80 dark:border-white/[0.07] flex items-center justify-between flex-wrap gap-2">
            <h3 className="font-semibold text-foreground">Extracted Pricing Plans ({visiblePlansCount})</h3>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Info className="w-3.5 h-3.5" />
              <span>Only real public pricing extracted from live websites is displayed</span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-secondary/30">
                  <th className="px-5 py-4 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">Site</th>
                  <th className="px-5 py-4 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider">Plan</th>
                  <th className="px-5 py-4 text-center text-xs font-bold text-muted-foreground uppercase tracking-wider">Price</th>
                  <th className="px-5 py-4 text-center text-xs font-bold text-muted-foreground uppercase tracking-wider">Tier</th>
                  <th className="px-5 py-4 text-center text-xs font-bold text-muted-foreground uppercase tracking-wider">Extracted</th>
                  <th className="px-5 py-4 text-center text-xs font-bold text-muted-foreground uppercase tracking-wider">Model</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-muted-foreground">
                      <div className="flex items-center justify-center gap-2">
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        Loading extracted pricing data...
                      </div>
                    </td>
                  </tr>
                ) : visiblePlansCount === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">
                      <p className="font-medium text-foreground mb-1">
                        {allPlans.length > 0 ? 'No plans match the selected tab' : 'No public pricing plans extracted yet'}
                      </p>
                      <p className="text-xs mb-4">Click &quot;Scan Real Pricing&quot; above to inspect your competitors&apos; /pricing and /plans pages live.</p>
                      <Button size="sm" className="rounded-full mauve-btn-primary px-5" onClick={() => extractPricing.mutate()} disabled={extractPricing.isPending}>
                        <RefreshCw className={cn("w-3.5 h-3.5 mr-2", extractPricing.isPending && "animate-spin")} />
                        Scan Real Pricing Now
                      </Button>
                    </td>
                  </tr>
                ) : (
                  filteredMonitorData.map((item) =>
                    item.plans.map((plan, idx) => (
                      <tr key={plan.id} className="hover:bg-secondary/50 transition-colors group">
                        <td className="px-5 py-4">
                          {idx === 0 && (
                            <div>
                              <div className="font-semibold text-foreground">{item.name}</div>
                              <div className="text-[10px] text-muted-foreground">{item.url}</div>
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <div className="text-sm text-foreground font-medium">{plan.name}</div>
                          {plan.source_url && (
                            <a
                              href={plan.source_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[10px] text-primary/80 hover:underline block truncate max-w-[220px]"
                            >
                              {plan.source_url}
                            </a>
                          )}
                        </td>
                        <td className="px-5 py-4 text-center">
                          <span className="text-sm font-bold text-foreground">
                            {plan.price !== null
                              ? plan.price === 0
                                ? `Free (${plan.currency || '$'}0)`
                                : `${plan.currency}${plan.price.toLocaleString()}${plan.billing_period ? ` / ${plan.billing_period}` : ''}`
                              : 'Custom / Contact Sales'}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <Badge variant="outline" className={cn("text-[10px] uppercase font-bold px-2 py-0", getTierBadge(plan.tier))}>
                            {plan.tier}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-center text-xs text-muted-foreground">
                          {plan.lastChange}
                        </td>
                        <td className="px-5 py-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {getStrategyIcon(plan.strategy)}
                            <span className="text-xs font-semibold text-foreground">{plan.strategy}</span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Chart */}
          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-semibold text-zinc-900 dark:text-white">Tier Price Comparison</h3>
              <div className="flex gap-4 text-[10px] uppercase font-bold text-zinc-600 dark:text-zinc-300">
                <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-[#7c5286] dark:bg-[#d8b9de]" /> Plan 1</div>
                <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-[#8b7f93]" /> Plan 2</div>
              </div>
            </div>
            <div className="h-[250px]">
              {chartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-muted-foreground text-center">
                  No numeric public pricing found yet. Run &quot;Scan Real Pricing&quot; to populate chart.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsBarChart data={chartData} barGap={6} margin={{ top: 8, right: 16, left: 4, bottom: 8 }}>
                    <defs>
                      <linearGradient id="pricingBarPlan1" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={isDark ? '#ead2ef' : '#9d6ca8'} stopOpacity={0.95} />
                        <stop offset="100%" stopColor={isDark ? '#9e78a6' : '#653d6f'} stopOpacity={0.75} />
                      </linearGradient>
                      <linearGradient id="pricingBarPlan2" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#a196aa" stopOpacity={0.9} />
                        <stop offset="100%" stopColor="#6c6274" stopOpacity={0.65} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(24,24,27,0.08)'} vertical={false} />
                    <XAxis dataKey="name" interval={0} axisLine={false} tickLine={false} tick={{ fill: isDark ? '#c4bccb' : '#3f3f46', fontSize: 11, fontWeight: 500 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: isDark ? '#8b8392' : '#52525b', fontSize: 11 }} />
                    <Tooltip
                      formatter={(value: any, name: any) => [`${primaryCurrency}${Number(value).toLocaleString()}`, name === 'entry' ? 'Plan 1' : 'Plan 2']}
                      contentStyle={{
                        backgroundColor: isDark ? '#16131a' : '#ffffff',
                        color: isDark ? '#f4f4f5' : '#18181b',
                        border: isDark ? '1px solid rgba(200,168,206,0.3)' : '1px solid rgba(113,113,122,0.25)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="entry" fill="url(#pricingBarPlan1)" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="mid" fill="url(#pricingBarPlan2)" radius={[6, 6, 0, 0]} maxBarSize={36} />
                  </RechartsBarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Pricing Summary */}
          <div className="glass-card rounded-xl p-5">
            <h3 className="font-semibold text-foreground mb-4">Real Pricing Telemetry</h3>
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-primary/5 border border-primary/10">
                <h4 className="text-xs font-bold text-primary uppercase mb-1">Extraction Status</h4>
                <p className="text-sm text-foreground font-medium">
                  {allPlans.length > 0
                    ? `Detected ${allPlans.length} live pricing plan(s) across ${monitorData.length} tracked site(s).`
                    : 'No extracted plans stored yet. Run a live pricing scan or add sites with public pricing pages.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 rounded-lg border border-border bg-secondary/20">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold mb-1">Avg. Listed Price</p>
                  <p className="text-xl font-bold text-foreground">
                    {pricedPlans.length > 0 ? `${primaryCurrency}${entryAvg.toLocaleString()}` : 'N/A'}
                  </p>
                </div>
                <div className="p-3 rounded-lg border border-border bg-secondary/20">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold mb-1">Contact Sales Tiers</p>
                  <p className="text-xl font-bold text-warning">
                    {allPlans.filter((p) => p.price === null).length}
                  </p>
                </div>
              </div>

              <Button
                onClick={handleExportPricing}
                disabled={allPlans.length === 0}
                className="w-full bg-secondary hover:bg-secondary/80 text-foreground border border-border gap-2"
              >
                <Download className="w-4 h-4" />
                Export Real Pricing JSON
              </Button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmActionDialog
        open={confirmRescan}
        onOpenChange={setConfirmRescan}
        title="Replace Cached Pricing Data?"
        description={`You currently have ${allPlans.length} cached pricing tier(s) stored. Re-scanning will check live competitor pricing pages and replace the old pricing data.`}
        confirmLabel="Re-scan & Replace"
        onConfirm={() => extractPricing.mutate()}
      />
    </AppLayout>
  );
};

export default Pricing;
