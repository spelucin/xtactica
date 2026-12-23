import { useEffect, useState } from 'preact/hooks';

/**
 * Hook unificado de carga JSON estática (`public/data/...`) con cancelación segura.
 * Centraliza el ciclo fetch/estado/error de los exploradores interactivos del cuaderno.
 */
export function useJsonData<T>(
  url: string | null,
  errorFallback = 'Error cargando datos.'
): { data: T | null; error: string | null } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    setError(null);
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Error cargando ${url} (${res.status})`);
        return res.json();
      })
      .then((json: T) => {
        if (!cancelled) setData(json);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : errorFallback);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [url, errorFallback]);

  return { data, error };
}
