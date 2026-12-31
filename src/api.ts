export async function request<T>(action: string, payload: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/engine', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, payload }), signal,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Request failed.');
  return result;
}
