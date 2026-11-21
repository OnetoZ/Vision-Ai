import { useQuery } from '@tanstack/react-query';
import { useAuth } from './useAuth';
import { fetchApi } from '@/lib/api';

export interface PricePlan {
  id: string;
  name: string;
  price: number;
  currency: string;
  tier: string;
  lastChange: string;
  strategy: string;
  features?: string[];
}

export interface PriceMonitorData {
  id: string;
  name: string;
  url: string;
  plans: PricePlan[];
}

export const usePriceMonitor = (competitorId?: string) => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['pricing', competitorId, user?.id],
    queryFn: async (): Promise<PriceMonitorData[]> => {
      if (!user) return [];
      try {
        const response = await fetchApi(competitorId ? `/pricing/${competitorId}` : '/pricing');
        const rawPlans = response?.plans || [];

        if (Array.isArray(rawPlans) && rawPlans.length > 0) {
          // Group by competitor
          const compMap = new Map<string, PriceMonitorData>();
          for (const p of rawPlans) {
            const cId = p.competitor_id || 'default';
            if (!compMap.has(cId)) {
              compMap.set(cId, {
                id: cId,
                name: p.competitor_name || 'Competitor',
                url: p.competitor_url || 'https://example.com',
                plans: [],
              });
            }
            compMap.get(cId)!.plans.push({
              id: p.id || String(Math.random()),
              name: p.name || 'Standard Plan',
              price: Number(p.price) || 0,
              currency: p.currency || '$',
              tier: p.tier || 'Mid',
              lastChange: p.lastChange || 'Recently',
              strategy: p.strategy || 'Value-Based',
              features: p.features || [],
            });
          }
          return Array.from(compMap.values());
        }

        return [];
      } catch (err) {
        console.error('Failed to fetch pricing:', err);
        return [];
      }
    },
    enabled: !!user,
  });
};
