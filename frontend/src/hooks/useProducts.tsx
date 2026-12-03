import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from './useAuth';
import { fetchApi } from '@/lib/api';

export interface Product {
  id: string;
  competitor_id: string;
  name: string;
  description?: string;
  category?: string;
  price?: string | number | null;
  currency?: string;
  availability?: string | null;
  features?: string[];
  url?: string;
  created_at?: string;
}

export const useProducts = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['products', user?.id],
    queryFn: async (): Promise<Product[]> => {
      if (!user) return [];
      try {
        const response = await fetchApi('/products');
        return Array.isArray(response) ? response : (response.products || []);
      } catch {
        return [];
      }
    },
    enabled: !!user,
  });

  const extractProducts = useMutation({
    mutationFn: async () => {
      return fetchApi('/products/extract', { method: 'POST' });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success(`Extracted ${res?.extracted ?? 0} real products & services!`);
    },
    onError: (err: unknown) => {
      toast.error((err as Error).message || 'Failed to extract products');
    },
  });

  return {
    ...query,
    extractProducts,
  };
};
