// Local mock API for UI testing: the real Lambda handlers on the in-memory DynamoDB fake.
// Trusts the JWT payload WITHOUT verifying it - local testing only, never deploy this.
import http from 'node:http';
import { FakeDb } from './fakeDb';
import { handler as groups } from '../src/groups';
import { handler as draw } from '../src/draw';
import { handler as slips } from '../src/slips';
import { handler as chat } from '../src/chat';

new FakeDb();
process.env.DEMO_MODE = 'true';
const routes: [string, string, (e: any) => Promise<any>][] = [
  ['POST', '/groups', groups], ['GET', '/codes/{code}', groups], ['POST', '/groups/{gid}/join', groups],
  ['GET', '/groups/{gid}/lobby', groups], ['PATCH', '/groups/{gid}', groups], ['PUT', '/groups/{gid}/me/wishlist', groups],
  ['POST', '/groups/{gid}/exclusions', groups], ['DELETE', '/groups/{gid}/exclusions/{a}/{b}', groups],
  ['GET', '/me/groups', groups], ['POST', '/groups/{gid}/demo/members', groups],
  ['POST', '/groups/{gid}/draw', draw], ['DELETE', '/groups/{gid}/members/{sub}', draw],
  ['GET', '/groups/{gid}/me/slip', slips], ['GET', '/groups/{gid}/receipt', slips],
  ['GET', '/groups/{gid}/me/chats', chat],
  ['GET', '/groups/{gid}/me/chats/{threadId}/messages', chat],
  ['POST', '/groups/{gid}/me/chats/{threadId}/messages', chat],
];
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization,content-type', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS' };
http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  const path = (req.url || '/').split('?')[0];
  let body = ''; for await (const c of req) body += c;
  for (const [m, tpl, fn] of routes) {
    if (m !== req.method) continue;
    const names: string[] = [];
    const re = new RegExp('^' + tpl.replace(/\{(\w+)\}/g, (_, n) => (names.push(n), '([^/]+)')) + '$');
    const mm = path.match(re); if (!mm) continue;
    const params = Object.fromEntries(names.map((n, i) => [n, mm[i + 1]]));
    const tok = (req.headers.authorization || '').replace(/^Bearer /, '');
    let claims: any = null; try { claims = JSON.parse(Buffer.from(tok.split('.')[1], 'base64url').toString()); } catch { /* no or bad token: unauthenticated */ }
    const r = await fn({ routeKey: `${m} ${tpl}`, pathParameters: params, body: body || undefined, requestContext: claims && tpl !== '/codes/{code}' ? { authorizer: { jwt: { claims } } } : {} });
    res.writeHead(r.statusCode, { ...cors, 'content-type': 'application/json' }); return res.end(r.body);
  }
  res.writeHead(404, cors); res.end('{"error":"no route"}');
}).listen(8787, () => console.log('mock api on :8787'));
