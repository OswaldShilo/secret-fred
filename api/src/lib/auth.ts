import { HttpError, type Event } from './http';

/**
 * The caller's identity. Read ONLY from the JWT claims that API Gateway's Cognito authorizer has
 * already verified. Never from the request body, query string or path.
 */
export function callerSub(event: Event): string {
  const sub = event.requestContext?.authorizer?.jwt?.claims?.sub;
  if (typeof sub !== 'string' || !sub) throw new HttpError(401, 'Sign in first');
  return sub;
}
