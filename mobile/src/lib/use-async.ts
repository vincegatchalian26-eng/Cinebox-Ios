import { useEffect, useState, type DependencyList } from 'react';

export interface AsyncState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
}

export function useAsync<T>(
  load: () => Promise<T>,
  deps: DependencyList,
  options: { keepPrevious?: boolean } = {},
): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const keepPrevious = options.keepPrevious ?? false;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    if (!keepPrevious) setData(null);
    load()
      .then((result) => {
        if (alive) setData(result);
      })
      .catch((cause: unknown) => {
        if (!alive) return;
        setError(cause instanceof Error ? cause.message : 'Something went wrong. Try again.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // The caller owns the dependency list so each screen can refetch on its own keys.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, keepPrevious]);

  return {
    data,
    error,
    loading,
    reload: () => setTick((value) => value + 1),
  };
}
