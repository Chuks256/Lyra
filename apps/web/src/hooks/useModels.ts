import { useQuery } from '@tanstack/react-query';
import { getModels } from '../lib/api';
import { useAppStore } from '../store/app-store';
import { useEffect } from 'react';
import type { ModelInfo } from '../lib/types';

export function useModels() {
  const { selectedModel, setSelectedModel } = useAppStore();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['models'],
    queryFn: getModels,
    refetchInterval: 30_000,
    retry: false,
  });

  const models: ModelInfo[] = data?.models ?? [];

  // Auto-select first available model
  useEffect(() => {
    if (!selectedModel && models.length > 0) {
      const available = models.find((m) => m.available);
      if (available) setSelectedModel(available.id);
    }
  }, [models, selectedModel, setSelectedModel]);

  return {
    models,
    isLoading,
    error,
    refetch,
    selectedModel,
    setSelectedModel,
  };
}
