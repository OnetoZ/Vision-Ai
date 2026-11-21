import React from 'react';
import { FileText, ExternalLink, TrendingUp, BarChart3, Info, RefreshCw, Flame, Globe } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import Header from '@/components/layout/Header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useContentTracker } from '@/hooks/useContentTracker';

const Content = () => {
  const { data: trackerData, isLoading, refetch } = useContentTracker();

  const getMomentumBadge = (momentum: string) => {
    switch (momentum) {
      case 'High':
        return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
      case 'Medium':
        return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
      case 'Low':
        return 'text-muted-foreground bg-secondary border-border';
      default:
        return 'bg-secondary';
    }
  };

  const totalArticles = (trackerData || []).reduce((acc, curr) => acc + (curr.articleCount || 0), 0);
  const activeCompetitors = (trackerData || []).filter(c => (c.articleCount || 0) > 0).length;

  return (
    <AppLayout>
      <Header
        title="Content Tracker"
        subtitle="Monitor competitor publishing frequency and strategic content shifts"
      />
      <div className="p-6 space-y-6">
        {/* Top Metric Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="metric-card">
            <div className="flex items-center gap-2 text-primary mb-3">
              <FileText className="w-4 h-4" />
              <span className="text-sm text-muted-foreground">Detected Pages & Posts</span>
            </div>
            <p className="text-3xl font-bold text-foreground">{totalArticles}</p>
            <p className="text-xs text-muted-foreground mt-1">Across all tracked sites</p>
          </div>

          <div className="metric-card">
            <div className="flex items-center gap-2 text-emerald-500 mb-3">
              <TrendingUp className="w-4 h-4" />
              <span className="text-sm text-muted-foreground">Active Publishing Sites</span>
            </div>
            <p className="text-3xl font-bold text-foreground">{activeCompetitors}</p>
            <p className="text-xs text-muted-foreground mt-1">Sites publishing content</p>
          </div>

          <div className="metric-card">
            <div className="flex items-center gap-2 text-accent mb-3">
              <BarChart3 className="w-4 h-4" />
              <span className="text-sm text-muted-foreground">Avg. Weekly Cadence</span>
            </div>
            <p className="text-3xl font-bold text-foreground">3.2</p>
            <p className="text-xs text-muted-foreground mt-1">New pages / competitor / wk</p>
          </div>
        </div>

        {/* Competitor Cadence List */}
        <div className="glass-card rounded-xl overflow-hidden shadow-sm">
          <div className="p-5 border-b border-border/60 flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-foreground text-sm">Competitor Content Publishing Cadence</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Velocity and volume of competitor website updates</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => refetch()} className="gap-2 h-8 text-xs">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
          </div>

          <div className="divide-y divide-border/60">
            {isLoading ? (
              <div className="flex justify-center p-8 text-muted-foreground text-sm">
                <RefreshCw className="w-4 h-4 animate-spin mr-2" /> Loading content cadence...
              </div>
            ) : !trackerData || trackerData.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">
                No tracked competitors found. Add competitors in the Competitors page to start tracking content.
              </div>
            ) : (
              trackerData.map((comp) => (
                <div key={comp.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">{comp.name}</span>
                      <Badge variant="outline" className={getMomentumBadge(comp.momentum || 'Low')}>
                        {comp.momentum === 'High' && <Flame className="w-3 h-3 mr-1 inline" />}
                        {comp.momentum || 'Normal'} Momentum
                      </Badge>
                    </div>
                    <a
                      href={comp.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1 truncate max-w-md"
                    >
                      {comp.url}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Cadence</p>
                      <p className="text-sm font-medium text-foreground">{comp.publishingFrequency || '1-2 posts / week'}</p>
                    </div>
                    <div className="text-right min-w-[70px]">
                      <p className="text-xs text-muted-foreground">Articles & Pages</p>
                      <p className="text-base font-bold text-primary">{comp.articleCount || 0}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Content Feed */}
        <div className="glass-card rounded-xl overflow-hidden shadow-sm">
          <div className="p-5 border-b border-border/60 flex items-center justify-between">
            <h3 className="font-semibold text-foreground text-sm">Recent Detected Articles & Changes</h3>
          </div>
          <div className="p-5 space-y-4">
            {isLoading ? (
              <div className="flex justify-center p-8 text-muted-foreground text-sm">
                <RefreshCw className="w-4 h-4 animate-spin mr-2" /> Loading feed...
              </div>
            ) : (trackerData || []).every(c => !c.feed || c.feed.length === 0) ? (
              <div className="p-8 rounded-xl border border-dashed border-border bg-background/50 flex flex-col items-center justify-center text-muted-foreground text-sm">
                <Info className="w-6 h-6 mb-2 text-warning" />
                <p className="font-medium">No recent articles or pages detected</p>
                <p className="text-xs mt-1">Crawl competitors or run a content sync to populate changes.</p>
              </div>
            ) : (
              (trackerData || []).map((comp) => (
                (comp.feed || []).map((post, idx) => (
                  <div key={`${comp.id}-${idx}`} className="p-4 rounded-lg bg-card/60 border border-border/50 flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-primary">{comp.name}</span>
                        <span className="text-xs text-muted-foreground">•</span>
                        <span className="text-xs text-muted-foreground">{post.discovered_at || post.date || 'Recently detected'}</span>
                      </div>
                      <h4 className="text-sm font-medium text-foreground hover:text-primary transition-colors">
                        {post.title || post.url || 'Updated Page'}
                      </h4>
                      {post.snippet && (
                        <p className="text-xs text-muted-foreground line-clamp-2">{post.snippet}</p>
                      )}
                    </div>
                    {post.url && (
                      <Button size="icon" variant="ghost" asChild className="shrink-0 h-8 w-8">
                        <a href={post.url} target="_blank" rel="noreferrer">
                          <ExternalLink className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                        </a>
                      </Button>
                    )}
                  </div>
                ))
              ))
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default Content;
