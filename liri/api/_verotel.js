// Verotel FlexPay signing, matching verotel/flexpay-php-client (protocol version 4):
// SHA-256 of "key:name=value:name=value", parameters sorted by name.
import { createHash, timingSafeEqual } from 'node:crypto';

export function sign(params, secret) {
  const parts = Object.keys(params).sort().map((k) => `${k}=${params[k]}`);
  return createHash('sha256').update([secret, ...parts].join(':')).digest('hex');
}

export function verify({ signature, ...params }, secret) {
  const a = Buffer.from(String(signature || '').toLowerCase()), b = Buffer.from(sign(params, secret));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function purchaseUrl({ shopID, secret, amount, description, item }) {
  const params = { version: '4', type: 'purchase', shopID, priceAmount: amount, priceCurrency: 'EUR', description, custom1: item };
  return 'https://secure.verotel.com/startorder?' + new URLSearchParams({ ...params, signature: sign(params, secret) });
}
