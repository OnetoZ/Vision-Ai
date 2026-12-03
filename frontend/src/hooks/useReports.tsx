import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from './useAuth';
import { fetchApi } from '@/lib/api';

export interface Report {
  id: string;
  name: string;
  report_type: string;
  description: string;
  last_generated: string | null;
  schedule: string | null;
  format: string;
  created_at: string;
}

export interface ReportHistoryItem {
  id: string;
  url: string;
  domain: string;
  device: string;
  title?: string;
  status_code?: number;
  ttfb_ms?: number;
  scores: {
    performance: number;
    accessibility: number;
    best_practices: number;
    seo: number;
    agentic_browsing: number;
  };
  speed_summary?: {
    performance_grade: string;
    performance_score: number;
    page_size_display: string;
    page_size_kb: number;
    load_time_ms: number;
    requests_probed: number;
    total_links_checked: number;
    broken_links_count: number;
  };
  performance_suggestions?: Array<{
    grade: string;
    score: number;
    suggestion: string;
    detail: string;
  }>;
  response_codes?: Array<{
    code: number;
    label: string;
    count: number;
  }>;
  content_by_type?: Array<{
    type: string;
    requests: number;
    size_bytes: number;
    size_display: string;
    percent_size: number;
    percent_requests: number;
  }>;
  content_by_domain?: Array<{
    domain: string;
    requests: number;
    size_bytes: number;
    size_display: string;
    percent_size: number;
    percent_requests: number;
  }>;
  broken_links?: Array<{
    url: string;
    source_type: string;
    found_in: string;
    status_code: number;
    reason: string;
  }>;
  file_requests?: Array<{
    url: string;
    type: string;
    source: string;
    domain: string;
    status_code: number;
    initial_status: number;
    size_bytes: number;
    size_kb: number;
    load_ms: number;
    has_cache: boolean;
    is_compressed: boolean;
    is_redirect: boolean;
    error?: string | null;
  }>;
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
  id?: string;
  url: string;
  domain?: string;
  device: string;
  state: string;
  version: string;
  requested_at: string;
  is_live_audit?: boolean;
  ttfb_ms?: number;
  status_code?: number;
  cdn_provider?: string;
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
  speed_summary?: {
    performance_grade: string;
    performance_score: number;
    page_size_display: string;
    page_size_kb: number;
    load_time_ms: number;
    requests_probed: number;
    total_links_checked: number;
    broken_links_count: number;
  };
  performance_suggestions?: Array<{
    grade: string;
    score: number;
    suggestion: string;
    detail: string;
  }>;
  response_codes?: Array<{
    code: number;
    label: string;
    count: number;
  }>;
  content_by_type?: Array<{
    type: string;
    requests: number;
    size_bytes: number;
    size_display: string;
    percent_size: number;
    percent_requests: number;
  }>;
  content_by_domain?: Array<{
    domain: string;
    requests: number;
    size_bytes: number;
    size_display: string;
    percent_size: number;
    percent_requests: number;
  }>;
  broken_links?: Array<{
    url: string;
    source_type: string;
    found_in: string;
    status_code: number;
    reason: string;
  }>;
  file_requests?: Array<{
    url: string;
    type: string;
    source: string;
    domain: string;
    status_code: number;
    initial_status: number;
    size_bytes: number;
    size_kb: number;
    load_ms: number;
    has_cache: boolean;
    is_compressed: boolean;
    is_redirect: boolean;
    error?: string | null;
  }>;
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
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: ['vision-report', url, device, timestamp, user?.id],
    queryFn: async (): Promise<VisionAuditReport> => {
      const params = new URLSearchParams();
      if (url) params.append('url', url);
      params.append('device', device);
      if (timestamp) params.append('_t', String(timestamp));

      const endpoint = `/reports/vision?${params.toString()}`;
      const result = await fetchApi(endpoint);
      queryClient.invalidateQueries({ queryKey: ['report-history'] });
      queryClient.invalidateQueries({ queryKey: ['seo-history'] });
      return result;
    },
    enabled: !!user && !!url,
    staleTime: 0,
    retry: false,
  });
};

export const useLighthouseReport = useVisionReport;

export const useReportHistory = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['report-history', user?.id],
    queryFn: async (): Promise<ReportHistoryItem[]> => {
      if (!user) return [];
      try {
        const res = await fetchApi('/reports/history');
        return Array.isArray(res) ? res : [];
      } catch {
        return [];
      }
    },
    enabled: !!user,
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
      } catch {
        return [];
      }
    },
    enabled: !!user,
  });

  const generateReport = useMutation({
    mutationFn: async (data: { url: string; device?: string }) => {
      return fetchApi('/reports/vision', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      queryClient.invalidateQueries({ queryKey: ['report-history'] });
      toast.success('Live Vision Report generated!');
    },
    onError: (error: unknown) => {
      toast.error((error as Error).message || 'Failed to generate report');
    },
  });

  return {
    reports: reportsQuery.data || [],
    isLoading: reportsQuery.isLoading,
    generateReport,
    refetch: reportsQuery.refetch,
  };
};
