import { useQuery } from '@tanstack/react-query';
import { useAuth } from './useAuth';
import { fetchApi } from '@/lib/api';

export interface SEOAdvisorData {
  id: string;
  name: string;
  url: string;
  has_scan?: boolean;
  source?: string;
  pages_crawled?: number;
  critical_issues?: number;
  total_issues?: number;
  scores: {
    onPage: number;
    technical: number;
    content: number;
    overall: number;
  };
  suggestions?: string[];
  details: {
    onPage: { checks: { label: string; score: number; issue?: string | null }[] };
    technical: { checks: { label: string; score: number; issue?: string | null }[] };
    content: { checks: { label: string; score: number; issue?: string | null }[] };
  };
}

export interface SEOHistoryPoint {
  date: string | null;
  label: string;
  is_self: boolean;
  name: string;
  overall: number;
  technical: number;
  content: number;
}

export const useSEOAdvisor = (competitorId?: string) => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['seo-scores', competitorId, user?.id],
    queryFn: async (): Promise<SEOAdvisorData[]> => {
      if (!user) return [];
      try {
        const url = competitorId ? `/seo/scores/${competitorId}` : '/seo/overview';
        const response = await fetchApi(url);
        if (response?.seo_data) return response.seo_data;
        if (response?.latest) return [response.latest];
        return [];
      } catch {
        return [];
      }
    },
    enabled: !!user,
  });
};

export const useSEOHistory = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['seo-history', user?.id],
    queryFn: async (): Promise<SEOHistoryPoint[]> => {
      if (!user) return [];
      try {
        const response = await fetchApi('/seo/history');
        return response?.history || [];
      } catch {
        return [];
      }
    },
    enabled: !!user,
  });
};
