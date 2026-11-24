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

export interface VisionRegion {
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

export type LighthouseRegion = VisionRegion;

export interface VisionAuditReport {
  url: string;
  device: string;
  state: string;
  version: string;
  requested_at: string;
  is_live_audit?: boolean;
  ttfb_ms?: number;
  status_code?: number;
  title?: string;
  meta_description?: string;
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
  regions: VisionRegion[];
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

export type LighthouseAuditReport = VisionAuditReport;

export const useVisionReport = (url?: string, device: string = 'mobile', timestamp?: number) => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['vision-report', url, device, timestamp, user?.id],
    queryFn: async (): Promise<VisionAuditReport> => {
      const params = new URLSearchParams();
      if (url) params.append('url', url);
      params.append('device', device);
      if (timestamp) params.append('_t', String(timestamp));

      const endpoint = `/reports/vision?${params.toString()}`;
      return await fetchApi(endpoint);
    },
    enabled: !!user,
    staleTime: 0, // Always allow fresh audit runs when requested
  });
};

export const useLighthouseReport = useVisionReport;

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
