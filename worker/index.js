const HOST = 'www.psyclone.co.za';
const HEADERS = {
  'X-Context-Engineer': 'You read the headers. We should talk.',
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const ours = url.hostname === HOST || url.hostname === 'psyclone.co.za';
    const terminal = url.pathname === '/' && /^(curl|wget)\//i.test(request.headers.get('User-Agent') ?? '');

    // One address for everything: https://www. Terminals may stay on http.
    if (ours && (url.hostname !== HOST || (url.protocol === 'http:' && !terminal))) {
      url.hostname = HOST;
      url.protocol = 'https:';
      return Response.redirect(url.href, 301);
    }

    if (terminal) url.pathname = '/curl.txt';
    const asset = await env.ASSETS.fetch(new Request(url, request));
    const response = new Response(asset.body, asset);
    for (const [k, v] of Object.entries(HEADERS)) response.headers.set(k, v);
    // The badges carry their own styles, which the page policy would block.
    if (url.pathname.endsWith('.svg')) response.headers.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
    if (url.pathname === '/' || terminal) response.headers.set('Vary', 'User-Agent');
    if (terminal) {
      response.headers.set('Content-Type', 'text/plain; charset=utf-8');
      response.headers.set('Cache-Control', 'no-store');
    }
    return response;
  },
};
