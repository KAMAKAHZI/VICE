// The build supplies the original public files, public Supabase config and market handlers.
const marketRoutes = new Map([
  ['/.netlify/functions/yahoo', yahoo],
  ['/.netlify/functions/yahoo-search', search],
]);
const protectedRoutes = new Map([
  ['/api/turn-credentials', 'turn'],
  ['/.netlify/functions/turn-credentials', 'turn'],
  ['/.netlify/functions/ouv-final-deploy', 'ouv'],
]);
const staticHeaders = {
  'Cache-Control': 'no-store, max-age=0, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'geolocation=(), microphone=(self), camera=(self)',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};
function error(status, message) {
  return Response.json({error: message}, {status, headers: {'Cache-Control': 'no-store'}});
}
async function protectedRequest(request, route) {
  if (request.method !== (route === 'turn' ? 'GET' : 'POST')) return error(405, 'Method not allowed');
  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return error(401, 'Authentication required');
  if (Number(request.headers.get('content-length')) > 8192) return error(413, 'Request too large');
  try {
    const response = await fetch(baseUrl + '/functions/v1/vice-dashboard/' + route, {
      method: request.method,
      headers: {authorization, apikey: publicKey, 'content-type': 'application/json'},
      body: request.body,
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
    });
    return new Response(response.body, {
      status: response.status, headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store'},
    });
  } catch {
    return error(503, 'Dashboard service unavailable');
  }
}
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    const handler = marketRoutes.get(path);
    if (handler) {
      const result = await handler({
        httpMethod: request.method, queryStringParameters: Object.fromEntries(url.searchParams),
      });
      return new Response(result.body, {status: result.statusCode, headers: result.headers});
    }
    if (protectedRoutes.has(path)) return protectedRequest(request, protectedRoutes.get(path));
    if (!['GET','HEAD'].includes(request.method)) return error(405, 'Method not allowed');
    if (path === '/dashboard/') return Response.redirect(new URL('/dashboard' + url.search, url), 308);
    const page = path === '/' || path === '/dashboard' ? '/index.html' : path;
    const file = files[page] || files[page + '.html'];
    if (!file) return error(404, 'Page not found');
    let body = request.method === 'HEAD' ? null : file.body;
    if (body && file.binary) {
      const raw = atob(body);
      body = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) body[i] = raw.charCodeAt(i);
    }
    return new Response(body, {headers: {...staticHeaders, 'Content-Type': file.type}});
  },
};
