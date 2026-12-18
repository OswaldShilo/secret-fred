import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';

export type Event = APIGatewayProxyEventV2WithJWTAuthorizer;
export type Result = APIGatewayProxyStructuredResultV2;

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export const badRequest = (msg: string) => new HttpError(400, msg);
export const forbidden = (msg = 'Not allowed') => new HttpError(403, msg);
export const notFound = (msg = 'Not found') => new HttpError(404, msg);
export const conflict = (msg: string, extra?: Record<string, unknown>) => new HttpError(409, msg, extra);

function cors(): Record<string, string> {
  return {
    'access-control-allow-origin': process.env.ALLOWED_ORIGIN || '*',
    'access-control-allow-headers': 'authorization,content-type',
    'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
  };
}

export function json(statusCode: number, body: unknown): Result {
  return {
    statusCode,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors() },
    body: JSON.stringify(body),
  };
}

export function parseBody(event: Event): Record<string, unknown> {
  if (!event.body) return {};
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
    const v = JSON.parse(raw);
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch {
    /* fall through */
  }
  throw badRequest('Body must be a JSON object');
}

export function param(event: Event, name: string): string {
  const v = event.pathParameters?.[name];
  if (!v) throw badRequest(`Missing ${name}`);
  return decodeURIComponent(v);
}

export function str(v: unknown, field: string, max: number, required = true): string {
  if (v === undefined || v === null || v === '') {
    if (required) throw badRequest(`${field} is required`);
    return '';
  }
  if (typeof v !== 'string') throw badRequest(`${field} must be text`);
  const s = v.trim();
  if (required && !s) throw badRequest(`${field} is required`);
  if (s.length > max) throw badRequest(`${field} is too long (max ${max})`);
  return s;
}

export function int(v: unknown, field: string, min: number, max: number): number {
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max)
    throw badRequest(`${field} must be a whole number from ${min} to ${max}`);
  return n;
}

type Route = (event: Event) => Promise<Result>;

/** Dispatch on the HTTP API routeKey ("POST /groups/{gid}/draw"), turning HttpErrors into JSON. */
export function router(routes: Record<string, Route>) {
  return async (event: Event): Promise<Result> => {
    const route = routes[event.routeKey];
    if (!route) return json(404, { error: 'No such route' });
    try {
      return await route(event);
    } catch (e) {
      if (e instanceof HttpError) return json(e.status, { error: e.message, ...e.extra });
      // Never log request bodies or pairs; just the route and error.
      console.error(JSON.stringify({ route: event.routeKey, error: String(e) }));
      return json(500, { error: 'Something went wrong. Please try again.' });
    }
  };
}
