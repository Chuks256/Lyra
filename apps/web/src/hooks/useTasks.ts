import { useQuery } from '@tanstack/react-query';
import { getTasks, createTask } from '../lib/api';
import { useCallback } from 'react';
import type { Task } from '../lib/types';

export function useTasks() {
  const { data: tasks = [], isLoading, refetch } = useQuery<Task[]>({
    queryKey: ['tasks'],
    queryFn: getTasks,
    refetchInterval: 10_000,
    retry: false,
  });

  const runTask = useCallback(
    async (params: { prompt: string; model?: string; conversationId?: string }) => {
      const task = await createTask(params);
      await refetch();
      return task;
    },
    [refetch]
  );

  const runningTasks = tasks.filter((t) => t.status === 'running' || t.status === 'pending');

  return { tasks, runningTasks, isLoading, runTask };
}
