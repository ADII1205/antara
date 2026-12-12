import { describe, expect, it } from 'vitest';
import { crossSiteRequest } from '@/lib/http';

function req(headers: Record<string, string>): Request {
  return new Request('http://localhost:3000/api/auth/demo', { method: 'POST', headers });
}

describe('cross-site request guard', () => {
  it('allows a same-origin browser request even when req.url host differs', () => {
    // The reported bug: the page was served from 127.0.0.1 while Next exposed
    // localhost in req.url. Host is the anchor, so this must pass.
    expect(crossSiteRequest(req({ origin: 'http://127.0.0.1:3000', host: '127.0.0.1:3000' }))).toBe(
      false
    );
    expect(crossSiteRequest(req({ origin: 'https://antara.health', host: 'antara.health' }))).toBe(
      false
    );
  });

  it('rejects a cross-site origin', () => {
    expect(crossSiteRequest(req({ origin: 'https://evil.example', host: 'antara.health' }))).toBe(
      true
    );
    expect(
      crossSiteRequest(req({ origin: 'http://127.0.0.1:9999', host: '127.0.0.1:3000' }))
    ).toBe(true);
  });

  it('allows clients that omit Origin', () => {
    expect(crossSiteRequest(req({ host: 'antara.health' }))).toBe(false);
  });

  it('rejects a malformed Origin', () => {
    expect(crossSiteRequest(req({ origin: 'not a url', host: 'antara.health' }))).toBe(true);
  });

  it('prefers the forwarded host behind a proxy', () => {
    expect(
      crossSiteRequest(
        req({ origin: 'https://antara.health', host: 'internal:3000', 'x-forwarded-host': 'antara.health' })
      )
    ).toBe(false);
  });
});
