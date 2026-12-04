import React, { useState } from 'react';
import { FileText, ExternalLink, TrendingUp, BarChart3, Info, RefreshCw, Flame, ChevronDown, ChevronUp, Globe } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import Header from '@/components/layout/Header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useContentTracker } from '@/hooks/useContentTracker';
import ConfirmActionDialog from '@/components/ConfirmActionDialog';

const Content = () => {
  const { data: trackerData, isLoading, refetch, syncContent } = useContentTracker();
  const [expandedSiteIds, setExpandedSiteIds] = useState<Record<string, boolean>>({});
  const [confirmSync, setConfirmSync] = useState(false);

  const toggleSiteDropdown = (id: string) => {
    setExpandedSiteIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getMomentumBadge = (momentum: string) => {
    switch (momentum) {
      case 'High':
        return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
      case 'Medium':
        return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
      default:
        return 'text-muted-foreground bg-secondary border-border';
    }
  };

  const totalArticles = (trackerData || []).reduce((acc, curr) => acc + (curr.articleCount || 0), 0);
  const activeCompetitors = (trackerData || []).filter((c) => (c.articleCount || 0) > 0).length;
  const sitesWithWords = (trackerData || []).filter((c) => (c.avgWordCount || 0) > 0);
  const avgWordCount = sitesWithWords.length
    ? Math.round(sitesWithWords.reduce((acc, c) => acc + (c.avgWordCount || 0), 0) / sitesWithWords.length)
    : 0;

  return (
    <AppLayout>
      <Header
        title="Content & Route Tracker"
        subtitle="Click any company below to expand all discovered routes, pages, status codes, and word counts"
      >
        <Button
          size="sm"
          onClick={() => {
            if (totalArticles > 0) {
              setConfirmSync(true);
            } else {
              syncContent.mutate();
            }
          }}
          disabled={syncContent.isPending}
          className="bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 h-8 text-xs font-semibold"
        >
          <RefreshCw className={cn("w-3.5 h-3.5", syncContent.isPending && "animate-spin")} />
          {syncContent.isPending ? 'Checking All Routes...' : 'Sync All Routes'}
        </Button>
      </Header>

      <div className="p-6 space-y-6">
        {/* Top Metric Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="metric-card">
            <div className="flex items-center gap-2 text-primary mb-3">
              <FileText className="w-4 h-4" />
              <span className="text-sm text-muted-foreground">Total Discovered Routes &amp; Pages</span>
            </div>
            <p className="text-3xl font-bold text-foreground">{totalArticles}</p>
            <p className="text-xs text-muted-foreground mt-1">Across all tracked domains</p>
          </div>

          <div className="metric-card">
            <div className="flex items-center gap-2 text-emerald-500 mb-3">
              <TrendingUp className="w-4 h-4" />
              <span className="text-sm text-muted-foreground">Indexed Websites</span>
            </div>
            <p className="text-3xl font-bold text-foreground">{activeCompetitors}</p>
            <p className="text-xs text-muted-foreground mt-1">Sites with live route snapshots</p>
          </div>

          <div className="metric-card">
            <div className="flex items-center gap-2 text-accent mb-3">
              <BarChart3 className="w-4 h-4" />
              <span className="text-sm text-muted-foreground">Avg. Word Depth</span>
            </div>
            <p className="text-3xl font-bold text-foreground">{avgWordCount}</p>
            <p className="text-xs text-muted-foreground mt-1">Words per live HTTP 200 page</p>
          </div>
        </div>

        {/* Click-to-Expand Website Routes Dropdown List */}
        <div className="glass-card rounded-xl overflow-hidden shadow-sm">
          <div className="p-5 border-b border-border/60 flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="font-semibold text-foreground text-sm">Tracked Websites — Click a Site to View All Pages</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Select My Company or any Competitor to expand its discovered routes &amp; pages</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => refetch()} className="gap-2 h-8 text-xs">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
          </div>

          <div className="divide-y divide-border/60">
            {isLoading ? (
              <div className="flex justify-center p-8 text-muted-foreground text-sm">
                <RefreshCw className="w-4 h-4 animate-spin mr-2" /> Loading real content &amp; routes...
              </div>
            ) : !trackerData || trackerData.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">
                No tracked sites found. Add websites in the Competitors page to start tracking real pages.
              </div>
            ) : (
              trackerData.map((comp) => {
                const isExpanded = !!expandedSiteIds[comp.id];
                const isSelf = comp.competitor_type === 'self';

                return (
                  <div key={comp.id} className="transition-colors">
                    {/* Clickable Company Header Row */}
                    <button
                      type="button"
                      onClick={() => toggleSiteDropdown(comp.id)}
                      className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-muted/30 transition-colors text-left"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Globe className="w-4 h-4 text-primary shrink-0" />
                          <span className="font-semibold text-foreground">{comp.name}</span>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px] uppercase font-bold",
                              isSelf ? "bg-primary/15 text-primary border-primary/30" : "bg-accent/15 text-accent border-accent/30"
                            )}
                          >
                            {isSelf ? 'My Company' : (comp.competitor_type || 'Competitor')}
                          </Badge>
                          <Badge variant="outline" className={getMomentumBadge(comp.momentum)}>
                            {comp.momentum === 'High' && <Flame className="w-3 h-3 mr-1 inline" />}
                            {comp.momentum}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground truncate max-w-md pl-6">{comp.url}</p>
                      </div>

                      <div className="flex items-center gap-5 shrink-0">
                        <div className="text-right hidden sm:block">
                          <p className="text-xs text-muted-foreground">Index Summary</p>
                          <p className="text-sm font-medium text-foreground">{comp.publishingFrequency}</p>
                        </div>
                        <div className="text-right min-w-[60px]">
                          <p className="text-xs text-muted-foreground">Routes</p>
                          <p className="text-base font-bold text-primary">{comp.articleCount}</p>
                        </div>
                        <div className="p-1.5 rounded-lg bg-secondary/70 text-foreground">
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </div>
                      </div>
                    </button>

                    {/* Expanded Dropdown Panel Listing Every Route & Page for This Company */}
                    {isExpanded && (
                      <div className="px-4 sm:px-6 pb-5 pt-2 bg-background/40 border-t border-border/40 space-y-2.5 animate-fade-in">
                        <div className="flex items-center justify-between text-xs text-muted-foreground pb-1">
                          <span>All discovered routes &amp; pages for <strong className="text-foreground">{comp.name}</strong> ({comp.feed.length})</span>
                          <a
                            href={comp.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-primary hover:underline flex items-center gap-1"
                          >
                            Open Site <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>

                        {comp.feed.length === 0 ? (
                          <div className="p-6 rounded-xl border border-dashed border-border bg-card/40 flex flex-col items-center justify-center text-muted-foreground text-xs">
                            <Info className="w-5 h-5 mb-2 text-warning" />
                            <p className="font-medium text-foreground">No routes indexed yet for {comp.name}</p>
                            <p className="mt-1 mb-3">Click &quot;Sync All Routes&quot; to inspect sitemap.xml, rendered links, and router paths.</p>
                            <Button size="sm" onClick={() => syncContent.mutate()} disabled={syncContent.isPending}>
                              Sync All Routes Now
                            </Button>
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1 scrollbar-thin">
                            {comp.feed.map((post) => {
                              const statusCode = post.status_code ?? 200;
                              const isErrorStatus = statusCode >= 400;
                              const isHash = post.url.includes('#');

                              return (
                                <div
                                  key={post.id}
                                  className="p-3.5 rounded-xl bg-card/70 border border-border/60 flex items-start justify-between gap-4 hover:border-primary/40 transition-colors"
                                >
                                  <div className="space-y-1 min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-secondary text-primary font-semibold">
                                        {post.path || '/'}
                                      </span>
                                      <Badge
                                        variant="outline"
                                        className={cn(
                                          "text-[10px]",
                                          isHash
                                            ? "border-[#8f6b97]/35 dark:border-[#c8a8ce]/35 text-[#6b4675] dark:text-[#dfc4e5] bg-[#c8a8ce]/20 dark:bg-[#c8a8ce]/15"
                                            : isErrorStatus
                                              ? "border-amber-500/35 text-amber-600 dark:text-amber-400 bg-amber-500/10"
                                              : "border-emerald-500/35 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
                                        )}
                                      >
                                        {isHash ? 'SPA Section' : `HTTP ${statusCode}`}
                                      </Badge>
                                      {post.word_count ? (
                                        <span className="text-[11px] text-muted-foreground">{post.word_count} words</span>
                                      ) : null}
                                      {post.discovered_at && (
                                        <span className="text-[11px] text-muted-foreground">• {post.discovered_at}</span>
                                      )}
                                    </div>
                                    <h4 className="text-sm font-medium text-foreground truncate">{post.title}</h4>
                                    {post.snippet && (
                                      <p className="text-xs text-muted-foreground line-clamp-2">{post.snippet}</p>
                                    )}
                                  </div>
                                  {post.url && (
                                    <Button size="icon" variant="ghost" asChild className="shrink-0 h-8 w-8">
                                      <a href={post.url} target="_blank" rel="noreferrer" title={post.url}>
                                        <ExternalLink className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                                      </a>
                                    </Button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <ConfirmActionDialog
        open={confirmSync}
        onOpenChange={setConfirmSync}
        title="Replace Cached Content Snapshots?"
        description={`You currently have ${totalArticles} cached route(s) indexed. Syncing all routes will re-crawl sitemaps and live pages and replace old snapshots with updated content.`}
        confirmLabel="Sync & Replace"
        onConfirm={() => syncContent.mutate()}
      />
    </AppLayout>
  );
};

export default Content;
