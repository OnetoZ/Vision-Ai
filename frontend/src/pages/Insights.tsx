import { useMemo, useState } from 'react';
import {
  Sparkles,
  Target,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Copy,
  Check,
  Terminal,
  Search,
  ListChecks,
  Wrench,
  Trash2,
  Globe,
  Bot,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import Header from '@/components/layout/Header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useInsights, Insight } from '@/hooks/useInsights';
import { useReportHistory } from '@/hooks/useReports';
import ConfirmActionDialog from '@/components/ConfirmActionDialog';
import { toast } from 'sonner';

const getTypeIcon = (type: string) => {
  switch (type) {
    case 'opportunity':
      return Target;
    case 'threat':
      return AlertTriangle;
    case 'trend':
    case 'recommendation':
      return TrendingUp;
    default:
      return Sparkles;
  }
};

const getTypeStyles = (type: string) => {
  switch (type) {
    case 'opportunity':
      return 'border-emerald-500/30 bg-emerald-500/5';
    case 'threat':
      return 'border-destructive/30 bg-destructive/5';
    case 'trend':
    case 'recommendation':
      return 'border-primary/30 bg-primary/5';
    default:
      return 'border-border bg-card';
  }
};

const getIconStyles = (type: string) => {
  switch (type) {
    case 'opportunity':
      return 'text-emerald-400 bg-emerald-500/20';
    case 'threat':
      return 'text-destructive bg-destructive/20';
    case 'trend':
    case 'recommendation':
      return 'text-primary bg-primary/20';
    default:
      return 'text-muted-foreground bg-muted';
  }
};

const Insights = () => {
  const [activeFilter, setActiveFilter] = useState<'unread' | 'high' | 'opportunity' | 'actioned' | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<string>('');
  const [customUrl, setCustomUrl] = useState<string>('');
  const [focusArea, setFocusArea] = useState<string>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  const { insights, isLoading, generateInsights, markAsActioned, deleteInsight } = useInsights();
  const { data: reportHistory = [] } = useReportHistory();

  const unreadCount = insights.filter((i) => !i.is_read && !i.is_actioned).length;
  const highImpactCount = insights.filter((i) => i.priority === 'high').length;
  const opportunityCount = insights.filter((i) => i.insight_type === 'opportunity').length;
  const actionedCount = insights.filter((i) => i.is_actioned).length;

  const filteredInsights = insights.filter((insight) => {
    if (focusArea !== 'all') {
      const cat = (insight.category || '').toLowerCase();
      if (focusArea === 'performance' && !cat.includes('performance')) return false;
      if (focusArea === 'seo' && !cat.includes('seo')) return false;
      if (focusArea === 'agentic' && !cat.includes('agentic')) return false;
    }
    if (!activeFilter) return true;
    if (activeFilter === 'unread') return !insight.is_read && !insight.is_actioned;
    if (activeFilter === 'high') return insight.priority === 'high';
    if (activeFilter === 'opportunity') return insight.insight_type === 'opportunity';
    if (activeFilter === 'actioned') return Boolean(insight.is_actioned);
    return true;
  });

  // Aggregate unique AI SEO & GEO Keywords across visible insights
  const aggregatedKeywords = useMemo(() => {
    const primary = new Set<string>();
    const longTail = new Set<string>();
    const questions = new Set<string>();
    const aiQueries = new Set<string>();

    for (const ins of filteredInsights) {
      const kw = ins.seo_keywords;
      if (!kw) continue;
      (kw.primary_keywords || []).forEach((k) => primary.add(k));
      (kw.long_tail_keywords || []).forEach((k) => longTail.add(k));
      (kw.question_keywords || []).forEach((k) => questions.add(k));
      (kw.ai_search_queries || []).forEach((k) => aiQueries.add(k));
    }

    return {
      primary: Array.from(primary),
      longTail: Array.from(longTail),
      questions: Array.from(questions),
      aiQueries: Array.from(aiQueries),
    };
  }, [filteredInsights]);

  const hasKeywords =
    aggregatedKeywords.primary.length > 0 ||
    aggregatedKeywords.longTail.length > 0 ||
    aggregatedKeywords.questions.length > 0 ||
    aggregatedKeywords.aiQueries.length > 0;

  const handleCopy = (text: string, key: string, label = 'Copied to clipboard!') => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(label);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const runGenerateInsights = () => {
    const targetReport = selectedReportId || (customUrl.trim() ? undefined : reportHistory[0]?.id);
    generateInsights.mutate({
      reportId: targetReport,
      url: customUrl.trim() || undefined,
      focus: focusArea,
    });
  };

  const handleGenerateFromReport = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (insights.length > 0) {
      setConfirmRegenerate(true);
      return;
    }
    runGenerateInsights();
  };

  return (
    <AppLayout>
      <Header
        title="AI Insights & Developer Action Hub"
        subtitle="Real report analysis, What-To & How-To execution playbooks, AI Developer Prompts, and SEO Keywords"
      />
      <div className="p-6 space-y-6">
        {/* Report-to-AI Generation Bar */}
        <div className="glass-card rounded-2xl p-4 sm:p-5 border border-primary/20 shadow-lg space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-primary" />
              <h2 className="text-sm font-bold text-foreground">Analyze Vision Report & Generate AI Execution Plan</h2>
            </div>
            <span className="text-xs text-muted-foreground">
              Produces real What-To-Do, How-To-Do, Developer AI Prompts & SEO Keywords
            </span>
          </div>

          <form onSubmit={handleGenerateFromReport} className="grid grid-cols-1 md:grid-cols-12 gap-3">
            {/* Select a generated report */}
            <div className="md:col-span-5">
              <select
                value={selectedReportId}
                onChange={(e) => {
                  setSelectedReportId(e.target.value);
                  if (e.target.value) setCustomUrl('');
                }}
                className="w-full h-10 px-3 bg-background/60 border border-border rounded-xl text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <option value="">
                  {reportHistory.length > 0
                    ? `Latest Report: ${reportHistory[0].domain} (${reportHistory[0].device} • SEO ${reportHistory[0].scores.seo})`
                    : 'No saved reports yet — enter URL or run Report'}
                </option>
                {reportHistory.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.domain} ({r.device}) — Perf {r.scores.performance} / SEO {r.scores.seo} / Agentic {r.scores.agentic_browsing}
                  </option>
                ))}
              </select>
            </div>

            {/* Or enter any domain URL */}
            <div className="md:col-span-4 relative">
              <Globe className="w-4 h-4 text-primary absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={customUrl}
                onChange={(e) => {
                  setCustomUrl(e.target.value);
                  if (e.target.value) setSelectedReportId('');
                }}
                placeholder="Or analyze domain URL directly..."
                className="w-full h-10 pl-9 pr-3 bg-background/60 border border-border rounded-xl text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 font-mono"
              />
            </div>

            {/* Focus area */}
            <div className="md:col-span-3 flex gap-2">
              <select
                value={focusArea}
                onChange={(e) => setFocusArea(e.target.value)}
                className="h-10 px-2.5 bg-background/60 border border-border rounded-xl text-xs text-foreground focus:outline-none"
              >
                <option value="all">Full Stack + SEO</option>
                <option value="performance">Web Performance</option>
                <option value="seo">SEO & Keywords</option>
                <option value="agentic">Agentic AI Readiness</option>
              </select>

              <Button
                type="submit"
                disabled={generateInsights.isPending}
                className="flex-1 h-10 mauve-btn-primary rounded-full text-xs gap-1.5"
              >
                {generateInsights.isPending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate AI
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div
            className={cn('metric-card cursor-pointer transition-all hover:border-primary', activeFilter === 'unread' && 'border-primary shadow-[0_0_15px_rgba(var(--primary),0.2)]')}
            onClick={() => setActiveFilter(activeFilter === 'unread' ? null : 'unread')}
          >
            <div className="flex items-center gap-2 text-primary mb-2">
              <Sparkles className="w-4 h-4" />
              <span className="text-xs sm:text-sm text-muted-foreground">Pending Review</span>
            </div>
            <p className="text-3xl font-bold text-foreground">{unreadCount}</p>
            <p className="text-xs text-muted-foreground mt-1">New real insights</p>
          </div>
          <div
            className={cn('metric-card cursor-pointer transition-all hover:border-destructive', activeFilter === 'high' && 'border-destructive shadow-[0_0_15px_rgba(var(--destructive),0.2)]')}
            onClick={() => setActiveFilter(activeFilter === 'high' ? null : 'high')}
          >
            <div className="flex items-center gap-2 text-destructive mb-2">
              <AlertTriangle className="w-4 h-4" />
              <span className="text-xs sm:text-sm text-muted-foreground">High Priority</span>
            </div>
            <p className="text-3xl font-bold text-foreground">{highImpactCount}</p>
            <p className="text-xs text-muted-foreground mt-1">Critical fixes</p>
          </div>
          <div
            className={cn('metric-card cursor-pointer transition-all hover:border-emerald-500', activeFilter === 'opportunity' && 'border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.2)]')}
            onClick={() => setActiveFilter(activeFilter === 'opportunity' ? null : 'opportunity')}
          >
            <div className="flex items-center gap-2 text-emerald-400 mb-2">
              <TrendingUp className="w-4 h-4" />
              <span className="text-xs sm:text-sm text-muted-foreground">Opportunities</span>
            </div>
            <p className="text-3xl font-bold text-foreground">{opportunityCount}</p>
            <p className="text-xs text-muted-foreground mt-1">Growth signals</p>
          </div>
          <div
            className={cn('metric-card cursor-pointer transition-all hover:border-accent', activeFilter === 'actioned' && 'border-accent shadow-[0_0_15px_rgba(var(--accent),0.2)]')}
            onClick={() => setActiveFilter(activeFilter === 'actioned' ? null : 'actioned')}
          >
            <div className="flex items-center gap-2 text-accent mb-2">
              <CheckCircle2 className="w-4 h-4" />
              <span className="text-xs sm:text-sm text-muted-foreground">Actioned</span>
            </div>
            <p className="text-3xl font-bold text-foreground">{actionedCount}</p>
            <p className="text-xs text-muted-foreground mt-1">Completed fixes</p>
          </div>
        </div>

        {/* AI Keywords for SEO & AI Search (GEO) Summary Hub */}
        {hasKeywords && (
          <div className="glass-card rounded-2xl p-5 border border-emerald-500/20 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border/50 pb-3">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-emerald-400" />
                <h3 className="font-bold text-foreground text-sm sm:text-base">
                  AI-Recommended SEO & Generative Search Keywords
                </h3>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1.5"
                onClick={() =>
                  handleCopy(
                    [
                      ...aggregatedKeywords.primary,
                      ...aggregatedKeywords.longTail,
                      ...aggregatedKeywords.questions,
                    ].join(', '),
                    'all-keywords',
                    'All SEO keywords copied!'
                  )
                }
              >
                {copiedKey === 'all-keywords' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                Copy All Keywords
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">Primary Head Keywords</p>
                <div className="flex flex-wrap gap-1.5">
                  {aggregatedKeywords.primary.map((kw, idx) => (
                    <Badge key={idx} variant="outline" className="text-xs bg-primary/10 border-primary/30 text-foreground cursor-pointer" onClick={() => handleCopy(kw, `pk-${idx}`, `Copied "${kw}"`)}>
                      {kw}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">High-Intent Long-Tail</p>
                <div className="flex flex-wrap gap-1.5">
                  {aggregatedKeywords.longTail.map((kw, idx) => (
                    <Badge key={idx} variant="outline" className="text-xs bg-emerald-500/10 border-emerald-500/30 text-foreground cursor-pointer" onClick={() => handleCopy(kw, `lt-${idx}`, `Copied "${kw}"`)}>
                      {kw}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">FAQ / People Also Ask</p>
                <div className="flex flex-wrap gap-1.5">
                  {aggregatedKeywords.questions.map((kw, idx) => (
                    <Badge key={idx} variant="outline" className="text-xs bg-amber-500/10 border-amber-500/30 text-foreground cursor-pointer" onClick={() => handleCopy(kw, `qk-${idx}`, `Copied "${kw}"`)}>
                      {kw}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#d4b8db]">AI Agent / LLM Prompts</p>
                <div className="flex flex-wrap gap-1.5">
                  {aggregatedKeywords.aiQueries.map((kw, idx) => (
                    <Badge key={idx} variant="outline" className="text-xs bg-[#c8a8ce]/10 border-[#c8a8ce]/30 text-foreground cursor-pointer hover:bg-[#c8a8ce]/20" onClick={() => handleCopy(kw, `aiq-${idx}`, `Copied "${kw}"`)}>
                      {kw}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Insights List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">
              Detailed AI Execution Playbook ({filteredInsights.length})
            </h2>
            {activeFilter && (
              <Button variant="outline" size="sm" onClick={() => setActiveFilter(null)}>
                Show All Insights
              </Button>
            )}
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center p-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : filteredInsights.length === 0 ? (
            <div className="text-center p-12 border border-dashed border-border rounded-2xl glass-card space-y-4">
              <Sparkles className="w-10 h-10 text-primary mx-auto opacity-80" />
              <div>
                <h3 className="text-base font-semibold text-foreground">No AI Insights Generated Yet</h3>
                <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                  Select a Vision Report or enter a website URL above to generate real diagnostics, AI Developer Prompts, SEO Keywords, and What-To / How-To steps.
                </p>
              </div>
              <Button
                onClick={() => handleGenerateFromReport()}
                disabled={generateInsights.isPending}
                className="rounded-full mauve-btn-primary gap-2 px-5"
              >
                {generateInsights.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Analyzing & Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" /> Analyze Latest Report & Generate Insights
                  </>
                )}
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              {filteredInsights.map((insight: Insight) => {
                const TypeIcon = getTypeIcon(insight.insight_type);
                const promptKey = `prompt-${insight.id}`;

                return (
                  <div
                    key={insight.id}
                    className={cn(
                      'glass-card rounded-2xl p-5 sm:p-6 border transition-all space-y-4',
                      getTypeStyles(insight.insight_type),
                      insight.is_actioned && 'opacity-75'
                    )}
                  >
                    {/* Header Row */}
                    <div className="flex items-start gap-4">
                      <div className={cn('p-3 rounded-xl shrink-0', getIconStyles(insight.insight_type))}>
                        <TypeIcon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap mb-1.5">
                            {insight.category && (
                              <Badge variant="outline" className="text-[11px] bg-secondary/70 border-border text-foreground font-semibold">
                                {insight.category}
                              </Badge>
                            )}
                            <span
                              className={cn(
                                'text-xs px-2.5 py-0.5 rounded-full font-medium',
                                insight.priority === 'high' && 'badge-danger',
                                insight.priority === 'medium' && 'badge-warning',
                                insight.priority === 'low' && 'badge-info'
                              )}
                            >
                              {insight.priority} priority
                            </span>
                            {insight.expected_impact && (
                              <Badge variant="outline" className="text-[11px] text-emerald-400 border-emerald-500/30 bg-emerald-500/10">
                                Impact: {insight.expected_impact}
                              </Badge>
                            )}
                            {insight.target_url && (
                              <span className="text-[11px] font-mono text-muted-foreground truncate max-w-[260px]">
                                {insight.target_url}
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground shrink-0">
                            {new Date(insight.created_at).toLocaleDateString()}
                          </span>
                        </div>

                        <h3 className="font-bold text-foreground text-lg">{insight.title}</h3>
                        <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{insight.description}</p>
                      </div>
                    </div>

                    {/* What To Do & How To Do It Grid */}
                    {(insight.what_to_do || (insight.how_to_do && insight.how_to_do.length > 0)) && (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
                        {insight.what_to_do && (
                          <div className="p-4 rounded-xl bg-background/60 border border-border/60 space-y-1.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                              <Wrench className="w-3.5 h-3.5" />
                              What To Do
                            </div>
                            <p className="text-sm text-foreground leading-relaxed">{insight.what_to_do}</p>
                          </div>
                        )}

                        {insight.how_to_do && insight.how_to_do.length > 0 && (
                          <div className="p-4 rounded-xl bg-background/60 border border-border/60 space-y-2">
                            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400">
                              <ListChecks className="w-3.5 h-3.5" />
                              How To Do It (Step-by-Step)
                            </div>
                            <ol className="space-y-1.5 list-decimal list-inside">
                              {insight.how_to_do.map((step, idx) => (
                                <li key={idx} className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                                  <span className="text-foreground/90">{step}</span>
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Action Items Checklist fallback if needed */}
                    {insight.action_items && insight.action_items.length > 0 && (
                      <div className="pt-1">
                        <p className="text-xs font-semibold text-foreground mb-1.5">Verification Checklist:</p>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {insight.action_items.map((rec, index) => (
                            <li key={index} className="flex items-start gap-2 text-xs text-muted-foreground">
                              <ArrowRight className="w-3.5 h-3.5 mt-0.5 text-primary flex-shrink-0" />
                              <span>{rec}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Ready-to-Use AI Developer Prompt */}
                    {insight.ai_prompt && (
                      <div className="rounded-xl border border-primary/30 bg-slate-950/70 overflow-hidden">
                        <div className="px-4 py-2.5 bg-primary/10 border-b border-primary/20 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-primary">
                            <Terminal className="w-3.5 h-3.5" />
                            AI Prompt for Developing / Fixing This Issue
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleCopy(insight.ai_prompt || '', promptKey, 'AI Developer Prompt copied!')}
                            className="h-7 text-xs gap-1.5 border-primary/40 hover:bg-primary/20"
                          >
                            {copiedKey === promptKey ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" /> Copy Prompt
                              </>
                            )}
                          </Button>
                        </div>
                        <pre className="p-4 text-xs text-slate-200 whitespace-pre-wrap font-mono leading-relaxed overflow-x-auto">
                          {insight.ai_prompt}
                        </pre>
                      </div>
                    )}

                    {/* Card Footer Buttons */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/40">
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant={insight.is_actioned ? 'outline' : 'default'}
                          onClick={() => markAsActioned.mutate({ id: insight.id, actioned: !insight.is_actioned })}
                          className={cn(!insight.is_actioned && 'rounded-full mauve-btn-primary')}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                          {insight.is_actioned ? 'Completed (Reopen)' : 'Mark Actioned'}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => deleteInsight.mutate(insight.id)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                          Dismiss
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmActionDialog
        open={confirmRegenerate}
        onOpenChange={setConfirmRegenerate}
        title="Replace Cached AI Insights?"
        description={`You currently have ${insights.length} cached AI insight(s) saved. Re-running AI analysis will replace the old insights for this domain with newly generated recommendations.`}
        confirmLabel="Generate & Replace"
        onConfirm={runGenerateInsights}
      />
    </AppLayout>
  );
};

export default Insights;
