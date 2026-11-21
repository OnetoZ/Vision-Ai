import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from './useAuth';
import { fetchApi } from '@/lib/api';

export interface Report {
  id: string;
  name: string;
  report_type: 'weekly' | 'monthly' | 'custom';
  description: string;
  last_generated: string | null;
  schedule: string | null;
  format: 'pdf' | 'csv' | 'json';
  created_at: string;
}

export interface LighthouseRegion {
  id: string;
  region: string;
  location: string;
  zone: string;
  flag: string;
  score: number;
  fcp: string;
  lcp: string;
  tbt: string;
  cls: string;
  speed_index: string;
  status: string;
}

export interface LighthouseAuditReport {
  url: string;
  device: string;
  state: string;
  version: string;
  requested_at: string;
  emulated_device: string;
  network_throttling: string;
  scores: {
    performance: number;
    accessibility: number;
    best_practices: number;
    seo: number;
    agentic_browsing: number;
  };
  performance_metrics: Record<string, {
    value: string;
    score: number;
    label: string;
    desc: string;
  }>;
  assets_summary: {
    total_requests: number;
    total_transferred_size: string;
    total_resource_size: string;
    html_size: string;
    js_size: string;
    css_size: string;
    image_size: string;
  };
  regions: LighthouseRegion[];
  audits: {
    performance: {
      score: number;
      insights: Array<{ title: string; savings: string; severity: string; desc: string }>;
      diagnostics: Array<{ name: string; value: string; status: string }>;
      passed_count: number;
    };
    accessibility: {
      score: number;
      issues: Array<{ title: string; severity: string; desc: string }>;
      checks: Array<{ name: string; status: string }>;
      passed_count: number;
    };
    best_practices: {
      score: number;
      issues: Array<{ title: string; severity: string; desc: string }>;
      checks: Array<{ name: string; status: string }>;
      passed_count: number;
    };
    seo: {
      score: number;
      issues: Array<{ title: string; severity: string; desc: string }>;
      checks: Array<{ name: string; status: string }>;
      passed_count: number;
    };
    agentic_browsing: {
      score: number;
      issues: Array<{ title: string; severity: string; desc: string }>;
      checks: Array<{ name: string; status: string }>;
      passed_count: number;
    };
  };
}

export const useLighthouseReport = (url?: string, device: string = 'mobile') => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['lighthouse-report', url, device, user?.id],
    queryFn: async (): Promise<LighthouseAuditReport> => {
      const endpoint = url 
        ? `/reports/lighthouse?url=${encodeURIComponent(url)}&device=${device}`
        : `/reports/lighthouse?device=${device}`;
      return await fetchApi(endpoint);
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 5, // 5 min cache
  });
};

export const useReports = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const reportsQuery = useQuery({
    queryKey: ['reports', user?.id],
    queryFn: async () => {
      if (!user) return [];
      try {
        const response = await fetchApi('/reports');
        return response as Report[];
      } catch (err) {
        return [];
      }
    },
    enabled: !!user,
  });

  const generateReport = useMutation({
    mutationFn: async (data: Partial<Report>) => {
      return fetchApi('/reports', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      toast.success('Report generated successfully!');
    },
    onError: (error: unknown) => {
      toast.error((error as Error).message || 'Failed to generate report');
    },
  });

  const reports = reportsQuery.data || [];

  return {
    reports,
    isLoading: reportsQuery.isLoading,
    generateReport,
    refetch: reportsQuery.refetch,
  };
};
