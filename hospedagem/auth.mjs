const utf8 = new TextEncoder();
const marker = '@session';
const cookieName = '__Host-cartas';
const digest = value => crypto.subtle.digest('SHA-256', utf8.encode(value));
export async function profileId(secret) {
  return btoa(String.fromCharCode(...new Uint8Array(await digest(secret))));
}
export class Access {
  constructor(key) {
    this.password = digest(key);
    this.key = crypto.subtle.importKey('raw', utf8.encode(key), { name:'HMAC', hash:'SHA-256' }, false, ['sign','verify']);
    this.attempts = new Map();
  }
  async valid(value, cookie) {
    if (!value || typeof value !== 'string' || value.length > 512) return false;
    if (value !== marker) return crypto.subtle.timingSafeEqual(await digest(value), await this.password);
    const token = cookie?.split(/;\s*/).find(c => c.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
    if (!token || !/^\d{13}\.[A-Za-z0-9+/]{43}=$/.test(token)) return false;
    const [until, signature] = token.split('.');
    if (Number(until) <= Date.now()) return false;
    return crypto.subtle.verify('HMAC',await this.key,Uint8Array.from(atob(signature), c => c.charCodeAt(0)),utf8.encode('host:' + until));
  }
  async issue() {
    const until = Date.now() + 2592000000;
    const signature = await crypto.subtle.sign('HMAC', await this.key, utf8.encode('host:' + until));
    return cookieName + '=' + until + '.' + btoa(String.fromCharCode(...new Uint8Array(signature))) + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000';
  }
  // A chave correta sempre passa. Após oito falhas por minuto, encerra o socket
  // ou atrasa o 403, com limite de respostas simultâneas por endereço.
  failure(ip) {
    const now = Date.now();
    let counter = this.attempts.get(ip);
    if (!counter || now >= counter.end) {
      if (this.attempts.size >= 2048) this.attempts.delete(this.attempts.keys().next().value);
      this.attempts.set(ip, counter = { end: now + 60000, n: 0 });
    }
    return ++counter.n > 8;
  }
}
