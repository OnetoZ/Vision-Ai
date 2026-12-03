import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useMemo } from 'react';
import { useSEOHistory } from '@/hooks/useSEOAdvisor';

const AnalyticsChart = ({ showOnlySelf }: { showOnlySelf?: boolean }) => {
  const { data: history = [], isLoading } = useSEOHistory();

  const chartData = useMemo(() => {
    if (!history || history.length === 0) return [];

    // Group real history points by date label so both Self and Competitors plot cleanly
    const map = new Map<string, { name: string; myCompany: number; competitorsAvg: number; selfCount: number; compCount: number }>();

    for (const pt of history) {
      const key = pt.label || 'Audit';
      if (!map.has(key)) {
        map.set(key, { name: key, myCompany: 0, competitorsAvg: 0, selfCount: 0, compCount: 0 });
      }
      const bucket = map.get(key)!;
      if (pt.is_self) {
        bucket.myCompany += pt.overall;
        bucket.selfCount += 1;
      } else {
        bucket.competitorsAvg += pt.overall;
        bucket.compCount += 1;
      }
    }

    return Array.from(map.values()).map((b) => ({
      name: b.name,
      myCompany: b.selfCount ? Math.round(b.myCompany / b.selfCount) : 0,
      competitorsAvg: b.compCount ? Math.round(b.competitorsAvg / b.compCount) : 0,
    }));
  }, [history]);

  return (
    <div className="glass-card rounded-xl p-5">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="font-semibold text-foreground">Performance Comparison</h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            Real SEO &amp; Vision Audit scores over time
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-primary" />
            <span className="text-muted-foreground">My Company</span>
          </div>
          {!showOnlySelf && (
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-accent" />
              <span className="text-muted-foreground">Competitors (Avg)</span>
            </div>
          )}
        </div>
      </div>

      <div className="h-[280px]">
        {isLoading ? (
          <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
            Loading real performance history...
          </div>
        ) : chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-muted-foreground text-center border border-dashed border-border/50 rounded-xl p-6">
            No real scan or Vision Report history yet. Run a Vision Report or Competitor Scan to plot real metrics.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorChanges" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(189, 94%, 53%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(189, 94%, 53%)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorInsights" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(262, 80%, 60%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(262, 80%, 60%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222, 30%, 18%)" vertical={false} />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'hsl(215, 20%, 55%)', fontSize: 12 }} />
              <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: 'hsl(215, 20%, 55%)', fontSize: 12 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(222, 47%, 10%)',
                  border: '1px solid hsl(222, 30%, 18%)',
                  borderRadius: '8px',
                  boxShadow: '0 4px 16px hsl(222, 47%, 4%, 0.5)',
                }}
                labelStyle={{ color: 'hsl(210, 40%, 98%)' }}
                itemStyle={{ color: 'hsl(215, 20%, 55%)' }}
              />
              <Area
                type="monotone"
                dataKey="myCompany"
                stroke="hsl(189, 94%, 53%)"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorChanges)"
                name="My Company"
              />
              <Area
                type="monotone"
                dataKey="competitorsAvg"
                stroke="hsl(262, 80%, 60%)"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorInsights)"
                name="Competitors Avg"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default AnalyticsChart;
