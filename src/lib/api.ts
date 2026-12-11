let currentCsrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  currentCsrfToken = token;
}

export function resolveAppUrl(url: string): string {
  if (!url) return url;
  if (
    url.startsWith('/api/') ||
    url === '/api' ||
    url.startsWith('/uploads/') ||
    url.startsWith('/src/assets/')
  ) {
    return `.${url}`;
  }
  return url;
}

function buildPhpFallbackUrl(url: string): string | null {
  const normalized = url.startsWith('./') ? url.slice(1) : url;
  if (!normalized.startsWith('/api')) return null;
  const qIdx = normalized.indexOf('?');
  const pathAfterApi = qIdx >= 0 ? normalized.slice(4, qIdx) : normalized.slice(4);
  const queryPart = qIdx >= 0 ? normalized.slice(qIdx + 1) : '';
  const routePath = pathAfterApi.startsWith('/') ? pathAfterApi : `/${pathAfterApi}`;
  const params = new URLSearchParams(queryPart);
  params.set('_route', routePath);
  return `./api.php?${params.toString()}`;
}

function isHtmlOrPhpPayload(text: string, contentType: string | null): boolean {
  const trimmed = text.trimStart().toLowerCase();
  if (trimmed.startsWith('<?php')) return true;
  if (trimmed.startsWith('<!doctype') || trimmed.startsWith('<html')) return true;
  if (contentType && contentType.toLowerCase().includes('text/html')) return true;
  return false;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const method = (options.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD' && currentCsrfToken) {
    headers.set('x-csrf-token', currentCsrfToken);
  }

  const primaryUrl = resolveAppUrl(url);
  let res = await fetch(primaryUrl, {
    ...options,
    headers,
    credentials: 'same-origin',
  });
  let rawText = await res.text();

  // If Apache mod_rewrite/.htaccess isn't active and returned HTML for /api/*, retry directly via api/index.php
  if (isHtmlOrPhpPayload(rawText, res.headers.get('content-type'))) {
    const fallbackUrl = buildPhpFallbackUrl(url);
    if (fallbackUrl) {
      res = await fetch(fallbackUrl, {
        ...options,
        headers,
        credentials: 'same-origin',
      });
      rawText = await res.text();
    }
  }

  if (isHtmlOrPhpPayload(rawText, res.headers.get('content-type'))) {
    if (rawText.trimStart().toLowerCase().startsWith('<?php')) {
      throw new Error(
        'PHP is not executing. Open the app through XAMPP Apache (http://localhost/amiels-library/) instead of opening index.html directly.',
      );
    }
    throw new Error(
      'Received an HTML page instead of JSON from the API. Make sure you ran "npm run build", copied the contents of dist/ into XAMPP htdocs, and started Apache + MySQL.',
    );
  }

  let parsed: unknown = null;
  if (rawText.trim() !== '') {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      if (!res.ok) {
        throw new Error(`Request failed (${res.status})`);
      }
      throw new Error('Server returned an invalid JSON response.');
    }
  }

  if (!res.ok) {
    const errObj = parsed as { error?: string } | null;
    throw new Error(errObj?.error || `Request failed (${res.status})`);
  }

  return (parsed ?? {}) as T;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-PH', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-PH', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCurrency(amount: number | null | undefined): string {
  const num = Number(amount || 0);
  return `₱${num.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
