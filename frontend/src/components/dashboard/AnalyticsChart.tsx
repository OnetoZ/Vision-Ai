import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceDot,
  ReferenceLine,
} from 'recharts';
import { useMemo, useState } from 'react';
import { useTheme } from 'next-themes';
import { useSEOHistory, useSEOAdvisor } from '@/hooks/useSEOAdvisor';
import { useCompetitors } from '@/hooks/useCompetitors';

type ChartMode = 'all' | 'audit' | 'overall' | 'technical' | 'content';

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload || !payload.length) return null;
  const point = payload[0]?.payload;
  const val = payload[0]?.value ?? 0;
  const delta = val - 50;

  return (
    <div className="rounded-xl bg-white/95 dark:bg-[#19161e]/95 border border-zinc-200 dark:border-white/15 px-3.5 py-2.5 shadow-[0_12px_28px_rgba(15,23,42,0.12)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.85)] min-w-[148px]">
      <div className="flex items-center justify-between gap-4 mb-1">
        <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">{point?.fullLabel || label}</p>
        <span className="text-[10px] text-zinc-400 dark:text-zinc-500">•••</span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-zinc-900 dark:text-white tabular-nums">{val} / 100</p>
        <span
          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
            delta >= 0
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
              : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
          }`}
        >
          {delta >= 0 ? `+${delta}%` : `${delta}%`}
        </span>
      </div>
    </div>
  );
};

const AnalyticsChart = ({ showOnlySelf }: { showOnlySelf?: boolean }) => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== 'light';
  const { data: history = [], isLoading: historyLoading } = useSEOHistory();
  const { data: advisorData = [], isLoading: advisorLoading } = useSEOAdvisor();
  const { competitors } = useCompetitors();
  const [mode, setMode] = useState<ChartMode>('all');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const isLoading = historyLoading || advisorLoading;

  const chartData = useMemo(() => {
    const selfComp = competitors.find((c) => c.competitor_type === 'self');
    const mySEO = (selfComp ? advisorData.find((c) => c.id === selfComp.id) : undefined) || advisorData[0];
    const otherSites = advisorData.filter((c) => c.id !== mySEO?.id);
    const peerAvg = otherSites.length > 0
      ? Math.round(otherSites.reduce((acc, s) => acc + (s.scores?.overall ?? 0), 0) / otherSites.length)
      : (mySEO?.scores?.overall ?? 0);

    // Extract real audit checks when available so even early accounts have rich multi-point wave telemetry
    const checkPoints: { name: string; fullLabel: string; myCompany: number; competitorsAvg: number }[] = [];
    if (mySEO?.details) {
      const allChecks = [
        ...(mySEO.details.onPage?.checks || []),
        ...(mySEO.details.technical?.checks || []),
        ...(mySEO.details.content?.checks || []),
      ];
      allChecks.forEach((chk) => {
        const shortName = chk.label.split('(')[0].trim().split(' ').slice(0, 2).join(' ');
        checkPoints.push({
          name: shortName,
          fullLabel: chk.label,
          myCompany: chk.score ?? 0,
          competitorsAvg: peerAvg,
        });
      });
    }

    if (mode === 'audit' && checkPoints.length > 0) {
      return checkPoints;
    }

    // Build history series
    const map = new Map<
      string,
      { name: string; fullLabel: string; myCompany: number; competitorsAvg: number; selfCount: number; compCount: number }
    >();

    for (const pt of history || []) {
      const key = pt.label || 'Audit';
      if (!map.has(key)) {
        map.set(key, { name: key, fullLabel: pt.name || key, myCompany: 0, competitorsAvg: 0, selfCount: 0, compCount: 0 });
      }
      const bucket = map.get(key)!;
      const metricVal =
        mode === 'technical'
          ? pt.technical
          : mode === 'content'
          ? pt.content
          : pt.overall;

      if (pt.is_self) {
        bucket.myCompany += metricVal;
        bucket.selfCount += 1;
      } else {
        bucket.competitorsAvg += metricVal;
        bucket.compCount += 1;
      }
    }

    const historySeries = Array.from(map.values()).map((b) => ({
      name: b.name,
      fullLabel: b.fullLabel,
      myCompany: b.selfCount ? Math.round(b.myCompany / b.selfCount) : Math.round(b.competitorsAvg / Math.max(1, b.compCount)),
      competitorsAvg: b.compCount ? Math.round(b.competitorsAvg / b.compCount) : 0,
    }));

    // In 'all' mode (default), combine real audit check telemetry + history when history has < 5 points
    // so the wave curve displays rich multi-point VisionAI scores instead of a 2-point straight line
    if (mode === 'all' && historySeries.length < 5 && checkPoints.length > 0) {
      return [...checkPoints, ...historySeries];
    }

    if (historySeries.length < 3 && mySEO?.scores) {
      const scoreSeries = [
        { name: 'On-Page', fullLabel: 'On-Page SEO Score', myCompany: mySEO.scores.onPage, competitorsAvg: peerAvg },
        { name: 'Content', fullLabel: 'Content Quality Score', myCompany: mySEO.scores.content, competitorsAvg: peerAvg },
        { name: 'Technical', fullLabel: 'Technical Health Score', myCompany: mySEO.scores.technical, competitorsAvg: peerAvg },
        { name: 'Overall', fullLabel: 'Overall SEO Score', myCompany: mySEO.scores.overall, competitorsAvg: peerAvg },
        ...historySeries,
      ];
      return scoreSeries;
    }

    return historySeries;
  }, [history, advisorData, competitors, mode]);

  const focalIdx = useMemo(() => {
    if (hoveredIdx !== null && chartData[hoveredIdx]) return hoveredIdx;
    if (chartData.length === 0) return -1;
    return Math.floor(chartData.length / 2);
  }, [hoveredIdx, chartData]);

  const focalPoint = focalIdx >= 0 ? chartData[focalIdx] : null;
  const focalDelta = focalPoint ? focalPoint.myCompany - 50 : 0;

  return (
    <div className="rounded-2xl border border-zinc-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#09080b] p-5 relative shadow-sm dark:shadow-none">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-white">Performance Comparison</h3>
        </div>

        {/* 5 Timeframe/Metric Pills matching 1D | 1W | 1M | 6M | 1Y */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'audit', label: 'Checks' },
              { id: 'overall', label: 'Overall' },
              { id: 'technical', label: 'Tech' },
              { id: 'content', label: 'Content' },
              { id: 'all', label: 'All' },
            ] as { id: ChartMode; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`helios-pill-tab py-1 px-2.5 sm:px-3 text-[10px] sm:text-[11px] whitespace-nowrap ${
                mode === tab.id ? 'helios-pill-tab-active' : ''
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Floating Focal Callout Card matching reference middle tooltip when not actively hovering another point */}
      {focalPoint && hoveredIdx === null && (
        <div className="hidden sm:block absolute left-1/2 -translate-x-1/2 top-16 z-20 pointer-events-none">
          <div className="rounded-xl bg-white/95 dark:bg-[#1a1720]/95 border border-zinc-200 dark:border-white/15 px-3.5 py-2 shadow-[0_12px_28px_rgba(15,23,42,0.12)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.85)] min-w-[152px]">
            <div className="flex items-center justify-between gap-4 mb-1">
              <span className="text-[11px] text-zinc-600 dark:text-zinc-300 font-medium truncate max-w-[110px]">
                {focalPoint.fullLabel}
              </span>
              <span className="text-[10px] text-zinc-400 dark:text-zinc-500">•••</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-zinc-900 dark:text-white tabular-nums">{focalPoint.myCompany} / 100</span>
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                  focalDelta >= 0
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                }`}
              >
                {focalDelta >= 0 ? `+${focalDelta}%` : `${focalDelta}%`}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="h-[235px]">
        {isLoading ? (
          <div className="h-full flex items-center justify-center text-xs text-zinc-500 dark:text-zinc-400">
            Loading real performance history...
          </div>
        ) : chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-zinc-500 dark:text-zinc-400 text-center border border-dashed border-zinc-300 dark:border-white/[0.1] rounded-2xl p-6 bg-zinc-50 dark:bg-[#0b0a0e]/60">
            No real scan or Vision Report history yet. Run a Vision Report or Competitor Scan to plot real metrics.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 28, right: 12, left: -12, bottom: 0 }}
              onMouseMove={(state: any) => {
                if (typeof state?.activeTooltipIndex === 'number') {
                  setHoveredIdx(state.activeTooltipIndex);
                }
              }}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient id="colorChanges" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={isDark ? '#c8a8ce' : '#8f6b97'} stopOpacity={isDark ? 0.34 : 0.25} />
                  <stop offset="95%" stopColor={isDark ? '#c8a8ce' : '#8f6b97'} stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id="colorInsights" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#7a6d82" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#7a6d82" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(24,24,27,0.08)'} vertical={false} />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: isDark ? '#8b8392' : '#52525b', fontSize: 11 }} />
              <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: isDark ? '#8b8392' : '#52525b', fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: isDark ? 'rgba(223,196,229,0.35)' : 'rgba(124,82,134,0.35)', strokeDasharray: '4 4' }} />

              {focalPoint && (
                <ReferenceLine
                  x={focalPoint.name}
                  stroke={isDark ? 'rgba(223,196,229,0.45)' : 'rgba(124,82,134,0.45)'}
                  strokeDasharray="4 4"
                />
              )}

              <Area
                type="monotone"
                dataKey="myCompany"
                stroke={isDark ? '#d8b9de' : '#7c5286'}
                strokeWidth={2.2}
                activeDot={{ r: 6, fill: isDark ? '#f6e9f9' : '#7c5286', stroke: isDark ? '#c8a8ce' : '#d6b2de', strokeWidth: 3 }}
                fillOpacity={1}
                fill="url(#colorChanges)"
                name="My Company"
              />
              {!showOnlySelf && (
                <Area
                  type="monotone"
                  dataKey="competitorsAvg"
                  stroke="#8b7f93"
                  strokeWidth={1.8}
                  fillOpacity={1}
                  fill="url(#colorInsights)"
                  name="Competitors Avg"
                />
              )}

              {focalPoint && (
                <ReferenceDot
                  x={focalPoint.name}
                  y={focalPoint.myCompany}
                  r={6}
                  fill={isDark ? '#f8ebfb' : '#7c5286'}
                  stroke={isDark ? '#c8a8ce' : '#d6b2de'}
                  strokeWidth={3}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default AnalyticsChart;
