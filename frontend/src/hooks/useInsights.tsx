import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from './useAuth';
import { fetchApi } from '@/lib/api';

export interface SEOKeywordsBundle {
  primary_keywords?: string[];
  long_tail_keywords?: string[];
  question_keywords?: string[];
  ai_search_queries?: string[];
}

export interface Insight {
  id: string;
  user_id: string;
  competitor_id: string | null;
  report_id?: string | null;
  target_url?: string | null;
  category?: string;
  insight_type: 'opportunity' | 'threat' | 'trend' | 'recommendation';
  title: string;
  description: string;
  what_to_do?: string | null;
  how_to_do?: string[];
  ai_prompt?: string | null;
  seo_keywords?: SEOKeywordsBundle;
  expected_impact?: string | null;
  action_items: string[];
  priority: 'high' | 'medium' | 'low';
  is_read: boolean;
  is_actioned?: boolean;
  created_at: string;
}

export interface GenerateInsightsParams {
  reportId?: string;
  url?: string;
  competitorId?: string;
  focus?: string;
}

export const useInsights = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const insightsQuery = useQuery({
    queryKey: ['insights', user?.id],
    queryFn: async () => {
      if (!user) return [];
      try {
        const response = await fetchApi('/insights');
        if (Array.isArray(response)) return response as Insight[];
        if (response && Array.isArray((response as any).insights)) return (response as any).insights as Insight[];
        return [];
      } catch {
        return [];
      }
    },
    enabled: !!user,
  });

  const generateInsights = useMutation({
    mutationFn: async (params: GenerateInsightsParams = {}) => {
      return fetchApi('/insights/generate', {
        method: 'POST',
        body: JSON.stringify({
          report_id: params.reportId,
          url: params.url,
          competitor_id: params.competitorId,
          focus: params.focus || 'all',
        }),
      });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['insights'] });
      toast.success(`Generated ${data?.count || ''} real AI insights!`);
    },
    onError: (error: unknown) => {
      toast.error((error as Error).message || 'Failed to generate AI insights');
    },
  });

  const markAsRead = useMutation({
    mutationFn: async (id: string) => {
      return fetchApi(`/insights/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_read: true }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['insights'] });
    },
  });

  const markAsActioned = useMutation({
    mutationFn: async ({ id, actioned }: { id: string; actioned: boolean }) => {
      return fetchApi(`/insights/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_actioned: actioned, is_read: true }),
      });
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['insights'] });
      toast.success(vars.actioned ? 'Marked as actioned!' : 'Reopened insight');
    },
  });

  const deleteInsight = useMutation({
    mutationFn: async (id: string) => {
      return fetchApi(`/insights/${id}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['insights'] });
      toast.success('Insight removed');
    },
  });

  const insights = insightsQuery.data || [];
  const unreadCount = insights.filter((i) => !i.is_read).length;

  return {
    insights,
    unreadCount,
    isLoading: insightsQuery.isLoading,
    generateInsights,
    markAsRead,
    markAsActioned,
    deleteInsight,
    refetch: insightsQuery.refetch,
  };
};
