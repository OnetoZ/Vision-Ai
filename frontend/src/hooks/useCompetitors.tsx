import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from './useAuth';
import { fetchApi } from '@/lib/api';

export interface Competitor {
  id: string;
  user_id: string;
  url: string;
  name: string;
  industry: string | null;
  competitor_type: string;
  status: 'active' | 'paused' | 'error' | 'crawling' | 'analyzing' | 'queued';
  scan_frequency: string | null;
  last_scanned_at: string | null;
  created_at: string;
  updated_at: string;
  latest_crawl_status?: string | null;
  metadata?: any;
}

export interface CrawlRun {
  id: string;
  competitor_id: string;
  status: string;
  pages_discovered: number;
  pages_analyzed: number;
  pages_failed: number;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface SEOGap {
  id: string;
  issue_type: string;
  issue_description: string;
  recommendation: string;
  severity: string;
  impact_score: number;
  competitor_scans?: {
    competitor_id?: string;
    competitors?: { name?: string };
  };
  created_at?: string;
}

export const useCompetitors = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const competitorsQuery = useQuery({
    queryKey: ['competitors', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const data = await fetchApi('/competitors');
      return data as Competitor[];
    },
    enabled: !!user,
  });

  const addCompetitor = useMutation({
    mutationFn: async (data: { name: string; url: string; industry?: string; competitor_type?: string }) => {
      return await fetchApi('/competitors', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['competitors'] });
      toast.success('Competitor added successfully!');
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to add competitor');
    },
  });

  const updateCompetitor = useMutation({
    mutationFn: async ({ id, name, competitor_type }: { id: string; name?: string; competitor_type?: string }) => {
      return await fetchApi(`/competitors/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name, competitor_type }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['competitors'] });
      toast.success('Competitor updated!');
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update competitor');
    },
  });

  const deleteCompetitor = useMutation({
    mutationFn: async (id: string) => {
      return await fetchApi(`/competitors/${id}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['competitors'] });
      toast.success('Competitor deleted');
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete competitor');
    },
  });

  const rescanCompetitor = useMutation({
    mutationFn: async (competitor: any) => {
      const id = typeof competitor === 'string' ? competitor : competitor.id;
      return await fetchApi(`/competitors/${id}/rescan`, {
        method: 'POST',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['competitors'] });
      toast.success('Rescan started successfully!');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to rescan competitor');
    },
  });

  return {
    competitors: competitorsQuery.data || [],
    isLoading: competitorsQuery.isLoading,
    isError: competitorsQuery.isError,
    refetch: competitorsQuery.refetch,
    addCompetitor,
    updateCompetitor,
    deleteCompetitor,
    rescanCompetitor,
    analyzeCompetitor: rescanCompetitor,
  };
};

export const useSEOGaps = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['seo-gaps', user?.id],
    queryFn: async (): Promise<SEOGap[]> => {
      try {
        const data = await fetchApi('/seo/gaps');
        if (Array.isArray(data)) return data as SEOGap[];
        if (data && Array.isArray((data as any).gaps)) return (data as any).gaps as SEOGap[];
        return [];
      } catch {
        return [];
      }
    },
    enabled: !!user,
  });
};

export const useCompetitorScans = (competitorId?: string) => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['scans', competitorId, user?.id],
    queryFn: async (): Promise<CrawlRun[]> => {
      try {
        const data = await fetchApi(`/crawls/${competitorId}`);
        if (Array.isArray(data)) return data as CrawlRun[];
        if (data && Array.isArray((data as any).crawls)) return (data as any).crawls as CrawlRun[];
        return [];
      } catch {
        return [];
      }
    },
    enabled: !!user && !!competitorId,
  });
};
