import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildHomeSeoHtmlPage, resolveRequestBaseUrl } from '../shared/seoRenderer.ts';

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  send: (body: string) => void;
}

export default function handler(req: IncomingMessage, res: VercelResponse) {
  const baseUrl = resolveRequestBaseUrl(req.headers);
  const { status, html } = buildHomeSeoHtmlPage(baseUrl);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=86400');
  res.status(status).send(html);
}
