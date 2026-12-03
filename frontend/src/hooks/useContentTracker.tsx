import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from './useAuth';
import { fetchApi } from '@/lib/api';

export interface ContentFeedItem {
  id: string;
  title: string;
  url: string;
  path?: string;
  status_code?: number;
  snippet?: string;
  word_count?: number;
  discovered_at?: string | null;
}

export interface ContentMonitorData {
  id: string;
  name: string;
  url: string;
  competitor_type?: string;
  articleCount: number;
  avgWordCount?: number;
  publishingFrequency: string;
  momentum: string;
  feed: ContentFeedItem[];
}

export const useContentTracker = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['content-overview', user?.id],
    queryFn: async (): Promise<ContentMonitorData[]> => {
      if (!user) return [];
      try {
        const response = await fetchApi('/content/overview');
        return response?.sites || [];
      } catch {
        return [];
      }
    },
    enabled: !!user,
  });

  const syncContent = useMutation({
    mutationFn: async () => {
      return fetchApi('/content/sync', { method: 'POST' });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['content-overview'] });
      toast.success(`Synced ${res?.synced_pages ?? 0} real routes & pages!`);
    },
    onError: (err: unknown) => {
      toast.error((err as Error).message || 'Failed to sync content');
    },
  });

  return {
    ...query,
    syncContent,
  };
};
