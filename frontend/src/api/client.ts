/** A fetch wrapper that turns failures into errors the screens can show. */

export const UNREACHABLE_MESSAGE =
  "Can't reach the Accountable server. Check that it's running, then try again.";

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  page_size: number;
};

type ErrorKind = 'validation' | 'not-found' | 'conflict' | 'unreachable' | 'server';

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

export function isUnreachable(error: unknown): boolean {
  return error instanceof ApiError && error.kind === 'unreachable';
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.kind === 'not-found';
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
  notFound: 404,
  conflict: 409,
  unprocessable: 422,
  firstServerError: 500,
} as const;

type ErrorBody = { detail?: unknown } | undefined;

/** Sends the request. A network failure becomes an "unreachable" error; an abort stays as it is. */
async function send(
  path: string,
  { method = 'GET', body, params, signal }: Options,
): Promise<Response> {
  try {
    return await fetch(withParams(path, params), {
      method,
      signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError('unreachable', 0, UNREACHABLE_MESSAGE);
  }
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
  // The dev server's proxy answers 5xx without JSON when the backend is down.
  if (status >= HttpStatus.firstServerError && body === undefined) {
    return new ApiError('unreachable', status, UNREACHABLE_MESSAGE);
  }
  return new ApiError('server', status, 'Something went wrong on the server. Try again.');
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const response = await send(path, options);
  if (response.status === HttpStatus.noContent) return undefined as T;
  const data = await readJson(response);
  if (response.ok) return data as T;
  throw errorFor(response.status, data as ErrorBody);
}
