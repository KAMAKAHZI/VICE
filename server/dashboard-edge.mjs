// The deploy bundle includes the same two handlers used by server/dashboard.mjs.
import {handler as turn} from './turn.mjs';
import {handler as ouv} from './ouv.mjs';

Deno.serve(async request => {
  const path = new URL(request.url).pathname;
  const headers = {'Content-Type': 'application/json', 'Cache-Control': 'no-store'};
  const fail = (status, error) => Response.json({error}, {status, headers});
  const isTurn = path.endsWith('/vice-dashboard/turn');
  if (!isTurn && !path.endsWith('/vice-dashboard/ouv')) return fail(404, 'Unknown route');
  if (request.method !== (isTurn ? 'GET' : 'POST')) return fail(405, 'Method not allowed');
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return fail(401, 'Authentication required');
  if (Number(request.headers.get('content-length')) > 8192) return fail(413, 'Request too large');
  let body = '';
  if (request.body) {
    const decoder = new TextDecoder();
    let size = 0;
    for await (const chunk of request.body) {
      size += chunk.byteLength;
      if (size > 8192) return fail(413, 'Request too large');
      body += decoder.decode(chunk, {stream:true});
    }
    body += decoder.decode();
  }
  const handler = isTurn ? turn : ouv;
  const result = await handler({httpMethod: request.method, headers: {authorization}, body});
  return new Response(result.body, {status: result.statusCode, headers: result.headers});
});
