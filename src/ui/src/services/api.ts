import { API_BASE_URL } from '../config/api-config';

export type ApiHealth = 'online' | 'no-database' | 'offline';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch {
    throw new ApiError('The API could not be reached.', 0);
  }

  if (!response.ok) {
    let message = `The API returned ${response.status}.`;
    try {
      const problem = (await response.json()) as { detail?: string; title?: string };
      message = problem.detail || problem.title || message;
    } catch {
      // Keep the HTTP status message when the response has no problem document.
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function jsonBody(body: unknown): Pick<RequestInit, 'headers' | 'body'> {
  return {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

/** Calls GET /api/categories: 200 means API and database are up, 503 means the API runs but MySQL is unreachable. */
export async function checkApi(): Promise<ApiHealth> {
  try {
    const response = await fetch(`${API_BASE_URL}/categories`);
    if (response.ok) return 'online';
    return response.status === 503 ? 'no-database' : 'offline';
  } catch {
    return 'offline';
  }
}
