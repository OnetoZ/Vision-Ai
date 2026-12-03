import React from 'react';
import { Info, Zap, Shield, Target, Sparkles, RefreshCw, Download } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import Header from '@/components/layout/Header';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { usePriceMonitor } from '@/hooks/usePriceMonitor';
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
  const { data: monitorData = [], isLoading, extractPricing } = usePriceMonitor();

  const allPlans = monitorData.flatMap((c) =>
    c.plans.map((p) => ({ ...p, competitorName: c.name }))
  );
  const pricedPlans = allPlans.filter((p) => p.price !== null && p.price > 0);
  const entryAvg = pricedPlans.length
    ? Math.round(pricedPlans.reduce((sum, p) => sum + (p.price || 0), 0) / pricedPlans.length)
    : 0;
  const primaryCurrency = pricedPlans[0]?.currency || '';

  const getStrategyIcon = (strategy: string) => {
    if (strategy.toLowerCase().includes('aggressive')) return <Zap className="w-4 h-4 text-warning" />;
    if (strategy.toLowerCase().includes('public')) return <Shield className="w-4 h-4 text-primary" />;
    if (strategy.toLowerCase().includes('custom')) return <Sparkles className="w-4 h-4 text-accent" />;
    return <Target className="w-4 h-4 text-success" />;
  };

  const getTierBadge = (tier: string) => {
    switch (tier) {
      case 'Entry': return 'bg-secondary text-muted-foreground';
      case 'Mid': return 'bg-primary/10 text-primary border-primary/20';
      case 'Premium': return 'bg-accent/10 text-accent border-accent/20';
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
          onClick={() => extractPricing.mutate()}
          disabled={extractPricing.isPending}
          className="bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 h-8 text-xs"
        >
          <RefreshCw className={cn("w-3.5 h-3.5", extractPricing.isPending && "animate-spin")} />
          {extractPricing.isPending ? 'Scanning Pricing Pages...' : 'Scan Real Pricing'}
        </Button>
      </Header>

      <div className="p-6 space-y-6">
        {/* Price Monitor Table */}
        <div className="glass-card rounded-xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Extracted Pricing Plans ({allPlans.length})</h3>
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
                ) : allPlans.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">
                      <p className="font-medium text-foreground mb-1">No public pricing plans extracted yet</p>
                      <p className="text-xs mb-4">Click &quot;Scan Real Pricing&quot; above to inspect your competitors&apos; /pricing and /plans pages live.</p>
                      <Button size="sm" onClick={() => extractPricing.mutate()} disabled={extractPricing.isPending}>
                        <RefreshCw className={cn("w-3.5 h-3.5 mr-2", extractPricing.isPending && "animate-spin")} />
                        Scan Real Pricing Now
                      </Button>
                    </td>
                  </tr>
                ) : (
                  monitorData.map((item) =>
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
          <div className="glass-card rounded-xl p-5">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-semibold text-foreground">Tier Price Comparison</h3>
              <div className="flex gap-4 text-[10px] uppercase font-bold">
                <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-primary" /> Plan 1</div>
                <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-accent" /> Plan 2</div>
              </div>
            </div>
            <div className="h-[250px]">
              {chartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-muted-foreground text-center">
                  No numeric public pricing found yet. Run &quot;Scan Real Pricing&quot; to populate chart.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsBarChart data={chartData} barGap={4}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(222, 30%, 18%)" vertical={false} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'hsl(215, 20%, 55%)', fontSize: 10 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: 'hsl(215, 20%, 55%)', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: 'hsl(222, 47%, 10%)', border: '1px solid hsl(222, 30%, 18%)', borderRadius: '8px' }}
                    />
                    <Bar dataKey="entry" fill="hsl(189, 94%, 53%)" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="mid" fill="hsl(262, 80%, 60%)" radius={[2, 2, 0, 0]} />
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
    </AppLayout>
  );
};

export default Pricing;
