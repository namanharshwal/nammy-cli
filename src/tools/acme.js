import { fetchT } from '../http.js';
/**
 * ACME / Let's Encrypt certificate management.
 */

export async function acme({ action = 'register', directory = 'https://acme-v02.api.letsencrypt.org/directory', email, domain, challengeType = 'http-01', ...opts }, workdir) {
  try {
    if (!email && action !== 'directory') return { error: 'Email required' };

    switch (action) {
      case 'directory': {
        const res = await fetchT(directory);
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'register': {
        const body = {
          contact: [`mailto:${email}`],
          termsOfServiceAgreed: opts.termsOfServiceAgreed !== false
        };
        const res = await fetchT(`${directory}/acme/new-account`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/jose+json' },
          body: JSON.stringify(body)
        });
        return { content: `Account registered: ${res.status}`, status: res.status, headers: res.headers.raw ? res.headers.raw() : {} };
      }

      case 'new-order': {
        if (!domain) return { error: 'Domain required' };
        const body = { identifiers: [{ type: 'dns', value: domain }] };
        const res = await fetchT(`${directory}/acme/new-order`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/jose+json' },
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return { content: `Order created: ${data.order || data.status}`, data };
      }

      case 'challenges': {
        if (!opts.orderUrl) return { error: 'Order URL required' };
        const res = await fetchT(opts.orderUrl);
        const data = await res.json();
        return { content: JSON.stringify(data.challenges, null, 2), data: data.challenges };
      }

      case 'challenge-response': {
        if (!opts.challengeUrl || !opts.token || !opts.keyAuthorization) return { error: 'Challenge URL, token, and key authorization required' };
        const res = await fetchT(opts.challengeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/jose+json' },
          body: JSON.stringify({ resource: 'challenge', keyAuthorization: opts.keyAuthorization })
        });
        return { content: `Challenge response sent: ${res.status}`, status: res.status };
      }

      case 'finalize-order': {
        if (!opts.orderUrl || !opts.csr) return { error: 'Order URL and CSR required' };
        const body = { csr: opts.csr };
        const res = await fetchT(opts.orderUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/jose+json' },
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return { content: `Order finalized: ${data.certificate || data.status}`, data };
      }

      case 'download-certificate': {
        if (!opts.certificateUrl) return { error: 'Certificate URL required' };
        const res = await fetchT(opts.certificateUrl);
        const data = await res.text();
        return { content: data, certificate: data };
      }

      case 'revoke-certificate': {
        if (!opts.certificate) return { error: 'Certificate required' };
        const body = { certificate: opts.certificate };
        const res = await fetchT(`${directory}/acme/revoke-cert`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/jose+json' },
          body: JSON.stringify(body)
        });
        return { content: `Certificate revoked: ${res.status}`, status: res.status };
      }

      default:
        return { error: `Unknown ACME action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}