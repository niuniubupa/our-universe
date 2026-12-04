const utf8 = new TextEncoder();
export function base64(bytes) { return btoa(String.fromCharCode(...bytes)); }
export async function sign(secret, value) {
  const key = await crypto.subtle.importKey('raw', utf8.encode(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  return base64(new Uint8Array(await crypto.subtle.sign('HMAC', key, utf8.encode(value))));
}
export function objectKey(owner, id, variant) {
  const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
  if (!uuid.test(owner) || !uuid.test(id) || !['original', 'preview'].includes(variant)) throw new Error('Invalid object');
  return `couple/${owner}/${id}/${variant}`;
}
export async function signedRead(config, key, method = 'GET', now = Date.now(), lifetimeSeconds = 300, process = '') {
  const expires = Math.floor(now / 1000) + lifetimeSeconds;
  const resource=`/${config.bucket}/${key}${process?'?x-oss-process='+process:''}`;
  const signature = await sign(config.secret, `${method}\n\n\n${expires}\n${resource}`);
  const query = new URLSearchParams({ OSSAccessKeyId: config.accessKey, Expires: String(expires), Signature: signature });
  if(process)query.set('x-oss-process',process);
  return `${config.host}/${key}?${query}`;
}
export async function uploadPolicy(config, key, type, maxBytes, now = Date.now(), lifetime = 120000) {
  const policy = base64(utf8.encode(JSON.stringify({
    expiration: new Date(now + lifetime).toISOString(),
    conditions: [{ bucket: config.bucket }, ['eq', '$key', key], ['eq', '$Content-Type', type], ['content-length-range', 1, maxBytes], ['eq', '$x-oss-storage-class', 'Standard'], ['eq', '$success_action_status', '200']],
  })));
  return { url: config.host, fields: { key, policy, OSSAccessKeyId: config.accessKey, Signature: await sign(config.secret, policy), 'Content-Type': type, 'x-oss-storage-class': 'Standard', success_action_status: '200' } };
}
