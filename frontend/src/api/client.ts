/** A fetch wrapper that adds the session's token and turns failures into errors the screens can show. */

export const UNREACHABLE_MESSAGE =
  "Can't reach the Accountable server. Check your connection, then try again.";
export const SIGNED_OUT_MESSAGE = 'Sign in to continue.';

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  page_size: number;
};

type ErrorKind = 'validation' | 'not-found' | 'conflict' | 'unreachable' | 'signed-out' | 'server';

export class ApiError extends Error {
  readonly kind: ErrorKind;
  readonly status: number;
  /** For a 422: one message per field, keyed by the field's name. */
  readonly fieldErrors: Record<string, string>;

  constructor(
    kind: ErrorKind,
    status: number,
    message: string,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function isUnreachable(error: unknown): error is ApiError {
  return error instanceof ApiError && error.kind === 'unreachable';
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.kind === 'not-found';
}

export type TokenOptions = {
  /** Ask the session for a renewed token, where it can renew one. */
  refresh?: boolean;
};

export type AuthHooks = {
  /** The session's token, or null when signed out. */
  getToken: (options?: TokenOptions) => Promise<string | null>;
  /** Called when the server refuses the session, even with a fresh token. */
  onUnauthorized: () => void;
};

const NO_SESSION: AuthHooks = { getToken: async () => null, onUnauthorized: () => {} };
let auth: AuthHooks = NO_SESSION;

/** The auth feature calls this once it has a session, so this module doesn't import a feature. */
export function configureAuth(hooks: AuthHooks) {
  auth = hooks;
}

type Params = Record<string, string | number | boolean | null | undefined>;

export function withParams(path: string, params?: Params): string {
  if (!params) return path;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `${path}?${text}` : path;
}

type Options = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  params?: Params;
  signal?: AbortSignal;
};

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function fieldErrorsFrom(detail: unknown): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!Array.isArray(detail)) return errors;
  for (const item of detail) {
    if (
      item &&
      typeof item === 'object' &&
      Array.isArray(item.loc) &&
      typeof item.msg === 'string'
    ) {
      const field = String(item.loc[item.loc.length - 1] ?? '');
      if (field && !(field in errors)) errors[field] = item.msg;
    }
  }
  return errors;
}

/** The HTTP statuses that get their own handling. */
const HttpStatus = {
  noContent: 204,
  unauthorized: 401,
  notFound: 404,
  conflict: 409,
  unprocessable: 422,
  firstServerError: 500,
  serviceUnavailable: 503,
} as const;

type ErrorBody = { detail?: unknown } | undefined;

function headersFor(token: string | null, body: unknown): HeadersInit {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return headers;
}

/** Sends the request. A network failure becomes an "unreachable" error; an abort stays as it is. */
async function send(
  path: string,
  { method = 'GET', body, params, signal }: Options,
  token: string | null,
): Promise<Response> {
  try {
    return await fetch(withParams(path, params), {
      method,
      signal,
      headers: headersFor(token, body),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError('unreachable', 0, UNREACHABLE_MESSAGE);
  }
}

/**
 * After a 401, asks the session for a fresh token and tries once more, since an expired token
 * may only need renewing. If that's refused too, or there's no new token, the session has ended.
 */
async function retryWithFreshToken(
  path: string,
  options: Options,
  refused: string | null,
): Promise<Response> {
  const fresh = await auth.getToken({ refresh: true });
  if (fresh && fresh !== refused) {
    const response = await send(path, options, fresh);
    if (response.status !== HttpStatus.unauthorized) return response;
  }
  auth.onUnauthorized();
  throw new ApiError('signed-out', HttpStatus.unauthorized, SIGNED_OUT_MESSAGE);
}

function messageOr(detail: unknown, fallback: string): string {
  return typeof detail === 'string' ? detail : fallback;
}

function validationError(detail: unknown): ApiError {
  const fieldErrors = fieldErrorsFrom(detail);
  const first = Object.values(fieldErrors)[0];
  return new ApiError(
    'validation',
    HttpStatus.unprocessable,
    first ?? 'Check the highlighted fields',
    fieldErrors,
  );
}

function errorFor(status: number, body: ErrorBody): ApiError {
  const detail = body?.detail;
  if (status === HttpStatus.unprocessable) return validationError(detail);
  if (status === HttpStatus.notFound) {
    return new ApiError('not-found', status, messageOr(detail, 'Not found'));
  }
  if (status === HttpStatus.conflict) {
    return new ApiError('conflict', status, messageOr(detail, 'That change isn’t allowed'));
  }
  // The token check answers 503 when the sign-in service is out of reach. The session is
  // still good, so it's kept, and the screen shows the server's own message.
  if (status === HttpStatus.serviceUnavailable && typeof detail === 'string') {
    return new ApiError('unreachable', status, detail);
  }
  // The dev server's proxy answers 5xx without JSON when the backend is down.
  if (status >= HttpStatus.firstServerError && body === undefined) {
    return new ApiError('unreachable', status, UNREACHABLE_MESSAGE);
  }
  return new ApiError('server', status, 'Something went wrong on the server. Try again.');
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const token = await auth.getToken();
  let response = await send(path, options, token);
  if (response.status === HttpStatus.unauthorized) {
    response = await retryWithFreshToken(path, options, token);
  }
  if (response.status === HttpStatus.noContent) return undefined as T;
  const data = await readJson(response);
  if (response.ok) return data as T;
  throw errorFor(response.status, data as ErrorBody);
}
