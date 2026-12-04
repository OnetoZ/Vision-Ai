import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Globe,
  Gauge,
  ShieldCheck,
  Search,
  Sparkles,
  Bot,
  RefreshCw,
  Download,
  Smartphone,
  Monitor,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  Info,
  Clock,
  Layers,
  Zap,
  ArrowRight,
  Database,
  Share2,
  Loader2,
  Link2Off,
  Activity,
  Server,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import Header from '@/components/layout/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useVisionReport, VisionRegion } from '@/hooks/useReports';
import { useCompetitors } from '@/hooks/useCompetitors';
import { useInsights } from '@/hooks/useInsights';
import ConfirmActionDialog from '@/components/ConfirmActionDialog';
import { toast } from 'sonner';

const Reports = () => {
  const navigate = useNavigate();
  const { competitors } = useCompetitors();
  const { insights, generateInsights } = useInsights();
  const defaultUrl = competitors?.[0]?.url || '';

  const [inputUrl, setInputUrl] = useState(defaultUrl);
  const [activeUrl, setActiveUrl] = useState(defaultUrl);
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [forceRunCount, setForceRunCount] = useState<number>(0);
  const [pendingAuditConfirm, setPendingAuditConfirm] = useState<{ url: string; device: 'mobile' | 'desktop' } | null>(null);
  const [confirmInsightsOpen, setConfirmInsightsOpen] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>('performance');
  const [waterfallSort, setWaterfallSort] = useState<'order' | 'size' | 'time'>('order');
  const [waterfallFilter, setWaterfallFilter] = useState<string>('ALL');

  // Sync initial URL once competitors load (loads cached report without re-running)
  useEffect(() => {
    if (competitors && competitors.length > 0 && !activeUrl) {
      const selfSite = competitors.find((c) => c.competitor_type === 'self') || competitors[0];
      setInputUrl(selfSite.url);
      setActiveUrl(selfSite.url);
    }
  }, [competitors, activeUrl]);

  const { data: audit, isLoading, isFetching, isError, error } = useVisionReport(activeUrl, device, forceRunCount);

  const runInsightsGeneration = async () => {
    if (!audit) return;
    try {
      await generateInsights.mutateAsync({
        reportId: audit.id,
        url: audit.url,
      });
      navigate('/insights');
    } catch {
      // Toast already handled by hook
    }
  };

  const handleAnalyzeWithAI = () => {
    if (!audit) return;
    if (insights.length > 0) {
      setConfirmInsightsOpen(true);
      return;
    }
    void runInsightsGeneration();
  };

  const formatTargetUrl = (rawUrl: string) => {
    let formatted = rawUrl.trim();
    if (!formatted.startsWith('http://') && !formatted.startsWith('https://')) {
      formatted = `https://${formatted}`;
    }
    return formatted;
  };

  const executeForceAudit = (targetUrl: string, targetDevice: 'mobile' | 'desktop') => {
    setInputUrl(targetUrl);
    setActiveUrl(targetUrl);
    setDevice(targetDevice);
    setForceRunCount((c) => c + 1);
    toast.success(`Running fresh Vision audit for ${targetUrl}...`);
  };

  const handleSelectOrSwitch = (overrideUrl: string, overrideDevice?: 'mobile' | 'desktop') => {
    const rawUrl = overrideUrl.trim();
    if (!rawUrl) return;
    const formatted = formatTargetUrl(rawUrl);
    setInputUrl(formatted);
    setActiveUrl(formatted);
    if (overrideDevice) setDevice(overrideDevice);
    setForceRunCount(0); // Check DB cache first for the selected URL/device
  };

  const handleRunAudit = (overrideUrl?: string, overrideDevice?: 'mobile' | 'desktop') => {
    const rawUrl = overrideUrl !== undefined ? overrideUrl : inputUrl;
    if (!rawUrl.trim()) return;
    const formatted = formatTargetUrl(rawUrl);
    const targetDevice = overrideDevice || device;

    const sameTarget = formatted.replace(/\/+$/, '').toLowerCase() === activeUrl.replace(/\/+$/, '').toLowerCase() && targetDevice === device;
    if (sameTarget && audit) {
      setPendingAuditConfirm({ url: formatted, device: targetDevice });
      return;
    }

    handleSelectOrSwitch(formatted, targetDevice);
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
    if (score >= 50) return 'text-amber-400 border-amber-500/30 bg-amber-500/10';
    return 'text-rose-400 border-rose-500/30 bg-rose-500/10';
  };

  const getScoreRingColor = (score: number) => {
    if (score >= 90) return 'border-emerald-500 text-emerald-400';
    if (score >= 50) return 'border-amber-500 text-amber-400';
    return 'border-rose-500 text-rose-400';
  };

  const toggleSection = (section: string) => {
    setExpandedSection(expandedSection === section ? null : section);
  };

  const handleExportJson = () => {
    if (!audit) return;
    const hostname = (() => {
      try {
        return new URL(audit.url).hostname;
      } catch {
        return 'domain';
      }
    })();
    const blob = new Blob([JSON.stringify(audit, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vision-audit-${hostname}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Vision audit exported as JSON!');
  };

  return (
    <AppLayout>
      <Header
        title="Global Vision Audits & Web Vitals"
        subtitle="Worldwide multi-region performance, Accessibility, Best Practices, SEO & AI Agent readiness"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm"
            onClick={handleAnalyzeWithAI}
            disabled={!audit || isLoading || isFetching || generateInsights.isPending}
            className="rounded-full mauve-btn-primary gap-1.5 h-8 px-4 text-xs"
          >
            {generateInsights.isPending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing Report...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                Analyze & Generate AI Insights
              </>
            )}
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportJson} disabled={!audit} className="gap-1.5 h-8 text-xs">
            <Download className="w-3.5 h-3.5" /> Export JSON
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleRunAudit()}
            disabled={isLoading || isFetching}
            className="gap-1.5 h-8 text-xs font-semibold"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", (isLoading || isFetching) && "animate-spin")} />
            Re-run Audit
          </Button>
        </div>
      </Header>

      <div className="p-6 space-y-6">
        {isError && (
          <div className="p-4 rounded-xl border border-destructive/40 bg-destructive/10 text-destructive flex items-center gap-3 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div>
              <p className="font-semibold">Live HTTP Audit Failed</p>
              <p className="text-xs opacity-90">{(error as Error)?.message || 'Unable to reach target domain.'}</p>
            </div>
          </div>
        )}
        {/* URL Input & Audit Control Bar with Run Button right next to the link */}
        <div className="glass-card rounded-2xl p-4 sm:p-5 shadow-lg border border-border/60">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleRunAudit();
            }}
            className="flex flex-col md:flex-row items-center gap-3"
          >
            {/* Input and Run Button paired together */}
            <div className="flex-1 flex items-center gap-2 w-full">
              <div className="relative flex-1">
                <Globe className="w-4 h-4 text-primary absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={inputUrl}
                  onChange={(e) => setInputUrl(e.target.value)}
                  placeholder="Enter any domain (e.g. https://example.com)"
                  className="w-full pl-10 pr-4 py-2.5 bg-background/60 border border-border rounded-xl text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all font-mono"
                />
              </div>
              <Button
                type="submit"
                disabled={isLoading || isFetching}
                className="px-5 py-2.5 mauve-btn-primary rounded-full text-sm gap-1.5 shrink-0 h-10"
              >
                {isLoading || isFetching ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Running...
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5" />
                    Run
                  </>
                )}
              </Button>
            </div>

            {/* Quick Tracked Site Selector */}
            {competitors && competitors.length > 0 && (
              <select
                className="w-full md:w-auto px-3 py-2.5 bg-background/60 border border-border rounded-xl text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 font-medium cursor-pointer shrink-0 h-10"
                onChange={(e) => {
                  if (e.target.value) {
                    handleSelectOrSwitch(e.target.value);
                  }
                }}
                value={activeUrl}
              >
                <option value="" disabled>Select Tracked Site...</option>
                {competitors.map((c) => (
                  <option key={c.id} value={c.url}>
                    {c.name} ({c.url})
                  </option>
                ))}
              </select>
            )}

            {/* Device Toggle */}
            <div className="flex items-center bg-secondary/60 p-1 rounded-xl border border-border shrink-0 h-10">
              <button
                type="button"
                onClick={() => handleSelectOrSwitch(inputUrl || activeUrl, 'mobile')}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all h-8",
                  device === 'mobile' ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Smartphone className="w-3.5 h-3.5" /> Mobile
              </button>
              <button
                type="button"
                onClick={() => handleSelectOrSwitch(inputUrl || activeUrl, 'desktop')}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all h-8",
                  device === 'desktop' ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Monitor className="w-3.5 h-3.5" /> Desktop
              </button>
            </div>
          </form>

          {/* Audit Metadata Info Bar */}
          {audit && (
            <div className="mt-4 pt-3 border-t border-border/40 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1 text-emerald-400 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {audit.cached ? "Cached Report Loaded" : "Live HTTP Analyzed"}
                </span>
                <span>•</span>
                <span>Device: <strong className="text-foreground">{audit.device}</strong></span>
                <span>•</span>
                <span>Engine: <strong className="text-foreground">{audit.version || "Vision v13.5.0"}</strong></span>
                <span>•</span>
                <span>CDN: <strong className="text-foreground">{audit.cdn_provider || "Origin"}</strong></span>
              </div>
              <div className="flex items-center gap-1 text-muted-foreground">
                <Clock className="w-3.5 h-3.5" />
                <span>Audited {new Date(audit.cached_at || audit.requested_at).toLocaleString()}</span>
              </div>
            </div>
          )}
        </div>

        {/* 5 Core Category Score Cards */}
        {audit && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5 sm:gap-4">
            {/* Performance */}
            <div className="glass-card rounded-2xl p-4 flex flex-col items-center text-center hover:border-primary/50 transition-all cursor-pointer group" onClick={() => setExpandedSection('performance')}>
              <div className={cn("w-16 h-16 rounded-full border-4 flex items-center justify-center font-black text-2xl mb-2.5 transition-transform group-hover:scale-105", getScoreRingColor(audit.scores.performance))}>
                {audit.scores.performance}
              </div>
              <span className="font-bold text-sm text-foreground flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-400" /> Performance
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5">Core Web Vitals</span>
            </div>

            {/* Accessibility */}
            <div className="glass-card rounded-2xl p-4 flex flex-col items-center text-center hover:border-primary/50 transition-all cursor-pointer group" onClick={() => setExpandedSection('accessibility')}>
              <div className={cn("w-16 h-16 rounded-full border-4 flex items-center justify-center font-black text-2xl mb-2.5 transition-transform group-hover:scale-105", getScoreRingColor(audit.scores.accessibility))}>
                {audit.scores.accessibility}
              </div>
              <span className="font-bold text-sm text-foreground flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-emerald-400" /> Accessibility
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5">WCAG 2.1 & Labels</span>
            </div>

            {/* Best Practices */}
            <div className="glass-card rounded-2xl p-4 flex flex-col items-center text-center hover:border-primary/50 transition-all cursor-pointer group" onClick={() => setExpandedSection('best_practices')}>
              <div className={cn("w-16 h-16 rounded-full border-4 flex items-center justify-center font-black text-2xl mb-2.5 transition-transform group-hover:scale-105", getScoreRingColor(audit.scores.best_practices))}>
                {audit.scores.best_practices}
              </div>
              <span className="font-bold text-sm text-foreground flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" /> Best Practices
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5">Trust, HTTPS & CSP</span>
            </div>

            {/* SEO */}
            <div className="glass-card rounded-2xl p-4 flex flex-col items-center text-center hover:border-primary/50 transition-all cursor-pointer group" onClick={() => setExpandedSection('seo')}>
              <div className={cn("w-16 h-16 rounded-full border-4 flex items-center justify-center font-black text-2xl mb-2.5 transition-transform group-hover:scale-105", getScoreRingColor(audit.scores.seo))}>
                {audit.scores.seo}
              </div>
              <span className="font-bold text-sm text-foreground flex items-center gap-1.5">
                <Search className="w-4 h-4 text-emerald-400" /> SEO
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5">Meta, Schema & Mobile</span>
            </div>

            {/* Agentic Browsing */}
            <div className="glass-card rounded-2xl p-4 flex flex-col items-center text-center hover:border-primary/50 transition-all cursor-pointer group col-span-2 md:col-span-1" onClick={() => setExpandedSection('agentic_browsing')}>
              <div className={cn("w-16 h-16 rounded-full border-4 flex items-center justify-center font-black text-2xl mb-2.5 transition-transform group-hover:scale-105", getScoreRingColor(audit.scores.agentic_browsing))}>
                {audit.scores.agentic_browsing}
              </div>
              <span className="font-bold text-sm text-foreground flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-primary" /> Agentic Browsing
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5">AI Agents & WebMCP</span>
            </div>
          </div>
        )}

        {/* Global Regional Benchmarks Grid (With India 🇮🇳 prominently) */}
        {audit && audit.regions && (
          <div className="glass-card rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
              <div>
                <h3 className="font-bold text-foreground text-base flex items-center gap-2">
                  <Globe className="w-4 h-4 text-primary" />
                  Global Regional Performance Scores
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Real-time Vision simulation across 7 Google Cloud edge regions worldwide (India asia-south1 optimal node)
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" /> 90-100
                <span className="inline-block w-2 h-2 rounded-full bg-amber-400" /> 50-89
                <span className="inline-block w-2 h-2 rounded-full bg-rose-400" /> 0-49
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {audit.regions.map((reg) => (
                <div
                  key={reg.id}
                  className={cn(
                    "p-4 rounded-xl border transition-all hover:scale-[1.02]",
                    reg.id === 'in-mumbai'
                      ? "border-primary/50 bg-primary/10 shadow-[0_0_20px_rgba(var(--primary),0.15)]"
                      : "border-border/60 bg-card/60"
                  )}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xl">{reg.flag}</span>
                        <h4 className="font-bold text-foreground text-sm">{reg.region}</h4>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{reg.location} • {reg.zone}</p>
                    </div>
                    <div className={cn("w-11 h-11 rounded-full border-2 flex items-center justify-center font-black text-base shrink-0", getScoreRingColor(reg.score))}>
                      {reg.score}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-border/40 text-center">
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase font-bold">FCP</p>
                      <p className="text-xs font-bold text-foreground mt-0.5">{reg.fcp}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase font-bold">LCP</p>
                      <p className="text-xs font-bold text-foreground mt-0.5">{reg.lcp}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase font-bold">TBT</p>
                      <p className="text-xs font-bold text-foreground mt-0.5">{reg.tbt}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Regional Metrics Table */}
            <div className="mt-4 pt-3 border-t border-border/40 overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="text-muted-foreground border-b border-border/50">
                    <th className="py-2.5 px-3 font-semibold">Region & Zone</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Performance Score</th>
                    <th className="py-2.5 px-3 font-semibold text-center">FCP</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Speed Index</th>
                    <th className="py-2.5 px-3 font-semibold text-center">LCP</th>
                    <th className="py-2.5 px-3 font-semibold text-center">TBT</th>
                    <th className="py-2.5 px-3 font-semibold text-center">CLS</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {audit.regions.map((reg) => (
                    <tr key={`row-${reg.id}`} className={cn("hover:bg-secondary/40 transition-colors", reg.id === 'in-mumbai' && "bg-primary/5")}>
                      <td className="py-2.5 px-3 font-medium text-foreground flex items-center gap-2">
                        <span>{reg.flag}</span>
                        <span>{reg.region} ({reg.location})</span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={cn("font-bold px-2 py-0.5 rounded-full border text-[11px]", getScoreColor(reg.score))}>
                          {reg.score} / 100
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-muted-foreground">{reg.fcp}</td>
                      <td className="py-2.5 px-3 text-center font-mono text-muted-foreground">{reg.speed_index}</td>
                      <td className="py-2.5 px-3 text-center font-mono text-muted-foreground">{reg.lcp}</td>
                      <td className="py-2.5 px-3 text-center font-mono text-muted-foreground">{reg.tbt}</td>
                      <td className="py-2.5 px-3 text-center font-mono text-muted-foreground">{reg.cls}</td>
                      <td className="py-2.5 px-3 text-center">
                        <Badge variant="outline" className={cn("text-[10px]", reg.score >= 80 ? "border-emerald-500/30 text-emerald-400" : "border-amber-500/30 text-amber-400")}>
                          {reg.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Transferred Assets Summary + Live Speed Summary */}
        {audit && audit.assets_summary && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="metric-card">
              <span className="text-xs text-muted-foreground font-medium">Page Size &amp; Grade</span>
              <div className="flex items-baseline gap-2 mt-1">
                <p className="text-2xl font-bold text-primary">
                  {audit.speed_summary?.page_size_display || audit.assets_summary.total_transferred_size}
                </p>
                {audit.speed_summary && (
                  <Badge variant="outline" className="text-xs font-bold border-primary/40 text-primary">
                    Grade {audit.speed_summary.performance_grade} ({audit.speed_summary.performance_score})
                  </Badge>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground mt-2">HTML: {audit.assets_summary.html_size} • CSS: {audit.assets_summary.css_size}</p>
            </div>
            <div className="metric-card">
              <span className="text-xs text-muted-foreground font-medium">Measured Load Time</span>
              <p className="text-2xl font-bold text-foreground mt-1">
                {audit.speed_summary ? `${audit.speed_summary.load_time_ms} ms` : `${audit.ttfb_ms || 0} ms`}
              </p>
              <p className="text-[10px] text-muted-foreground mt-2">TTFB: {audit.ttfb_ms} ms ({audit.cdn_provider || 'Origin'})</p>
            </div>
            <div className="metric-card">
              <span className="text-xs text-muted-foreground font-medium">Asset Requests</span>
              <p className="text-2xl font-bold text-accent mt-1">
                {audit.speed_summary?.requests_probed ?? audit.assets_summary.total_requests} requests
              </p>
              <p className="text-[10px] text-muted-foreground mt-2">{audit.assets_summary.js_size} • {audit.assets_summary.image_size}</p>
            </div>
            <div className="metric-card">
              <span className="text-xs text-muted-foreground font-medium">Broken Links Found</span>
              <p className={cn("text-2xl font-bold mt-1", (audit.speed_summary?.broken_links_count || 0) > 0 ? "text-rose-400" : "text-emerald-400")}>
                {audit.speed_summary?.broken_links_count ?? 0} broken
              </p>
              <p className="text-[10px] text-muted-foreground mt-2">
                Out of {audit.speed_summary?.total_links_checked ?? 0} links &amp; assets checked live
              </p>
            </div>
          </div>
        )}

        {/* Broken Links & HTTP Errors Report */}
        {audit && audit.broken_links && (
          <div className="glass-card rounded-2xl p-5 border border-border/60 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border/50 pb-3">
              <div className="flex items-center gap-2">
                <Link2Off className={cn("w-4 h-4", audit.broken_links.length > 0 ? "text-rose-400" : "text-emerald-400")} />
                <h3 className="font-bold text-foreground text-base">
                  Broken Link &amp; Asset Checker ({audit.broken_links.length} Found / {audit.speed_summary?.total_links_checked ?? 0} Checked)
                </h3>
              </div>
              <Badge
                variant="outline"
                className={cn(
                  "text-xs",
                  audit.broken_links.length > 0
                    ? "border-rose-500/40 text-rose-400 bg-rose-500/10"
                    : "border-emerald-500/40 text-emerald-400 bg-emerald-500/10"
                )}
              >
                {audit.broken_links.length === 0 ? 'All Checked Links Healthy (0 Broken)' : `${audit.broken_links.length} Broken URL(s)`}
              </Badge>
            </div>

            {audit.broken_links.length === 0 ? (
              <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20 text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Every probed link, image, script, stylesheet, and sitemap route returned a healthy HTTP status (&lt; 400).</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-muted-foreground border-b border-border/50">
                      <th className="py-2 px-3 font-semibold">Broken URL</th>
                      <th className="py-2 px-3 font-semibold text-center">Type</th>
                      <th className="py-2 px-3 font-semibold text-center">Found In</th>
                      <th className="py-2 px-3 font-semibold text-center">Status / Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {audit.broken_links.map((bl, idx) => (
                      <tr key={idx} className="hover:bg-rose-500/5 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-foreground max-w-[380px] truncate">
                          <a href={bl.url} target="_blank" rel="noreferrer" className="hover:text-primary hover:underline" title={bl.url}>
                            {bl.url}
                          </a>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <Badge variant="outline" className="text-[10px]">{bl.source_type}</Badge>
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-muted-foreground">{bl.found_in}</td>
                        <td className="py-2.5 px-3 text-center">
                          <Badge variant="outline" className="text-[10px] border-rose-500/40 text-rose-400 bg-rose-500/10">
                            {bl.reason}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Speed Test Optimization Grades + Response Codes + Content by Type & Domain */}
        {audit && audit.performance_suggestions && (
          <div className="space-y-4">
            {/* Improve Page Performance Grades */}
            <div className="glass-card rounded-2xl p-5 border border-border/60 space-y-3">
              <div className="flex items-center gap-2 border-b border-border/50 pb-3">
                <Activity className="w-4 h-4 text-primary" />
                <h3 className="font-bold text-foreground text-base">Improve Page Performance</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {audit.performance_suggestions.map((sug, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-card/60 border border-border/50 flex items-center gap-3.5">
                    <div
                      className={cn(
                        "w-12 h-10 rounded-lg border flex items-center justify-center font-black text-sm shrink-0",
                        getScoreColor(sug.score)
                      )}
                    >
                      {sug.grade} {sug.score}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{sug.suggestion}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{sug.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 3-Column Breakdown: Response Codes | Content by Type | Content by Domain */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Response Codes */}
              <div className="glass-card rounded-2xl p-5 border border-border/60 space-y-3">
                <h4 className="font-bold text-foreground text-sm border-b border-border/40 pb-2">Response Codes</h4>
                <div className="space-y-2">
                  {(audit.response_codes || []).map((rc) => (
                    <div key={rc.code} className="flex items-center justify-between text-xs py-1.5 border-b border-border/20 last:border-0">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className={cn(
                            "font-mono text-[10px]",
                            rc.code >= 200 && rc.code < 300
                              ? "border-emerald-500/40 text-emerald-400 bg-emerald-500/10"
                              : rc.code >= 300 && rc.code < 400
                                ? "border-amber-500/40 text-amber-400 bg-amber-500/10"
                                : "border-rose-500/40 text-rose-400 bg-rose-500/10"
                          )}
                        >
                          {rc.code === 0 ? 'ERR' : rc.code}
                        </Badge>
                        <span className="text-foreground">{rc.label}</span>
                      </div>
                      <span className="font-bold font-mono text-foreground">{rc.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Content Size & Requests by Content Type */}
              <div className="glass-card rounded-2xl p-5 border border-border/60 space-y-3">
                <h4 className="font-bold text-foreground text-sm border-b border-border/40 pb-2">Content Size &amp; Requests by Type</h4>
                <div className="space-y-2">
                  {(audit.content_by_type || []).map((ct) => (
                    <div key={ct.type} className="space-y-1 text-xs py-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">{ct.type} ({ct.requests} reqs • {ct.percent_requests}%)</span>
                        <span className="font-mono text-muted-foreground">{ct.size_display} ({ct.percent_size}%)</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${Math.max(3, ct.percent_size)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Content Size & Requests by Domain */}
              <div className="glass-card rounded-2xl p-5 border border-border/60 space-y-3">
                <h4 className="font-bold text-foreground text-sm border-b border-border/40 pb-2 flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-primary" /> Content Size &amp; Requests by Domain
                </h4>
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1 scrollbar-thin">
                  {(audit.content_by_domain || []).map((dom) => (
                    <div key={dom.domain} className="space-y-1 text-xs py-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-foreground truncate">{dom.domain}</span>
                        <span className="font-mono text-muted-foreground shrink-0">
                          {dom.requests} reqs • {dom.size_display} ({dom.percent_size}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                        <div className="h-full bg-accent rounded-full" style={{ width: `${Math.max(3, dom.percent_size)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* File Requests Waterfall */}
        {audit && audit.file_requests && audit.file_requests.length > 0 && (
          <div className="glass-card rounded-2xl p-5 border border-border/60 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-3">
              <div>
                <h3 className="font-bold text-foreground text-base">
                  File Requests &amp; Probed Links ({audit.file_requests.length})
                </h3>
                <p className="text-xs text-muted-foreground">Live HTTP waterfall for assets, links, status codes, sizes, and load timings</p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {['ALL', 'HTML', 'Script', 'CSS', 'Image', 'Link', 'ERRORS'].map((fType) => (
                  <button
                    key={fType}
                    type="button"
                    onClick={() => setWaterfallFilter(fType)}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all border",
                      waterfallFilter === fType
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-secondary/50 text-muted-foreground border-border hover:text-foreground"
                    )}
                  >
                    {fType === 'ERRORS' ? 'Broken Only' : fType}
                  </button>
                ))}
                <select
                  value={waterfallSort}
                  onChange={(e) => setWaterfallSort(e.target.value as 'order' | 'size' | 'time')}
                  className="px-2.5 py-1 bg-background/60 border border-border rounded-lg text-[11px] text-foreground"
                >
                  <option value="order">Sort: Discovery Order</option>
                  <option value="time">Sort: Load Time</option>
                  <option value="size">Sort: Size (KB)</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[420px] overflow-y-auto scrollbar-thin">
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0 bg-card z-10">
                  <tr className="text-muted-foreground border-b border-border/50">
                    <th className="py-2 px-3 font-semibold">File / Link URL</th>
                    <th className="py-2 px-3 font-semibold text-center">Type</th>
                    <th className="py-2 px-3 font-semibold text-center">Status</th>
                    <th className="py-2 px-3 font-semibold text-right">Size</th>
                    <th className="py-2 px-3 font-semibold text-right">Load Time</th>
                    <th className="py-2 px-3 font-semibold w-[140px]">Timing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/20">
                  {(() => {
                    const maxLoad = Math.max(100, ...audit.file_requests.map((r) => r.load_ms));
                    const filtered = audit.file_requests.filter((r) => {
                      if (waterfallFilter === 'ALL') return true;
                      if (waterfallFilter === 'ERRORS') return r.status_code >= 400 || r.status_code === 0;
                      return r.type === waterfallFilter;
                    });
                    const sorted = [...filtered].sort((a, b) => {
                      if (waterfallSort === 'size') return b.size_bytes - a.size_bytes;
                      if (waterfallSort === 'time') return b.load_ms - a.load_ms;
                      return 0;
                    });
                    return sorted.map((req, idx) => (
                      <tr key={idx} className="hover:bg-secondary/30 transition-colors">
                        <td className="py-2 px-3 font-mono text-foreground max-w-[340px] truncate">
                          <a href={req.url} target="_blank" rel="noreferrer" className="hover:text-primary hover:underline" title={req.url}>
                            {req.url}
                          </a>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <Badge variant="outline" className="text-[10px]">{req.type}</Badge>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <Badge
                            variant="outline"
                            className={cn(
                              "font-mono text-[10px]",
                              req.status_code >= 200 && req.status_code < 300
                                ? "border-emerald-500/40 text-emerald-400"
                                : req.status_code >= 300 && req.status_code < 400
                                  ? "border-amber-500/40 text-amber-400"
                                  : "border-rose-500/40 text-rose-400 bg-rose-500/10"
                            )}
                          >
                            {req.status_code === 0 ? 'ERR' : req.status_code}
                          </Badge>
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-muted-foreground">{req.size_kb} KB</td>
                        <td className="py-2 px-3 text-right font-mono text-foreground">{req.load_ms} ms</td>
                        <td className="py-2 px-3">
                          <div className="h-2 w-full rounded bg-secondary/70 overflow-hidden">
                            <div
                              className={cn(
                                "h-full rounded",
                                req.status_code >= 400 || req.status_code === 0 ? "bg-rose-500" : "bg-primary"
                              )}
                              style={{ width: `${Math.max(5, Math.round((req.load_ms / maxLoad) * 100))}%` }}
                            />
                          </div>
                        </td>
                      </tr>
                    ));
                  })()}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Detailed Vision Audits Accordion (5 Categories) */}
        {audit && (
          <div className="space-y-3">
            <h3 className="font-bold text-foreground text-base">Vision Audits Breakdown</h3>
            <p className="text-xs text-muted-foreground">Review passed, failed, and diagnostic items for each category</p>

            {/* 1. Performance Accordion */}
            <div className="glass-card rounded-2xl overflow-hidden border border-border/60 transition-all">
              <div
                className="p-5 flex items-center justify-between cursor-pointer hover:bg-secondary/40 transition-colors"
                onClick={() => toggleSection('performance')}
              >
                <div className="flex items-center gap-4">
                  <div className={cn("w-12 h-12 rounded-full border-2 flex items-center justify-center font-black text-lg shrink-0", getScoreRingColor(audit.scores.performance))}>
                    {audit.scores.performance}
                  </div>
                  <div>
                    <h4 className="font-bold text-foreground text-base">Performance</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">Audits that have impact on the performance of your site</p>
                  </div>
                </div>
                {expandedSection === 'performance' ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
              </div>

              {expandedSection === 'performance' && (
                <div className="px-5 pb-5 pt-2 border-t border-border/40 space-y-4">
                  {/* Core Web Vitals Row */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
                    {Object.entries(audit.performance_metrics).map(([key, item]) => (
                      <div key={key} className="p-3 rounded-xl bg-background/50 border border-border/60">
                        <p className="text-[10px] text-muted-foreground uppercase font-bold">{item.label}</p>
                        <p className="text-lg font-black text-foreground mt-1">{item.value}</p>
                        <p className="text-[10px] text-muted-foreground mt-1 line-clamp-1">{item.desc}</p>
                      </div>
                    ))}
                  </div>

                  {/* Opportunities / Insights */}
                  <div className="space-y-2 pt-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Opportunities & Estimated Savings</h5>
                    {audit.audits.performance.insights.map((ins, i) => (
                      <div key={i} className="p-3.5 rounded-xl bg-card/60 border border-border/60 flex items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className="text-sm font-semibold text-foreground">{ins.title}</p>
                          <p className="text-xs text-muted-foreground">{ins.desc}</p>
                        </div>
                        <Badge variant="outline" className="text-amber-400 border-amber-500/30 bg-amber-500/10 shrink-0 text-xs">
                          {ins.savings}
                        </Badge>
                      </div>
                    ))}
                  </div>

                  {/* Diagnostics */}
                  <div className="space-y-2 pt-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Diagnostics</h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {audit.audits.performance.diagnostics.map((diag, i) => (
                        <div key={i} className="p-3 rounded-lg bg-background/40 border border-border/40 flex items-center justify-between">
                          <span className="text-xs text-foreground font-medium">{diag.name}</span>
                          <span className={cn("text-xs font-mono font-bold", diag.status === 'passed' ? "text-emerald-400" : "text-amber-400")}>
                            {diag.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Passed Count */}
                  <div className="pt-2 text-xs text-muted-foreground flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Passed audits ({audit.audits.performance.passed_count})</span>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Accessibility Accordion */}
            <div className="glass-card rounded-2xl overflow-hidden border border-border/60 transition-all">
              <div
                className="p-5 flex items-center justify-between cursor-pointer hover:bg-secondary/40 transition-colors"
                onClick={() => toggleSection('accessibility')}
              >
                <div className="flex items-center gap-4">
                  <div className={cn("w-12 h-12 rounded-full border-2 flex items-center justify-center font-black text-lg shrink-0", getScoreRingColor(audit.scores.accessibility))}>
                    {audit.scores.accessibility}
                  </div>
                  <div>
                    <h4 className="font-bold text-foreground text-base">Accessibility</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">Opportunities to improve accessibility for all visitors</p>
                  </div>
                </div>
                {expandedSection === 'accessibility' ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
              </div>

              {expandedSection === 'accessibility' && (
                <div className="px-5 pb-5 pt-2 border-t border-border/40 space-y-3">
                  <div className="space-y-2 pt-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Names & Labels Opportunities</h5>
                    {audit.audits.accessibility.issues.map((iss, i) => (
                      <div key={i} className="p-3.5 rounded-xl bg-card/60 border border-border/60">
                        <p className="text-sm font-semibold text-foreground">{iss.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{iss.desc}</p>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5 pt-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Accessibility Verifications</h5>
                    {audit.audits.accessibility.checks.map((chk, i) => (
                      <div key={i} className="flex items-center justify-between py-2 border-b border-border/30 text-xs">
                        <span className="text-foreground">{chk.name}</span>
                        <span className="text-emerald-400 flex items-center gap-1 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Passed
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 text-xs text-muted-foreground flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Passed audits ({audit.audits.accessibility.passed_count})</span>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Best Practices Accordion */}
            <div className="glass-card rounded-2xl overflow-hidden border border-border/60 transition-all">
              <div
                className="p-5 flex items-center justify-between cursor-pointer hover:bg-secondary/40 transition-colors"
                onClick={() => toggleSection('best_practices')}
              >
                <div className="flex items-center gap-4">
                  <div className={cn("w-12 h-12 rounded-full border-2 flex items-center justify-center font-black text-lg shrink-0", getScoreRingColor(audit.scores.best_practices))}>
                    {audit.scores.best_practices}
                  </div>
                  <div>
                    <h4 className="font-bold text-foreground text-base">Best Practices</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">Trust & safety, modern web standards & browser hygiene</p>
                  </div>
                </div>
                {expandedSection === 'best_practices' ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
              </div>

              {expandedSection === 'best_practices' && (
                <div className="px-5 pb-5 pt-2 border-t border-border/40 space-y-3">
                  <div className="space-y-1.5 pt-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Security & Standard Audits</h5>
                    {audit.audits.best_practices.checks.map((chk, i) => (
                      <div key={i} className="flex items-center justify-between py-2 border-b border-border/30 text-xs">
                        <span className="text-foreground">{chk.name}</span>
                        <span className="text-emerald-400 flex items-center gap-1 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Passed
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 text-xs text-muted-foreground flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Passed audits ({audit.audits.best_practices.passed_count})</span>
                  </div>
                </div>
              )}
            </div>

            {/* 4. SEO Accordion */}
            <div className="glass-card rounded-2xl overflow-hidden border border-border/60 transition-all">
              <div
                className="p-5 flex items-center justify-between cursor-pointer hover:bg-secondary/40 transition-colors"
                onClick={() => toggleSection('seo')}
              >
                <div className="flex items-center gap-4">
                  <div className={cn("w-12 h-12 rounded-full border-2 flex items-center justify-center font-black text-lg shrink-0", getScoreRingColor(audit.scores.seo))}>
                    {audit.scores.seo}
                  </div>
                  <div>
                    <h4 className="font-bold text-foreground text-base">Search Engine Optimization (SEO)</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">Checks that ensure search crawlers index and rank your pages</p>
                  </div>
                </div>
                {expandedSection === 'seo' ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
              </div>

              {expandedSection === 'seo' && (
                <div className="px-5 pb-5 pt-2 border-t border-border/40 space-y-3">
                  <div className="space-y-1.5 pt-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Search Crawlability & Metadata</h5>
                    {audit.audits.seo.checks.map((chk, i) => (
                      <div key={i} className="flex items-center justify-between py-2 border-b border-border/30 text-xs">
                        <span className="text-foreground">{chk.name}</span>
                        <span className="text-emerald-400 flex items-center gap-1 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Passed
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 text-xs text-muted-foreground flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Passed audits ({audit.audits.seo.passed_count})</span>
                  </div>
                </div>
              )}
            </div>

            {/* 5. Agentic Browsing Accordion */}
            <div className="glass-card rounded-2xl overflow-hidden border border-border/60 transition-all">
              <div
                className="p-5 flex items-center justify-between cursor-pointer hover:bg-secondary/40 transition-colors"
                onClick={() => toggleSection('agentic_browsing')}
              >
                <div className="flex items-center gap-4">
                  <div className={cn("w-12 h-12 rounded-full border-2 flex items-center justify-center font-black text-lg shrink-0", getScoreRingColor(audit.scores.agentic_browsing))}>
                    {audit.scores.agentic_browsing}
                  </div>
                  <div>
                    <h4 className="font-bold text-foreground text-base flex items-center gap-2">
                      Agentic Browsing Readiness
                      <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/30">
                        WebMCP / AI Web
                      </Badge>
                    </h4>
                    <p className="text-xs text-muted-foreground mt-0.5">Audits for websites browsed, extracted and acted upon by autonomous AI agents</p>
                  </div>
                </div>
                {expandedSection === 'agentic_browsing' ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
              </div>

              {expandedSection === 'agentic_browsing' && (
                <div className="px-5 pb-5 pt-2 border-t border-border/40 space-y-3">
                  <div className="space-y-2 pt-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">AI Agent Readability Insights</h5>
                    {audit.audits.agentic_browsing.issues.map((iss, i) => (
                      <div key={i} className="p-3.5 rounded-xl bg-card/60 border border-border/60">
                        <p className="text-sm font-semibold text-foreground">{iss.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{iss.desc}</p>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5 pt-2">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Agentic Accessibility Verifications</h5>
                    {audit.audits.agentic_browsing.checks.map((chk, i) => (
                      <div key={i} className="flex items-center justify-between py-2 border-b border-border/30 text-xs">
                        <span className="text-foreground">{chk.name}</span>
                        <span className="text-emerald-400 flex items-center gap-1 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Passed
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 text-xs text-muted-foreground flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Passed audits ({audit.audits.agentic_browsing.passed_count})</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmActionDialog
        open={!!pendingAuditConfirm}
        onOpenChange={(open) => !open && setPendingAuditConfirm(null)}
        title="Replace Cached Vision Audit?"
        description={`A cached Vision report for ${pendingAuditConfirm?.url || activeUrl} (${pendingAuditConfirm?.device || device}) from ${audit ? new Date(audit.cached_at || audit.requested_at).toLocaleString() : 'earlier'} is already saved. Re-running will fetch fresh live metrics and replace the previous cached audit.`}
        confirmLabel="Re-run & Replace"
        onConfirm={() => {
          if (pendingAuditConfirm) {
            executeForceAudit(pendingAuditConfirm.url, pendingAuditConfirm.device);
            setPendingAuditConfirm(null);
          }
        }}
      />

      <ConfirmActionDialog
        open={confirmInsightsOpen}
        onOpenChange={setConfirmInsightsOpen}
        title="Replace Existing AI Insights?"
        description={`You already have ${insights.length} saved AI insight(s). Generating new insights from this Vision report will replace the older insights for this site. Continue?`}
        confirmLabel="Generate & Replace"
        onConfirm={() => {
          void runInsightsGeneration();
        }}
      />
    </AppLayout>
  );
};

export default Reports;