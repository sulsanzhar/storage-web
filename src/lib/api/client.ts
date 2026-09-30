import "server-only";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ApiOptions = Omit<RequestInit, "body"> & { body?: unknown };

export async function api<T>(
  path: string,
  { body, headers, ...init }: ApiOptions = {},
): Promise<T> {
  const baseUrl = process.env.API_URL;
  if (!baseUrl) throw new Error("API_URL is not set");

  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    throw new ApiError(
      response.status,
      response.statusText,
      await response.json().catch(() => undefined),
    );
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
