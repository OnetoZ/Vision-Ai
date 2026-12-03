import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from './useAuth';
import { fetchApi } from '@/lib/api';

export interface PricePlan {
  id: string;
  name: string;
  price: number | null;
  currency: string;
  tier: string;
  billing_period?: string;
  pricing_type?: string;
  lastChange: string;
  strategy: string;
  features?: string[];
  source_url?: string;
}

export interface PriceMonitorData {
  id: string;
  name: string;
  url: string;
  plans: PricePlan[];
}

export const usePriceMonitor = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['pricing', user?.id],
    queryFn: async (): Promise<PriceMonitorData[]> => {
      if (!user) return [];
      try {
        const response = await fetchApi('/pricing');
        const rawPlans = response?.plans || [];

        if (Array.isArray(rawPlans) && rawPlans.length > 0) {
          const compMap = new Map<string, PriceMonitorData>();
          for (const p of rawPlans) {
            const cId = p.competitor_id;
            if (!compMap.has(cId)) {
              compMap.set(cId, {
                id: cId,
                name: p.competitor_name,
                url: p.competitor_url,
                plans: [],
              });
            }
            compMap.get(cId)!.plans.push({
              id: p.id,
              name: p.name,
              price: p.price !== null && p.price !== undefined ? Number(p.price) : null,
              currency: p.currency || '',
              tier: p.tier || 'Tier',
              billing_period: p.billing_period,
              pricing_type: p.pricing_type,
              lastChange: p.lastChange || 'Extracted',
              strategy: p.strategy || 'Public Tier',
              features: p.features || [],
              source_url: p.source_url,
            });
          }
          return Array.from(compMap.values());
        }

        return [];
      } catch {
        return [];
      }
    },
    enabled: !!user,
  });

  const extractPricing = useMutation({
    mutationFn: async () => {
      return fetchApi('/pricing/extract', { method: 'POST' });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['pricing'] });
      toast.success(`Extracted ${res?.extracted ?? 0} real pricing plans!`);
    },
    onError: (err: unknown) => {
      toast.error((err as Error).message || 'Pricing extraction failed');
    },
  });

  return {
    ...query,
    extractPricing,
  };
};
