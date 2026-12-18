'use strict';
/*
 * Miasto Nocy VTT – serwer.
 * Jeden proces Node.js: pliki strony, konta (login + hasło), sesje w ciasteczku
 * i WebSocket z danymi gier. Dane trzymane w jednym pliku JSON (data/db.json).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const nodemailer = require('nodemailer');
const ZAB = require('./public/zabezpieczenia.js');

const PORT = +(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const REGISTER_CODE = process.env.REGISTER_CODE || '';
const COOKIE_SECURE = process.env.COOKIE_SECURE === '1';
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const PUBLIC = path.join(__dirname, 'public');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const SESSION_DAYS = 30;
const LOG_CAP = 300;
const CHRON_CAP = 2000;
const MAX_CHARS = 40;
const MAX_DOC = 64 * 1024;
const MAX_TEXT = 150000; // notatki i księga: można wkleić długi plik tekstowy
const SZ = { D: 6, C: 8, B: 10, A: 12 };

/* ---------------- magazyn ---------------- */
fs.mkdirSync(DATA_DIR, { recursive: true });
const db = { users: {}, sessions: {}, pending: {}, tokens: {}, chars: {}, games: {} };
if (fs.existsSync(DB_FILE)) {
  try { Object.assign(db, JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))); }
  catch (e) { console.error('Nie mogę odczytać bazy', DB_FILE, e.message); process.exit(1); }
}
for (const k of ['sessions', 'pending', 'tokens']) for (const [t, s] of Object.entries(db[k])) if (s.exp < Date.now()) delete db[k][t];

let timer = null, dirty = 0;
// quiet: zapis bez wpisu w dzienniku zmian (np. „ostatnio widziany”)
function save(quiet) { if (!quiet) dirty++; if (!timer) timer = setTimeout(flush, 300); }
function flush() {
  clearTimeout(timer); timer = null;
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, DB_FILE);
}
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { try { flush(); } finally { process.exit(0); } });

const rid = () => crypto.randomBytes(9).toString('base64url');
const str = (v, max) => String(v ?? '').trim().slice(0, max);

/* ---------------- ustawienia serwera (zmienia je administrator) ---------------- */
const SET_DEF = { reg: REGISTER_CODE ? 'code' : 'open', regCode: REGISTER_CODE, upMb: +(process.env.UPLOAD_MAX_MB || 10), gameMb: +(process.env.UPLOAD_GAME_MB || 300),
  demo: true, demoMax: 30, maxGames: 20, maxChars: MAX_CHARS, announce: '' };
const SET = () => ({ ...SET_DEF, ...(db.settings || {}) });
const upMax = () => SET().upMb * 1048576, upGameMax = () => SET().gameMb * 1048576;

/* ---------------- konta i sesje ---------------- */
function hashPass(pass, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(pass, salt, 64).toString('hex') };
}
function checkPass(u, pass) {
  const a = crypto.scryptSync(pass, u.salt, 64), b = Buffer.from(u.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const findUser = login => Object.entries(db.users).find(([, u]) => !u.demo && u.login.toLowerCase() === String(login).trim().toLowerCase());
const findEmail = email => Object.entries(db.users).find(([, u]) => !u.demo && u.email && u.email.toLowerCase() === String(email).trim().toLowerCase());
const findAccount = x => String(x).includes('@') ? findEmail(x) : findUser(x);
// sprawdzenie hasła trwa tyle samo, gdy loginu nie ma – nie zdradza, które loginy istnieją
const DUMMY = hashPass('x');

function parseCookies(req) {
  const o = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) { try { o[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch (e) { /* pomiń */ } }
  }
  return o;
}
function newSession(uid) {
  const t = crypto.randomBytes(32).toString('base64url');
  db.sessions[t] = { uid, exp: Date.now() + SESSION_DAYS * 864e5 };
  if (db.users[uid] && !db.users[uid].demo) db.users[uid].seen = Date.now();
  save();
  return t;
}
function cookie(token, maxAge) {
  return `sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${COOKIE_SECURE ? '; Secure' : ''}`;
}
function sessionUser(req) {
  const t = parseCookies(req).sid, s = t && db.sessions[t];
  if (!s || s.demo) return null; // sesje pokazu działają tylko przez ?demo= w połączeniu WebSocket
  if (s.exp < Date.now()) { delete db.sessions[t]; save(); return null; }
  const u = db.users[s.uid];
  if (!u || u.ev === false) return null;
  if (Date.now() - (u.seen || 0) > 600000) { u.seen = Date.now(); save(true); }
  return { id: s.uid, login: u.login, token: t };
}

const RATE_LIMIT = +(process.env.RATE_LIMIT || 20); // prób logowania itp. z jednego IP na 10 minut
const hits = new Map();
function limited(ip) {
  const now = Date.now(), h = (hits.get(ip) || []).filter(t => now - t < 600000);
  h.push(now); hits.set(ip, h);
  return h.length > RATE_LIMIT;
}
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (h.every(t => now - t > 600000)) hits.delete(k); }, 600000).unref();
const ipOf = req => (TRUST_PROXY && req.headers['x-forwarded-for'])
  ? String(req.headers['x-forwarded-for']).split(',')[0].trim() : req.socket.remoteAddress;

/* ---------------- HTTP ---------------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };

function secHeaders(req) {
  const host = /^[\w.:\-[\]]+$/.test(req.headers.host || '') ? req.headers.host : '';
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
      `font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'${host ? ` wss://${host} ws://${host}` : ''}; ` +
      "frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
  };
}
function json(req, res, code, obj, extra = {}) {
  res.writeHead(code, { ...secHeaders(req), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra });
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise((ok, bad) => {
    let d = '';
    req.on('data', c => { d += c; if (d.length > 10000) { bad(new Error('za duże')); req.destroy(); } });
    req.on('end', () => { try { ok(JSON.parse(d || '{}')); } catch (e) { bad(e); } });
    req.on('error', bad);
  });
}

/* ---------------- logowanie przez Google (OpenID Connect, kod + PKCE) ---------------- */
const GOOGLE = {
  id: process.env.GOOGLE_CLIENT_ID || '',
  secret: process.env.GOOGLE_CLIENT_SECRET || '',
  authUrl: process.env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenUrl: process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token',
  issuers: (process.env.GOOGLE_ISSUER || 'https://accounts.google.com,accounts.google.com').split(',')
};
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/+$/, '');
const googleOn = () => !!(GOOGLE.id && GOOGLE.secret && PUBLIC_URL);
const LOGIN_RE = /^[\p{L}\d_.\- ]{3,24}$/u;
const LOGIN_MSG = 'Nazwa gracza: 3–24 znaki – litery, cyfry, spacje, _ . -';
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@.]{2,}$/;

function setCookie(name, val, maxAge) {
  return `${name}=${encodeURIComponent(val)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${COOKIE_SECURE ? '; Secure' : ''}`;
}
function userInfo(id) {
  const u = db.users[id];
  return { id, login: u.login, email: u.email || '', newEmail: u.newEmail || '',
    googleEmail: u.google ? (u.googleEmail || u.email || '') : '', google: !!u.google, hasPass: !!u.hash, role: roleOf(id) };
}
function pendingOf(req) {
  const t = parseCookies(req).pend, p = t && db.pending[t];
  if (!p || p.exp < Date.now()) return null;
  return { ...p, token: t };
}
function suggestLogin(email, name) {
  const base = (String(email).split('@')[0] || String(name)).normalize('NFKD').replace(/[^\w.-]/g, '').slice(0, 20) || 'gracz';
  let l = base.length >= 3 ? base : base + 'gracz';
  for (let i = 2; findUser(l); i++) l = base.slice(0, 20) + i;
  return l;
}
function redirect(res, to, cookies = []) {
  res.writeHead(302, { Location: to, 'Set-Cookie': cookies, 'Cache-Control': 'no-store' });
  res.end();
}

/* ---------------- poczta: potwierdzanie adresu i reset hasła ---------------- */
const MAIL = {
  host: process.env.SMTP_HOST || '', port: +(process.env.SMTP_PORT || 587),
  user: process.env.SMTP_USER || '', pass: process.env.SMTP_PASS || '',
  from: process.env.MAIL_FROM || '', outbox: process.env.MAIL_OUTBOX || '' // MAIL_OUTBOX: tylko do testów – listy trafiają do pliku
};
if ((MAIL.host || MAIL.outbox) && (!PUBLIC_URL || !MAIL.from)) {
  console.error('Poczta wymaga PUBLIC_URL (adres strony do linków) i MAIL_FROM (nadawca).'); process.exit(1);
}
const mailOn = () => !!((MAIL.host || MAIL.outbox) && PUBLIC_URL && MAIL.from);
const mailer = MAIL.outbox ? nodemailer.createTransport({ jsonTransport: true })
  : MAIL.host ? nodemailer.createTransport({ host: MAIL.host, port: MAIL.port, secure: MAIL.port === 465, requireTLS: MAIL.port !== 465 && MAIL.port !== 25,
    auth: MAIL.user ? { user: MAIL.user, pass: MAIL.pass } : undefined, disableFileAccess: true, disableUrlAccess: true }) : null;
if (MAIL.host) mailer.verify().then(() => console.log('SMTP: połączenie działa'), e => console.error('SMTP: nie mogę się połączyć –', e.message));

const MAIL_TXT = {
  verify: ['Potwierdź adres e-mail', 'Ktoś (pewnie ty) założył konto „{login}” w Miasto Nocy.\nKliknij, żeby potwierdzić adres i się zalogować:\n\n{link}\n\nLink działa 48 godzin. Jeśli to nie ty – zignoruj tę wiadomość.', 'potwierdz', 48 * 60],
  email: ['Potwierdź nowy adres e-mail', 'Konto „{login}” w Miasto Nocy ma dostać ten adres e-mail.\nKliknij, żeby potwierdzić zmianę:\n\n{link}\n\nLink działa 48 godzin. Jeśli to nie ty – zignoruj tę wiadomość.', 'potwierdz', 48 * 60],
  reset: ['Ustaw nowe hasło', 'Ktoś poprosił o nowe hasło do konta „{login}” w Miasto Nocy.\nKliknij, żeby ustawić nowe hasło:\n\n{link}\n\nLink działa 30 minut i tylko raz. Jeśli to nie ty – zignoruj tę wiadomość, hasło się nie zmieni.', 'reset', 30]
};
const sha = t => crypto.createHash('sha256').update(String(t)).digest('base64url');
const mailedAt = new Map();
// Wysyła link (bez czekania na wynik). Jeden list danego rodzaju na konto na minutę.
function mailLink(uid, kind, to) {
  const key = uid + kind;
  if (Date.now() - (mailedAt.get(key) || 0) < 60000) return;
  mailedAt.set(key, Date.now());
  const [subject, body, route, mins] = MAIL_TXT[kind];
  for (const [h, x] of Object.entries(db.tokens)) if (x.uid === uid && x.kind === kind) delete db.tokens[h];
  const t = crypto.randomBytes(32).toString('base64url');
  db.tokens[sha(t)] = { uid, kind, email: to, exp: Date.now() + mins * 60000 };
  save();
  // token w części # adresu – nie trafia do logów serwera ani nagłówka Referer
  const text = body.replace('{login}', db.users[uid].login).replace('{link}', `${PUBLIC_URL}/#${route}=${t}`);
  mailer.sendMail({ from: MAIL.from, to, subject: 'Miasto Nocy – ' + subject, text })
    .then(r => { if (MAIL.outbox) fs.appendFileSync(MAIL.outbox, r.message + '\n'); })
    .catch(e => console.error('Poczta do', to, 'nie wyszła:', e.message));
}
function takeToken(t, kinds) {
  const h = sha(t), x = db.tokens[h];
  if (!x || !kinds.includes(x.kind)) return null;
  delete db.tokens[h]; save();
  return x.exp > Date.now() && db.users[x.uid] ? x : null;
}
// niepotwierdzone konta bez postaci i gier znikają po tygodniu – nie blokują adresu na zawsze
function purgeUnverified() {
  const busy = new Set([...Object.values(db.chars).map(c => c.owner), ...Object.values(db.games).flatMap(g => [g.gm, ...g.members])]);
  for (const [id, u] of Object.entries(db.users)) if (u.ev === false && !busy.has(id) && Date.now() - (u.created || 0) > 7 * 864e5) { delete db.users[id]; save(); }
}
purgeUnverified();
setInterval(purgeUnverified, 3600000).unref();

async function googleRoute(req, res, p, q) {
  if (!googleOn()) return redirect(res, '/#blad-google-wylaczone');
  if (p === '/auth/google') {
    const state = crypto.randomBytes(18).toString('base64url');
    const verifier = crypto.randomBytes(32).toString('base64url');
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    const mode = q.get('mode') === 'link' ? 'link' : 'login';
    const url = new URL(GOOGLE.authUrl);
    url.search = new URLSearchParams({ client_id: GOOGLE.id, redirect_uri: PUBLIC_URL + '/auth/google/callback', response_type: 'code',
      scope: 'openid email profile', state, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account' }).toString();
    return redirect(res, url.toString(), [setCookie('oas', `${state}.${verifier}.${mode}`, 600)]);
  }
  // /auth/google/callback
  const clear = setCookie('oas', '', 0);
  const [state, verifier, mode] = String(parseCookies(req).oas || '').split('.');
  if (q.get('error')) return redirect(res, '/#blad-google-anulowano', [clear]);
  if (!state || q.get('state') !== state || !q.get('code')) return redirect(res, '/#blad-google-stan', [clear]);
  if (limited(ipOf(req))) return redirect(res, '/#blad-za-duzo', [clear]);
  let claims;
  try {
    const r = await fetch(GOOGLE.tokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: q.get('code'), client_id: GOOGLE.id, client_secret: GOOGLE.secret,
        redirect_uri: PUBLIC_URL + '/auth/google/callback', grant_type: 'authorization_code', code_verifier: verifier }) });
    const tok = await r.json();
    if (!r.ok || !tok.id_token) throw new Error('token: ' + r.status);
    // id_token przyszedł bezpośrednio z serwera Google po TLS, więc wystarczy sprawdzić jego pola.
    claims = JSON.parse(Buffer.from(String(tok.id_token).split('.')[1], 'base64url').toString('utf8'));
    if (claims.aud !== GOOGLE.id || !GOOGLE.issuers.includes(claims.iss) || claims.exp * 1000 < Date.now() || !claims.sub) throw new Error('claims');
  } catch (e) { console.error('Google:', e.message); return redirect(res, '/#blad-google-blad', [clear]); }
  if (!claims.email_verified) return redirect(res, '/#blad-google-email', [clear]);

  const sub = String(claims.sub), email = str(claims.email, 200), name = str(claims.name, 80);
  const owner = Object.entries(db.users).find(([, u]) => u.google === sub);
  const me = sessionUser(req);
  if (mode === 'link') {
    if (!me) return redirect(res, '/#blad-google-stan', [clear]);
    if (owner && owner[0] !== me.id) return redirect(res, '/#blad-google-zajete', [clear]);
    const rec = db.users[me.id];
    Object.assign(rec, { google: sub, googleEmail: email });
    if (rec.ev === false && rec.email && rec.email.toLowerCase() === email.toLowerCase()) delete rec.ev;
    if (!rec.email && !findEmail(email)) rec.email = email;
    save();
    return redirect(res, '/#konto-polaczone', [clear]);
  }
  if (owner) {
    const rec = db.users[owner[0]];
    rec.googleEmail = email;
    if (rec.ev === false && rec.email && rec.email.toLowerCase() === email.toLowerCase()) delete rec.ev;
    save();
    if (rec.ev === false) return redirect(res, '/#blad-niepotwierdzone', [clear]);
    return redirect(res, '/', [clear, cookie(newSession(owner[0]), SESSION_DAYS * 86400), setCookie('pend', '', 0)]);
  }
  if (findEmail(email)) return redirect(res, '/#blad-google-email-zajety', [clear]);
  const t = crypto.randomBytes(24).toString('base64url');
  db.pending[t] = { sub, email, name, exp: Date.now() + 15 * 60000 };
  save();
  return redirect(res, '/#nowe-konto', [clear, setCookie('pend', t, 900)]);
}

async function api(req, res, p) {
  if (req.method === 'GET' && p === '/api/me') {
    const u = sessionUser(req);
    const st = SET();
    if (u) return json(req, res, 200, { user: userInfo(u.id), googleOn: googleOn(), mailOn: mailOn(), announce: st.announce });
    const pend = pendingOf(req);
    return json(req, res, 200, { user: null, needCode: st.reg === 'code', regClosed: st.reg === 'closed', announce: st.announce, googleOn: googleOn(), mailOn: mailOn(),
      pending: pend ? { email: pend.email, name: pend.name, suggest: suggestLogin(pend.email, pend.name) } : null });
  }
  if (req.method !== 'POST') return json(req, res, 405, { error: 'Zła metoda' });
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) return json(req, res, 415, { error: 'Oczekuję JSON' });
  let b;
  try { b = await readBody(req); } catch (e) { return json(req, res, 400, { error: 'Złe dane' }); }

  if (p === '/api/logout') {
    const u = sessionUser(req);
    if (u) { req.who = u.id; delete db.sessions[u.token]; save(); }
    return json(req, res, 200, { ok: true }, { 'Set-Cookie': [cookie('', 0), setCookie('pend', '', 0)] });
  }
  if (p === '/api/google/cancel') {
    const pend = pendingOf(req);
    if (pend) { delete db.pending[pend.token]; save(); }
    return json(req, res, 200, { ok: true }, { 'Set-Cookie': setCookie('pend', '', 0) });
  }
  if (p === '/api/demo') {
    if (limited('demo:' + ipOf(req))) return json(req, res, 429, { error: 'Za dużo pokazów z tego adresu. Odczekaj kilka minut.' });
    demoClean();
    if (!SET().demo) return json(req, res, 503, { error: 'Pokaz jest teraz wyłączony na tym serwerze.' });
    if (Object.values(db.games).filter(g => g.demo).length >= SET().demoMax) return json(req, res, 503, { error: 'Trwa teraz za dużo pokazów naraz. Spróbuj za kilka minut.' });
    return json(req, res, 200, demoCreate());
  }
  if (limited(ipOf(req))) return json(req, res, 429, { error: 'Za dużo prób. Odczekaj kilka minut.' });
  const login = str(b.login, 40), pass = String(b.pass || '');
  const passErr = pw => pw.length < 8 || pw.length > 200 ? 'Hasło musi mieć co najmniej 8 znaków.' : '';
  const loginErr = l => !LOGIN_RE.test(l) ? LOGIN_MSG : findUser(l) ? 'Ta nazwa gracza jest zajęta.' : '';
  const email = str(b.email, 254);
  const emailErr = e => !EMAIL_RE.test(e) ? 'Podaj poprawny adres e-mail.'
    : findEmail(e) ? 'Konto z tym adresem e-mail już istnieje – zaloguj się' + (mailOn() ? ' albo użyj „Nie pamiętasz hasła?”.' : '.') : '';
  const SENT = 'Jeśli konto z tym adresem istnieje, wysłaliśmy na niego link. Sprawdź skrzynkę (także spam).';
  const codeErr = () => { const st = SET(); return st.reg === 'closed' ? 'Zakładanie nowych kont jest teraz wyłączone.' : st.reg === 'code' && String(b.code || '') !== st.regCode ? 'Zły kod zaproszenia.' : ''; };
  const signIn = (id, extra = []) => (req.who = id, json(req, res, 200, { user: userInfo(id) }, { 'Set-Cookie': [cookie(newSession(id), SESSION_DAYS * 86400), ...extra] }));

  if (p === '/api/register') {
    const e = codeErr() || emailErr(email) || loginErr(login) || passErr(pass) || (b.pass2 !== undefined && b.pass2 !== pass ? 'Hasła się różnią.' : '');
    if (e) return json(req, res, 400, { error: e });
    const id = rid();
    db.users[id] = { login, email, ...hashPass(pass), created: Date.now() };
    req.who = id;
    if (!mailOn()) return signIn(id);
    db.users[id].ev = false; save();
    mailLink(id, 'verify', email);
    return json(req, res, 200, { verify: true, email });
  }
  if (p === '/api/login') {
    const f = findAccount(email || login);
    if (f && !f[1].hash) return json(req, res, 401, { error: 'To konto loguje się przez Google – użyj przycisku Google.' });
    if (!f) { checkPass(DUMMY, pass); return json(req, res, 401, { error: 'Zły e-mail lub hasło.' }); }
    if (!checkPass(f[1], pass)) return json(req, res, 401, { error: 'Zły e-mail lub hasło.' });
    if (f[1].ev === false) return json(req, res, 403, { unverified: true, error: `Najpierw potwierdź adres – kliknij link, który wysłaliśmy na ${f[1].email}.` });
    return signIn(f[0]);
  }
  if (p === '/api/verify/resend' || p === '/api/forgot') {
    if (!mailOn()) return json(req, res, 400, { error: 'Wysyłanie e-maili nie jest włączone na tym serwerze. Poproś MG o reset hasła.' });
    if (!EMAIL_RE.test(email)) return json(req, res, 400, { error: 'Podaj poprawny adres e-mail.' });
    const f = findEmail(email);
    if (f && p === '/api/forgot') mailLink(f[0], 'reset', f[1].email);
    if (f && p === '/api/verify/resend' && f[1].ev === false) mailLink(f[0], 'verify', f[1].email);
    return json(req, res, 200, { ok: true, msg: SENT });
  }
  if (p === '/api/verify') {
    const x = takeToken(b.t, ['verify', 'email']);
    if (!x) return json(req, res, 400, { error: 'Link jest nieważny albo wygasł. Wyślij nowy.' });
    const rec = db.users[x.uid];
    if (x.kind === 'email') {
      if (rec.newEmail !== x.email) return json(req, res, 400, { error: 'Ten link dotyczy starszej zmiany adresu.' });
      const other = findEmail(x.email);
      if (other && other[0] !== x.uid) return json(req, res, 409, { error: 'Ten adres ma już inne konto.' });
      rec.email = x.email; delete rec.newEmail;
    } else if ((rec.email || '').toLowerCase() !== x.email.toLowerCase()) return json(req, res, 400, { error: 'Ten link dotyczy innego adresu.' });
    delete rec.ev; save();
    for (const g of Object.values(db.games)) if (isMember(g, x.uid)) resnapGame(g);
    return signIn(x.uid);
  }
  if (p === '/api/reset') {
    const e = passErr(pass) || (b.pass2 !== undefined && b.pass2 !== pass ? 'Hasła się różnią.' : '');
    if (e) return json(req, res, 400, { error: e });
    const x = takeToken(b.t, ['reset']);
    if (!x) return json(req, res, 400, { error: 'Link jest nieważny albo wygasł. Poproś o nowy.' });
    const rec = db.users[x.uid];
    if ((rec.email || '').toLowerCase() !== x.email.toLowerCase()) return json(req, res, 400, { error: 'Ten link dotyczy innego adresu.' });
    Object.assign(rec, hashPass(pass)); delete rec.ev; // kliknięcie linku potwierdza też adres
    for (const [t, s] of Object.entries(db.sessions)) if (s.uid === x.uid) delete db.sessions[t];
    for (const ws of clients) if (ws.uid === x.uid) ws.close(4001, 'haslo');
    save();
    return signIn(x.uid);
  }
  if (p === '/api/google/finish') {
    const pend = pendingOf(req);
    if (!pend) return json(req, res, 400, { error: 'Logowanie przez Google wygasło. Spróbuj jeszcze raz.' });
    if (Object.values(db.users).some(u => u.google === pend.sub)) return json(req, res, 409, { error: 'To konto Google ma już konto w grze.' });
    const e = codeErr() || loginErr(login) || (findEmail(pend.email) ? 'Konto z tym adresem e-mail już istnieje.' : '');
    if (e) return json(req, res, 400, { error: e });
    const id = rid();
    db.users[id] = { login, email: pend.email, google: pend.sub, googleEmail: pend.email, created: Date.now() };
    delete db.pending[pend.token];
    return signIn(id, [setCookie('pend', '', 0)]);
  }

  const u = sessionUser(req);
  if (!u) return json(req, res, 401, { error: 'Niezalogowany' });
  const rec = db.users[u.id];
  if (p.startsWith('/api/admin/')) return adminApi(req, res, p, u, b);
  if (p === '/api/password') {
    if (rec.hash && !checkPass(rec, String(b.old || ''))) return json(req, res, 403, { error: 'Złe obecne hasło.' });
    const e = passErr(pass);
    if (e) return json(req, res, 400, { error: e });
    Object.assign(rec, hashPass(pass));
    for (const [t, s] of Object.entries(db.sessions)) if (s.uid === u.id && t !== u.token) delete db.sessions[t];
    save();
    return json(req, res, 200, { ok: true, user: userInfo(u.id) });
  }
  if (p === '/api/profile') {
    if (login && login.toLowerCase() !== rec.login.toLowerCase()) {
      const e = loginErr(login);
      if (e) return json(req, res, 400, { error: e });
    }
    if (email && email.toLowerCase() !== (rec.email || '').toLowerCase()) {
      if (rec.hash && !checkPass(rec, String(b.old || ''))) return json(req, res, 403, { error: 'Do zmiany e-maila podaj obecne hasło.' });
      const e = emailErr(email);
      if (e) return json(req, res, 400, { error: e });
      if (mailOn()) { rec.newEmail = email; mailedAt.delete(u.id + 'email'); mailLink(u.id, 'email', email); }
      else rec.email = email;
    }
    if (login) rec.login = login;
    save();
    for (const g of Object.values(db.games)) if (isMember(g, u.id)) resnapGame(g);
    return json(req, res, 200, { ok: true, user: userInfo(u.id) });
  }
  if (p === '/api/google/unlink') {
    if (!rec.hash || !rec.email) return json(req, res, 400, { error: 'Najpierw ustaw e-mail i hasło – inaczej nie będzie jak się zalogować.' });
    delete rec.google; delete rec.googleEmail; save();
    return json(req, res, 200, { ok: true, user: userInfo(u.id) });
  }
  return json(req, res, 404, { error: 'Nie ma takiego adresu' });
}

function serveStatic(req, res, p) {
  if (p === '/' || p === '/demo') p = '/index.html'; // /demo: link do pokazu strzelaniny bez logowania
  const file = path.join(PUBLIC, path.normalize(p).replace(/^[/\\]+/, ''));
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(404); return res.end(); }
  fs.readFile(file, (e, buf) => {
    if (e) { res.writeHead(404, { ...secHeaders(req), 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Nie znaleziono'); }
    res.writeHead(200, { ...secHeaders(req), 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}

const server = http.createServer((req, res) => {
  let p, q;
  try { const u = new URL(req.url, 'http://x'); p = decodeURIComponent(u.pathname); q = u.searchParams; } catch (e) { res.writeHead(400); return res.end(); }
  if (p === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (req.method === 'GET' && (p === '/auth/google' || p === '/auth/google/callback'))
    return googleRoute(req, res, p, q).catch(e => { console.error(e); redirect(res, '/#blad-google-blad'); });
  if (p.startsWith('/api/admin/kopia/') && req.method === 'GET') return adminDownload(req, res, p);
  if (p === '/api/upload' && req.method === 'POST') { const d0 = dirty; return upload(req, res, q).then(() => auditHttp(req, p, d0, q.get('game')), e => { console.error(e); json(req, res, 500, { error: 'Błąd serwera' }); }); }
  if (p.startsWith('/up/') && (req.method === 'GET' || req.method === 'HEAD')) return serveUpload(req, res, p);
  if (p.startsWith('/api/')) { const d0 = dirty; return api(req, res, p).then(() => auditHttp(req, p, d0), e => { console.error(e); json(req, res, 500, { error: 'Błąd serwera' }); }); }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  serveStatic(req, res, p);
});


/* ---------------- pliki MG: tła map i handouty ---------------- */
const UP_DIR = path.join(DATA_DIR, 'uploads');
const UP_TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const FILE_ID = /^[\w-]{6,40}$/;
// typ rozpoznajemy po zawartości, nie po nazwie ani nagłówku
const sniff = b => b.length < 12 ? null : b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? 'png' : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpg'
  : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : b.toString('latin1', 0, 4) === 'GIF8' ? 'gif' : null;
function readRaw(req, max) {
  return new Promise((ok, bad) => {
    const parts = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > max) { bad(new Error('big')); req.destroy(); } else parts.push(c); });
    req.on('end', () => ok(Buffer.concat(parts))); req.on('error', bad);
  });
}
// gracz widzi plik tylko wtedy, gdy jest w handoucie, który do niego trafił, albo w tle mapy jego drużyny
function fileVisible(g, uid, id) {
  if (g.gm === uid) return true;
  const mg = myGroups(g, uid);
  for (const [hid, h] of Object.entries(g.colls.hand || {})) if (h.img === id && docVisible(g, uid, 'hand', { ...h, id: hid }, mg)) return true;
  for (const grp of mg) if (g.colls[`g/${grp}/table`]?.map?.bg === id) return true;
  const cc = g.colls.city?.cfg;
  if (cc && (cc.bg === id || (cc.tiles || []).some(t => t.f === id)) && isMember(g, uid)) return true;
  // ilustracje w Księdze (katalogu) – dla pozycji, które gracze widzą
  if (isMember(g, uid) && Object.values(g.colls.cat || {}).some(e => e.img === id && !e.hid)) return true;
  return false;
}
const toGm = (g, m) => { for (const c of clients) if (c.game === g.id && c.uid === g.gm) send(c, m); };
async function upload(req, res, q) {
  const u = sessionUser(req), g = db.games[q.get('game') || ''];
  let sameSite = false;
  try { sameSite = !!req.headers.origin && new URL(req.headers.origin).host === req.headers.host; } catch (e) { /* zły nagłówek */ }
  if (!sameSite) return json(req, res, 403, { error: 'Zły adres strony.' });
  if (!u) return json(req, res, 401, { error: 'Zaloguj się.' });
  if (!g || g.gm !== u.id) return json(req, res, 403, { error: 'Pliki wgrywa MG tej gry.' });
  const files = g.files ??= {};
  if (Object.keys(files).length >= 500) return json(req, res, 413, { error: 'Ta gra ma już 500 plików – usuń niepotrzebne.' });
  let buf;
  try { buf = await readRaw(req, upMax()); } catch (e) { return json(req, res, 413, { error: `Plik jest za duży (maks. ${SET().upMb} MB).` }); }
  const ext = sniff(buf);
  if (!ext) return json(req, res, 415, { error: 'To nie jest obrazek PNG, JPG, WEBP ani GIF.' });
  const used = Object.values(files).reduce((n, f) => n + f.size, 0);
  if (used + buf.length > upGameMax()) return json(req, res, 413, { error: `Brak miejsca: gra może mieć ${SET().gameMb} MB plików. Usuń niepotrzebne.` });
  const id = crypto.randomBytes(12).toString('base64url');
  await fs.promises.mkdir(path.join(UP_DIR, g.id), { recursive: true });
  await fs.promises.writeFile(path.join(UP_DIR, g.id, id + '.' + ext), buf);
  files[id] = { ext, size: buf.length, name: str(q.get('name'), 120) || 'obrazek', t: Date.now() };
  save();
  toGm(g, { op: 'upd', coll: 'files', id, doc: files[id] });
  return json(req, res, 200, { id, ext, size: buf.length });
}
function serveUpload(req, res, p) {
  const m = p.match(/^\/up\/([\w-]{1,40})\/([\w-]{6,40})\.(png|jpg|webp|gif)$/), u = sessionUser(req);
  const g = m && db.games[m[1]], f = g?.files?.[m[2]];
  if (!u || !f || f.ext !== m[3] || !isMember(g, u.id) || !fileVisible(g, u.id, m[2])) {
    res.writeHead(404, { ...secHeaders(req), 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Nie znaleziono');
  }
  fs.readFile(path.join(UP_DIR, g.id, m[2] + '.' + f.ext), (e, buf) => {
    if (e) { res.writeHead(404, secHeaders(req)); return res.end(); }
    res.writeHead(200, { ...secHeaders(req), 'Content-Type': UP_TYPES[f.ext], 'Cache-Control': 'private, max-age=86400' });
    res.end(req.method === 'HEAD' ? undefined : buf);
  });
}
function cleanHand(g, d) {
  const sent = !!d.sent;
  return { title: str(d.title, 120) || 'Handout', folder: str(d.folder, 60), text: str(d.text, MAX_TEXT), img: FILE_ID.test(d.img || '') && g.files?.[d.img] ? d.img : '', imgx: FILE_ID.test(d.img || '') && g.files?.[d.img]?.ext || '',
    to: d.to === 'all' ? 'all' : [...new Set((Array.isArray(d.to) ? d.to : []).filter(x => g.members.includes(x)))],
    tpl: /^[a-z]{1,12}$/.test(d.tpl || '') ? d.tpl : 'plain',
    meta: Object.fromEntries(['src', 'from', 'to', 'subj', 'date', 'ref', 'extra'].map(k => [k, str(d.meta?.[k], 300)]).filter(([, x]) => x)),
    sent, pop: sent ? Math.max(0, Math.min(Date.now() + 5000, Math.round(+d.pop || 0))) : 0, t: Date.now() };
}

/* ---------------- logika gier ---------------- */
const ID = /^[\w-]{1,40}$/;
// notatnik MG: drzewo przygody i kartoteka NPC – nigdy nie trafiają do graczy
const GM_ONLY = { plot: 2000, npcs: 500, maps: 200 };
/* pojazdy i miejscówki graczy (kolekcja stash) ze schowkami – dostęp pilnuje serwer:
   share = private (tylko właściciel), team (cała drużyna), list (wybrani gracze); MG widzi wszystko.
   Schowek z lock = 1 otwiera tylko jego właściciel i MG – inni dostają samą nazwę, bez zawartości. */
const STASH_CAP = 400, BOX_CAP = 24, ITEM_CAP = 300;
const clampI = (v, a, b) => Math.min(b, Math.max(a, Math.round(+v || 0)));
function cleanItem(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const o = { n: str(x.n, 100) || 'Przedmiot', q: clampI(x.q ?? 1, 0, 99999), note: str(x.note, 300) };
  if (x.ref) o.ref = str(x.ref, 40);
  if (x.w && typeof x.w === 'object' && !Array.isArray(x.w) && JSON.stringify(x.w).length < 3000) o.w = x.w;
  return o.q > 0 ? o : null;
}
function cleanBox(b, owner) {
  return { id: str(b.id, 40) || rid(), n: str(b.n, 80) || 'Schowek', owner, lock: b.lock ? 1 : 0,
    items: (Array.isArray(b.items) ? b.items : []).map(cleanItem).filter(Boolean).slice(0, ITEM_CAP) };
}
function cleanStash(d) {
  const v = d.veh && typeof d.veh === 'object' ? d.veh : {}, veh = d.kind === 'veh';
  const o = { kind: veh ? 'veh' : 'loc', name: str(d.name, 80) || 'Bez nazwy', type: str(d.type, 60), where: str(d.where, 120), desc: str(d.desc, 3000),
    share: ['private', 'team', 'list'].includes(d.share) ? d.share : 'private', team: str(d.team, 40),
    allow: Array.isArray(d.allow) ? [...new Set(d.allow.map(String))].slice(0, 30) : [] };
  if (veh) o.veh = { hp: clampI(v.hp, 1, 99), dmg: clampI(v.dmg, 0, 99), ap: clampI(v.ap, 0, 30), as: clampI(v.as, 0, 30), ar: clampI(v.ar, 0, 30),
    spd: clampI(v.spd, 0, 2000), seats: clampI(v.seats, 0, 99), cap: clampI(v.cap, 0, 99999),
    // ZWROTNOŚĆ (poziom kości A–D, zastępuje cechę w testach PROWADZENIA) i PANCERZ pojazdu (poziom kości A–D, rzut dwiema kośćmi; '' = brak)
    zw: ['A', 'B', 'C', 'D'].includes(v.zw) ? v.zw : 'C', pz: ['A', 'B', 'C', 'D'].includes(v.pz) ? v.pz : '' };
  // miejscówka: system zabezpieczeń (public/zabezpieczenia.js)
  else if (d.sec && typeof d.sec === 'object') o.sec = ZAB.clean(d.sec);
  return o;
}
function stashAccess(g, uid, d, mg) {
  if (g.gm === uid || d.owner === uid) return true;
  if (d.share === 'team') return !!d.team && mg.has(d.team);
  if (d.share === 'list') return (d.allow || []).includes(uid);
  return false;
}
// co dostaje dany gracz: cudze zamknięte schowki bez zawartości
function docOut(g, uid, coll, d, id) {
  // pościg: tajny wybór manewru – inni gracze widzą tylko, że strona już wybrała
  if (/^cv-/.test(id || '') && /\/table$/.test(coll) && g.gm !== uid && d.uid !== uid) return { ready: 1, side: d.side };
  if (coll === 'city' && g.gm !== uid && d.k && d.k !== 'team') { const mg = myGroups(g, uid); if (!citySees(d, mg)) return { k: 'pin', x: d.x, y: d.y, unk: 1 }; }
  if (coll !== 'stash' || g.gm === uid) return d;
  return { ...d, boxes: (d.boxes || []).map(b => b.lock && b.owner !== uid ? { id: b.id, n: b.n, owner: b.owner, lock: 1, hidden: 1, items: [] } : b) };
}
/* pościg: manewr strony wybiera w tajemnicy gracz prowadzący (albo MG). Po odkryciu przeszkody można już tylko zrezygnować. */
const CHASE_MAN = { U: ['pu', 'hide', 'block', 'shoot', 'other', 'stop'], S: ['pu', 'cut', 'shoot', 'other'] };
function chaseChoice(g, coll, uid, gm, id, doc) {
  const side = id.slice(3), ch = g.colls[coll]?.chase, old = g.colls[coll]?.[id];
  if (!CHASE_MAN[side]) return { err: 'Zła strona pościgu.' };
  if (!doc) return gm || (old && old.uid === uid && ch?.ph === 'wybór') ? { doc: null } : { err: 'Wybranego manewru nie da się już cofnąć.' };
  const clean = { side, m: CHASE_MAN[side].includes(doc.m) ? doc.m : 'pu', po: ['atak', 'trzymaj', 'wyprzedź'].includes(doc.po) ? doc.po : 'atak', pass: !!doc.pass, push: !!doc.push, uid, t: Date.now() };
  if (gm) return { doc: clean };
  if (!ch || !ch.on) return { err: 'Nie trwa żaden pościg.' };
  const lead = db.chars[String(ch.sides?.[side]?.lead || '')];
  if (!lead || lead.owner !== uid || lead.game !== g.id) return { err: 'Manewr tej strony wybiera gracz prowadzący albo MG.' };
  if (ch.ph === 'wybór') return { doc: { ...clean, pass: false } };
  if (ch.ph === 'przeszkoda') {
    if (!old) return { err: 'Za późno – przeszkoda jest już odkryta.' };
    return { doc: { ...old, pass: !!doc.pass, push: !!doc.push, t: Date.now() } };
  }
  return { err: 'Teraz nie wybiera się manewrów.' };
}
function putStash(g, uid, mg, id, doc) {
  const store = g.colls.stash ??= {}, old = store[id], gm = g.gm === uid;
  if (!doc) {
    if (!old) return { ok: true };
    if (old.owner !== uid && !gm) return { err: 'Usunąć może tylko właściciel albo MG.' };
    if (!gm && (old.boxes || []).some(b => b.lock && b.owner !== uid && b.items.length)) return { err: 'Są tu zamknięte schowki innych graczy z rzeczami – najpierw niech je opróżnią.' };
    return { ok: true };
  }
  const boxesIn = (Array.isArray(doc.boxes) ? doc.boxes : []).filter(b => b && typeof b === 'object');
  if (!old) {
    if (Object.keys(store).length >= STASH_CAP) return { err: 'Za dużo pojazdów i miejscówek w tej grze.' };
    const n = cleanStash(doc);
    if (n.team && !mg.has(n.team)) n.team = '';
    if (n.share === 'team' && !n.team) n.share = 'private';
    return { doc: { ...n, owner: uid, ownerLogin: db.users[uid]?.login || '?', t: Date.now(), boxes: boxesIn.slice(0, BOX_CAP).map(b => cleanBox(b, uid)) } };
  }
  if (!stashAccess(g, uid, old, mg)) return { err: 'Nie masz dostępu do tego miejsca.' };
  const own = old.owner === uid || gm;
  let head = cleanStash(own ? { ...old, ...doc, kind: old.kind } : old);
  if (own && !gm && head.team !== old.team && head.team && !mg.has(head.team)) head.team = old.team;
  if (head.share === 'team' && !head.team) head.share = 'private';
  // stan techniczny pojazdu (obrażenia) mogą zmieniać wszyscy, którzy mają do niego dostęp
  if (!own && head.veh && doc.veh) head.veh.dmg = clampI(doc.veh.dmg, 0, head.veh.hp);
  // postęp montażu systemu zabezpieczeń (test budowania) może wpisać każdy z dostępem
  // (gdy Montaż się zbierze, system przechodzi w tryb „zbudowany”; tryb ręcznie zmienia tylko właściciel i MG)
  if (!own && head.sec && doc.sec) { head.sec.done = clampI(doc.sec.done, 0, 99999); if (ZAB.calc(head.sec).ready) head.sec.st = 'gotowy'; }
  const nb = new Map(boxesIn.map(b => [String(b.id), b])), boxes = [];
  for (const ob of old.boxes || []) {
    const b = nb.get(ob.id); nb.delete(ob.id);
    const mine = ob.owner === uid || gm;
    if (ob.lock && !mine) { boxes.push(ob); continue; }          // cudzy zamknięty schowek – bez zmian
    if (!b) { if (mine || old.owner === uid) continue; boxes.push(ob); continue; }
    const c = cleanBox(b, ob.owner);
    if (!mine) { c.lock = ob.lock; if (old.owner !== uid) c.n = ob.n; }
    boxes.push(c);
  }
  for (const b of nb.values()) if (boxes.length < BOX_CAP) boxes.push(cleanBox(b, uid));
  return { doc: { ...head, owner: old.owner, ownerLogin: old.ownerLogin, t: old.t, boxes } };
}
// katalog sprzętu i cyborgizacji: pisze MG, czytają wszyscy w grze (poza pozycjami ukrytymi)
const CAT_CAP = 3000, CAT_KINDS = ['cyber', 'item', 'weapon', 'armor', 'drug', 'service', 'kit'];
function cleanCat(d, g) {
  const n = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || 0)));
  const o = { n: str(d.n, 120) || 'Pozycja', cat: str(d.cat, 60) || 'Inne', fam: str(d.fam, 120), price: n(d.price, 0, 1e9), unit: str(d.unit, 20),
    where: str(d.where, 40), cp: n(d.cp, 0, 30), slots: n(d.slots, 0, 20), sl: n(d.sl, 0, 30), req: str(d.req, 400), eff: str(d.eff, 1500),
    desc: str(d.desc, 6000), kind: CAT_KINDS.includes(d.kind) ? d.kind : 'item', hid: !!d.hid, t: +d.t || Date.now(),
    img: FILE_ID.test(d.img || '') && g?.files?.[d.img] ? d.img : '', ix: g?.files?.[d.img]?.ext || '' };
  if (d.w && typeof d.w === 'object') o.w = { k: ['gun', 'melee', 'throw'].includes(d.w.k) ? d.w.k : 'melee', d: n(d.w.d, 0, 20), c: n(d.w.c, 0, 20), r: n(d.w.r, 0, 200),
    rof: n(d.w.rof, 0, 20), mag: n(d.w.mag, 0, 500), am: n(d.w.am, -5, 5), light: d.w.light ? 1 : 0, sg: d.w.sg ? 1 : 0,
    rel: n(d.w.rel, 0, 10), wt: Math.max(0, Math.min(200, Math.round((+d.w.wt || 0) * 10) / 10)), smart: d.w.smart ? 1 : 0 };
  // wszczep w walce: premie do ataku (gun – broń palna, smart – tylko broń smart, snipe – daleki strzał, melee, light – zdejmuje karę
  // za ciemność) i trwałe przesunięcia cech (attr); liczone automatycznie przy rzutach
  if (d.cm && typeof d.cm === 'object') {
    const c = { gun: n(d.cm.gun, 0, 3), smart: n(d.cm.smart, 0, 3), snipe: n(d.cm.snipe, 0, 3), melee: n(d.cm.melee, 0, 3), light: n(d.cm.light, 0, 2) };
    const at = Object.fromEntries(Object.entries(d.cm.attr && typeof d.cm.attr === 'object' ? d.cm.attr : {})
      .filter(([k]) => ['Cialo', 'Refleks', 'Umysl', 'Psyche'].includes(k)).map(([k, v]) => [k, n(v, -2, 2)]).filter(([, v]) => v));
    if (Object.keys(at).length) c.attr = at;
    for (const k of Object.keys(c)) if (!c[k]) delete c[k];
    if (Object.keys(c).length) o.cm = c;
  }
  // zestaw: lista pozycji katalogu z liczbą sztuk (np. start drużyny)
  if (o.kind === 'kit') o.kit = (Array.isArray(d.kit) ? d.kit : []).filter(x => x && ID.test(String(x.id))).slice(0, 40).map(x => ({ id: String(x.id), q: n(x.q, 1, 20) }));
  if (d.ar && typeof d.ar === 'object') o.ar = { h: n(d.ar.h, 0, 10), t: n(d.ar.t, 0, 10), a: n(d.ar.a, 0, 10), l: n(d.ar.l, 0, 10) };
  if (d.fx && typeof d.fx === 'object') {
    // działanie dragów i leków: czasy w sekundach gry, modyfikatory w poziomach kości
    const F = d.fx, mods = m => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {}).slice(0, 12)
      .map(([k, v]) => [str(k, 30), n(v, -4, 4)]).filter(([k, v]) => k && v));
    const f = { t: n(F.t, 0, 2592000), m: mods(F.m), note: str(F.note, 300), dt: n(F.dt, 0, 2592000), dm: mods(F.dm), ds: n(F.ds, 0, 5), dn: str(F.dn, 300),
      ad: n(F.ad, 0, 6), adm: n(F.adm, 0, 3), wm: mods(F.wm), wf: F.wf ? 1 : 0, wn: str(F.wn, 300), heal: n(F.heal, 0, 10), hs: n(F.hs, 0, 10), g: str(F.g, 60),
      purge: F.purge ? 1 : 0, nw: F.nw ? 1 : 0, ther: F.ther ? 1 : 0, dep: F.dep ? 1 : 0 };
    for (const k of Object.keys(f)) if (!f[k] || typeof f[k] === 'object' && !Object.keys(f[k]).length) delete f[k];
    if (Object.keys(f).length) o.fx = f;
  }
  for (const k of Object.keys(o)) if (o[k] === '' || o[k] === 0 && !['price', 'cp'].includes(k)) delete o[k];
  return o;
}
const GCOLL = /^g\/([\w-]{1,40})\/(toks|log|table|book|chat)$/;
const CHAT_CAP = 300;
// mgła wojny: czy pole jest odsłonięte na mapie drużyny (mapa bez mgły = wszystko widać)
function fogOpen(g, grp, x, y) {
  const m = g.colls[`g/${grp}/table`]?.map;
  if (!m || !m.fog) return true;
  const w = Math.min(60, Math.max(8, Math.round(+m.w || 24))), h = Math.min(40, Math.max(6, Math.round(+m.h || 16))), s = String(m.fogc || '');
  if (s.length !== w * h) return false;
  x = Math.round(+x || 0); y = Math.round(+y || 0);
  return x >= 0 && y >= 0 && x < w && y < h && s[y * w + x] === '1';
}
// mapa miasta: tło wgrywa MG (plik zostaje na jego serwerze), na nim dzielnice, lokacje i znaczniki drużyn.
// Współrzędne są względne (0–1), więc pasują do obrazka w każdej rozdzielczości.
const CITY_CAP = 2000;
const c01 = v => Math.round(Math.min(1, Math.max(0, +v || 0)) * 100000) / 100000;
// widoczność lokacji na mapie miasta; stare wpisy (bez 'see') liczą się po staremu: hid = tylko MG, lista drużyn = tylko one, pusto = wszyscy
const citySee = d => ['all', 'disc', 'gm'].includes(d.see) ? d.see : d.hid ? 'gm' : (d.vis || []).length ? 'disc' : 'all';
const citySees = (d, mg) => { const s = citySee(d); return s === 'all' || (s === 'disc' && (d.vis || []).some(x => mg.has(x))); };
// ❓ – drużyna wie, że coś tu jest, ale tego nie odkryła: przy kolizji z jej nową lokacją albo gdy MG pokazuje wszystkie nieodkryte
const cityGhost = (g, d, mg) => d.k === 'pin' && ((d.kn || []).some(x => mg.has(x)) || (g.colls.city?.cfg?.ghost === 'all' && citySee(d) === 'disc'));
const cityDist = (g, a, b) => Math.hypot(a.x - b.x, (a.y - b.y) / (+g.colls.city?.cfg?.ar || 1)) * 100;
function cleanCity(g, id, d) {
  const vis = Array.isArray(d.vis) ? [...new Set(d.vis.map(String))].filter(x => g.colls.groups[x]).slice(0, 50) : [];
  const okF = f => FILE_ID.test(f || '') && g.files?.[f];
  if (id === 'cfg') {
    // kafelki: ta sama mapa w pełnej rozdzielczości, pocięta na kawałki – doczytywane dopiero przy przybliżeniu
    const tiles = Array.isArray(d.tiles) ? d.tiles.slice(0, 400).filter(t => okF(t?.f)).map(t => ({ f: t.f, e: g.files[t.f].ext, x: c01(t.x), y: c01(t.y), w: c01(t.w), h: c01(t.h) })) : [];
    // zasady mapy: czy gracze dodają lokacje (pp), kiedy pokazywać ❓ nieodkrytych lokacji (ghost), promień kolizji w % szerokości mapy (rad)
    return { bg: okF(d.bg) ? d.bg : '', bgx: okF(d.bg) ? g.files[d.bg].ext : '', ar: Math.min(10, Math.max(0.1, +d.ar || 1)), name: str(d.name, 80), tiles, tw: Math.max(0, Math.min(100000, Math.round(+d.tw || 0))),
      pp: d.pp !== false, ghost: ['hit', 'all', 'off'].includes(d.ghost) ? d.ghost : 'hit', rad: Math.max(0.2, Math.min(10, +d.rad || 1.5)) };
  }
  const k = ['zone', 'pin', 'team'].includes(d.k) ? d.k : null;
  if (!k) return null;
  if (k === 'team') return g.colls.groups[d.team] ? { k, team: d.team, x: c01(d.x), y: c01(d.y), note: str(d.note, 200), t: Date.now() } : null;
  // kronika miejsca: co się tu wydarzyło w kampanii (data w świecie gry + opis)
  const log = Array.isArray(d.log) ? d.log.slice(-200).map(e => ({ d: str(e?.d, 40), text: str(e?.text, 1000), t: +e?.t || Date.now() })).filter(e => e.text) : [];
  const url = typeof d.url === 'string' && /^https?:\/\/[^\s"'<>]{3,490}$/.test(d.url) ? d.url : '';
  // see: all – wszystkie drużyny, disc – tylko drużyny z listy vis (odkrywcy; pusta = jeszcze nikt), gm – tylko MG
  const see = citySee({ ...d, vis }), grp = a => Array.isArray(a) ? [...new Set(a.map(String))].filter(x => g.colls.groups[x]).slice(0, 50) : [];
  const by = g.colls.groups[d.by] ? String(d.by) : '';
  const base = { k, name: str(d.name, 80), code: str(d.code, 8), desc: str(d.desc, 3000), see, vis, hid: see === 'gm', kn: grp(d.kn), world: str(d.world, 40), url, log, t: Date.now(), ...(by ? { by, byn: str(d.byn, 40) } : {}) };
  if (k === 'pin') return { ...base, x: c01(d.x), y: c01(d.y), icon: str(d.icon, 4), color: /^#[0-9a-f]{6}$/i.test(d.color || '') ? d.color : '#f9f002' };
  const pts = Array.isArray(d.pts) ? d.pts.slice(0, 300).filter(p => Array.isArray(p)).map(p => [c01(p[0]), c01(p[1])]) : [];
  if (pts.length < 3) return null;
  return { ...base, pts, color: /^#[0-9a-f]{6}$/i.test(d.color || '') ? d.color : '#05d9e8', faction: str(d.faction, 120), danger: Math.max(0, Math.min(3, Math.round(+d.danger || 0))), lp: Array.isArray(d.lp) && d.lp.length === 2 ? [c01(d.lp[0]), c01(d.lp[1])] : null };
}
/* gracz dodaje lokację swojej drużyny na mapie miasta. Lokację widzi tylko ta drużyna (i MG), dopóki MG nie pokaże jej innym.
   Gdy w tym miejscu stoi już lokacja, której drużyna nie odkryła, zapis jest odrzucany, a drużyna widzi tam ❓. */
function cityPlayerPut(g, uid, mg, id, doc) {
  const store = g.colls.city ??= {}, old = store[id], cfg = store.cfg || {};
  if (cfg.pp === false) return { err: 'MG wyłączył dodawanie lokacji przez graczy.' };
  if (old && !(old.by && mg.has(old.by))) return { err: 'Tę lokację dodał MG albo inna drużyna – zmiany zgłoś MG.' };
  if (!doc) {
    if (old && ((old.vis || []).some(x => !mg.has(x)) || citySee(old) !== 'disc')) return { err: 'Tę lokację odkryły już inne drużyny – usunąć ją może MG.' };
    return { doc: null };
  }
  if (doc.k !== 'pin') return { err: 'Gracze dodają tylko lokacje (punkty), dzielnice rysuje MG.' };
  const team = old ? old.by : mg.has(doc.by) ? String(doc.by) : [...mg][0];
  if (!team) return { err: 'Nie należysz do żadnej drużyny w tej grze.' };
  if (!old && Object.values(store).filter(x => x.by === team).length >= 300) return { err: 'Wasza drużyna ma już 300 lokacji na mapie.' };
  const keep = old ? { see: citySee(old), vis: old.vis || [], kn: old.kn || [], log: old.log || [], world: old.world || '', byn: old.byn } : { see: 'disc', vis: [team], kn: [], log: [], world: '', byn: db.users[uid]?.login || '?' };
  const c = cleanCity(g, id, { ...doc, ...keep, k: 'pin', by: team });
  if (!c || !c.name) return { err: 'Podaj nazwę lokacji.' };
  if (cfg.ghost !== 'off' && (!old || old.x !== c.x || old.y !== c.y)) {
    const tm = new Set([team]), rad = +cfg.rad || 1.5;
    const near = Object.entries(store).filter(([k, p]) => k !== id && p.k === 'pin' && !citySees(p, tm) && cityDist(g, p, c) < rad).sort(([, a], [, b]) => cityDist(g, a, c) - cityDist(g, b, c))[0];
    if (near) {
      const [nid, p] = near;
      if (!(p.kn || []).includes(team)) { p.kn = [...(p.kn || []), team]; save(); broadcastDoc(g, 'city', nid); }
      return { hit: nid, err: 'W tym miejscu jest już lokacja, której wasza drużyna jeszcze nie odkryła – zaznaczyliśmy ją na mapie znakiem ❓. Postawcie swoją lokację dalej albo zapytajcie MG, co tu jest.' };
    }
  }
  return { doc: c };
}
/* MG kopiuje mapę miasta z innej swojej kampanii: tło z kafelkami, dzielnice i lokacje.
   'merge' dopisuje nowe i aktualizuje wspólne (te same id), zostawiając tutejsze odkrycia i kronikę; 'replace' zastępuje całą mapę. */
function cityCopy(g, f, o) {
  const src = f.colls.city || {}, dst = g.colls.city ??= {}, files = g.files ??= {};
  const fmap = {};
  const cpFile = fid => {
    if (!fid || !f.files?.[fid]) return '';
    if (fmap[fid]) return fmap[fid];
    const fr = f.files[fid];
    if (!files[fid]) {
      if (Object.keys(files).length >= 500) throw new Error('W tej kampanii jest już 500 plików – usuń niepotrzebne.');
      fs.mkdirSync(path.join(UP_DIR, g.id), { recursive: true });
      fs.copyFileSync(path.join(UP_DIR, f.id, fid + '.' + fr.ext), path.join(UP_DIR, g.id, fid + '.' + fr.ext));
      files[fid] = { ...fr, t: Date.now() };
    }
    return fmap[fid] = fid;
  };
  if (o.bg && src.cfg) {
    const need = [src.cfg.bg, ...(src.cfg.tiles || []).map(t => t.f)].filter(x => x && f.files?.[x] && !files[x]).reduce((n, x) => n + f.files[x].size, 0);
    const used = Object.values(files).reduce((n, x) => n + x.size, 0);
    if (used + need > upGameMax()) throw new Error(`Brak miejsca na obrazek mapy: kampania może mieć ${SET().gameMb} MB plików.`);
    const c = src.cfg;
    dst.cfg = cleanCity(g, 'cfg', { ...(dst.cfg || {}), name: c.name, ar: c.ar, tw: c.tw, bg: cpFile(c.bg), tiles: (c.tiles || []).map(t => ({ ...t, f: cpFile(t.f) })).filter(t => t.f) });
  }
  if (o.mode === 'replace') for (const k of Object.keys(dst)) if (k !== 'cfg' && dst[k].k !== 'team') delete dst[k];
  let added = 0, upd = 0;
  for (const [id, d] of Object.entries(src)) {
    if (id === 'cfg' || d.k === 'team' || (d.by && !o.pl)) continue;
    const old = dst[id], s0 = citySee(d);
    const see = o.disc === 'all' ? (s0 === 'gm' ? 'gm' : 'all') : o.disc === 'undisc' ? (s0 === 'gm' ? 'gm' : 'disc') : s0;
    const fresh = { ...d, see, vis: [], kn: [], by: '', log: o.log ? d.log || [] : [] };
    if (old && old.k === d.k) { dst[id] = cleanCity(g, id, { ...fresh, see: citySee(old), vis: old.vis, kn: old.kn, log: o.log ? d.log || [] : old.log, by: old.by, byn: old.byn }); upd++; }
    else if (Object.keys(dst).length < CITY_CAP) { const c = cleanCity(g, id, fresh); if (c) { dst[id] = c; added++; } }
  }
  return { added, upd };
}
// Pakiety katalogu wczytywane do gier automatycznie: publiczne z public/katalog/ (własne opracowania grupy)
// i prywatne z CATALOG_PACK_DIR (np. pakiet z PDF-ów grupy z ilustracjami – tylko na tym serwerze).
// Każdy pakiet trafia do gry raz: dopisuje pozycje, których jeszcze nie ma (kategoria + nazwa). Usunięte przez MG nie wracają.
const CATALOG_PACK_DIR = path.resolve(process.env.CATALOG_PACK_DIR || path.join(DATA_DIR, 'pakiet-katalog'));
function catalogPacks() {
  const out = [];
  const readDir = (dir, tag) => {
    let names = [];
    try { names = fs.readdirSync(dir).filter(n => /\.katalog\.json$/.test(n)).sort(); } catch (e) { return; }
    for (const n of names) {
      try {
        const j = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8'));
        if (Array.isArray(j.items)) out.push({ key: tag + n, dir, items: j.items, ver: crypto.createHash('sha1').update(JSON.stringify(j.items)).digest('hex').slice(0, 12) });
      } catch (e) { console.error('Pakiet katalogu', n, e.message); }
    }
  };
  readDir(path.join(__dirname, 'public', 'katalog'), 'pub:');
  readDir(CATALOG_PACK_DIR, 'priv:');
  return out;
}
/* baza sprzętu MG – jedna, wspólna dla wszystkich jego kampanii. Każda pozycja katalogu jest z założenia wspólna:
   dodanie, zmiana i usunięcie w jednej grze dzieje się we wszystkich grach MG. Wyjątek: pozycja „tylko ta kampania” (loc)
   zostaje w swojej grze. Ukrycie przed graczami i ilustracja są w każdej grze swoje. */
const ckey = d => (d.cat || 'Inne') + '|' + d.n;
const libOf = uid => (db.users[uid].lib ??= {});
function libSave(uid, g, gid) {
  const d = g.colls.cat?.[gid]; if (!d || d.loc || g.demo || !db.users[uid]) return null;
  const lib = libOf(uid);
  let lid = d.lib && lib[d.lib] ? d.lib : Object.keys(lib).find(k => ckey(lib[k]) === ckey(d));
  if (!lid) { if (Object.keys(lib).length >= CAT_CAP) return null; lid = rid(); }
  const { lib: _l, img: _i, ix: _x, ...o } = d;
  if (d.kind === 'kit') o.kit = (d.kit || []).map(k => ({ id: libSave(uid, g, k.id), q: k.q })).filter(k => k.id);
  lib[lid] = o; d.lib = lid;
  return lid;
}
function libPull(uid, g, only, over) {
  const lib = libOf(uid), store = g.colls.cat ??= {}, byLib = new Map(), byKey = new Map(), map = {};
  for (const [k, v] of Object.entries(store)) { if (v.lib && !v.loc) byLib.set(v.lib, k); byKey.set(ckey(v), k); }
  let ids = Object.keys(lib);
  if (only) { const s = new Set(only); for (const id of only) for (const k of lib[id]?.kit || []) s.add(k.id); ids = ids.filter(id => s.has(id)); }
  ids.sort((a, b) => (lib[a].kind === 'kit') - (lib[b].kind === 'kit'));
  let added = 0, upd = 0;
  for (const lid of ids) {
    const L = lib[lid], doc = L.kind === 'kit' ? { ...L, kit: (L.kit || []).filter(k => map[k.id]).map(k => ({ id: map[k.id], q: k.q })) } : L;
    let gid = byLib.get(lid) || byKey.get(ckey(L));
    if (gid && store[gid].loc) continue; // ta gra ma własną pozycję o tej nazwie – nie ruszamy
    if (gid) {
      map[lid] = gid;
      if (over && (!only || only.includes(lid))) { const o = store[gid]; store[gid] = { ...cleanCat(doc, g), hid: !!o.hid, ...(o.img ? { img: o.img, ix: o.ix } : {}) }; upd++; }
      store[gid].lib = lid; continue;
    }
    if (Object.keys(store).length >= CAT_CAP) break;
    gid = rid(); store[gid] = { ...cleanCat(doc, g), lib: lid }; map[lid] = gid; byKey.set(ckey(L), gid); added++;
  }
  return { added, upd };
}
const gmGames = uid => Object.values(db.games).filter(x => x.gm === uid && !x.demo);
// rozesłanie zmian pozycji wspólnych do pozostałych gier MG
function libSpread(uid, g, lids) {
  if (!lids.length) return;
  for (const x of gmGames(uid)) if (x !== g) { libPull(uid, x, lids, true); resnapGame(x); }
}
function catShared(uid, g, id, doc, prev) {
  if (g.demo) return;
  if (doc) {
    if (doc.loc) { delete doc.lib; return; }
    const lid = libSave(uid, g, id); if (lid) libSpread(uid, g, [lid]);
    return;
  }
  if (!prev || prev.loc) return;
  const lib = libOf(uid), lid = prev.lib && lib[prev.lib] ? prev.lib : Object.keys(lib).find(k => ckey(lib[k]) === ckey(prev));
  if (!lid) return;
  delete lib[lid];
  for (const d of Object.values(lib)) if (d.kit) d.kit = d.kit.filter(k => k.id !== lid);
  for (const x of gmGames(uid)) if (x !== g) {
    let ch = false;
    for (const [k, v] of Object.entries(x.colls.cat || {})) if (!v.loc && (v.lib === lid || ckey(v) === ckey(prev))) { delete x.colls.cat[k]; ch = true; }
    if (ch) resnapGame(x);
  }
}
// jednorazowo: katalogi kampanii założonych przed wspólną bazą łączą się w jedną bazę MG (nowsza wersja pozycji wygrywa)
function libMigrate() {
  let n = 0;
  for (const [uid, u] of Object.entries(db.users)) {
    if (u.demo || u.libV) continue;
    const gs = gmGames(uid); u.libV = 1; if (!gs.length) continue;
    const all = gs.flatMap(g => Object.entries(g.colls.cat || {}).map(([id, d]) => ({ g, id, t: +d.t || 0, kit: d.kind === 'kit' })));
    all.sort((a, b) => a.kit - b.kit || a.t - b.t);
    for (const x of all) libSave(uid, x.g, x.id);
    for (const g of gs) libPull(uid, g, null, false);
    n++;
  }
  if (n) { console.log(`Wspólna baza sprzętu: połączono katalogi ${n} MG.`); save(); }
}
function seedCatalog(g, packs = catalogPacks()) {
  const done = g.catPacks ??= {}, store = g.colls.cat ??= {}, files = g.files ??= {};
  let added = 0;
  let upd = 0;
  for (const pk of packs) {
    if (done[pk.key] === pk.ver) continue;
    const byName = new Map(Object.values(store).map(e => [(e.cat || '') + '|' + e.n, e]));
    const have = new Set(byName.keys()), up = {};
    // nowa wersja pakietu, który gra już ma: uzupełnij istniejące pozycje o NOWE pola (np. niezawodność, waga broni,
    // premie wszczepów), nie ruszając tego, co MG zmienił; brakujące pozycje dopisz niżej jak zwykle
    if (done[pk.key]) for (const it of pk.items) {
      const e = it && byName.get((it.cat || 'Inne') + '|' + (it.n || 'Pozycja')); if (!e) continue;
      const clean = cleanCat({ ...it, img: '' }, g); let ch = false;
      for (const k of ['w', 'ar', 'cm']) {
        if (!clean[k]) continue;
        if (!e[k]) { if (k === 'cm') { e[k] = clean[k]; ch = true; } continue; }
        for (const [kk, vv] of Object.entries(clean[k])) if (e[k][kk] === undefined) { e[k][kk] = vv; ch = true; }
      }
      if (ch) upd++;
    }
    pk.items.forEach((it, i) => {
      if (!it || typeof it !== 'object' || Object.keys(store).length >= CAT_CAP) return;
      const d = { ...it, t: Date.now() + i };
      const key = (d.cat || 'Inne') + '|' + (d.n || 'Pozycja');
      // pozycja zastępuje starszą wersję z innego pakietu (it.old: cena i parametry broni tamtej wersji),
      // ale tylko gdy MG jej nie zmienił
      const ex = byName.get(key), old = it.old;
      if (ex && old && (old.price === undefined || ex.price === old.price) && (old.desc === undefined || ex.desc === old.desc) && (old.fam === undefined || ex.fam === old.fam)
        && Object.entries(old.w || {}).every(([k, v]) => ex.w?.[k] === v)) {
        const { old: _o, ...nw } = d, cl = cleanCat({ ...nw, img: '' }, g);
        for (const k of ['price', 'w', 'eff', 'desc', 'fam', 'where', 'unit']) { if (cl[k] !== undefined) ex[k] = cl[k]; else delete ex[k]; }
        const eid = Object.keys(store).find(k => store[k] === ex);
        if (ex.lib && db.users[g.gm]?.lib?.[ex.lib]) libSave(g.gm, g, eid);
        upd++; return;
      }
      delete d.old;
      if (have.has(key)) return;
      // ilustracja z pakietu: kopia pliku do plików gry (raz na nazwę)
      if (typeof it.img === 'string' && /^[\w.-]{1,120}\.(jpe?g|png|webp|gif)$/i.test(it.img)) {
        if (!(it.img in up)) {
          up[it.img] = '';
          try {
            const buf = fs.readFileSync(path.join(pk.dir, path.basename(it.img))), ext = sniff(buf);
            if (ext && Object.keys(files).length < 500) {
              const fid = crypto.randomBytes(12).toString('base64url');
              fs.mkdirSync(path.join(UP_DIR, g.id), { recursive: true });
              fs.writeFileSync(path.join(UP_DIR, g.id, fid + '.' + ext), buf);
              files[fid] = { ext, size: buf.length, name: path.basename(it.img), t: Date.now() };
              up[it.img] = fid;
            }
          } catch (e) { /* brak obrazka – pozycja bez ilustracji */ }
        }
        d.img = up[it.img];
      } else delete d.img;
      store[rid()] = cleanCat(d, g); added++;
    });
    done[pk.key] = pk.ver;
  }
  if (added || upd) console.log(`Gra „${g.name}”: katalog z pakietów – nowe pozycje ${added}, uzupełnione ${upd}.`);
  save();
  return added;
}
// Domyślna mapa miasta: prywatny pakiet (pakiet.json + obrazki) położony na serwerze w CITY_PACK_DIR.
// Każda gra bez mapy dostaje go automatycznie (raz – potem MG zmienia mapę po swojemu). Pakiet nie jest częścią repozytorium.
const CITY_PACK_DIR = path.resolve(process.env.CITY_PACK_DIR || path.join(DATA_DIR, 'pakiet-miasta'));
/* o.force – MG podmienia mapę w istniejącej grze na pakiet z serwera: dzielnice i lokacje o tych samych id zachowują
   tutejsze odkrycia i kronikę, nowe dostają widoczność wg o.disc, a o.replace usuwa dzielnice i lokacje z poprzedniego pakietu
   (id pz-/pp-), których w nowym nie ma. Lokacje MG i drużyn zostają. */
function seedCity(g, o = {}) {
  if (!o.force && (g.citySeeded || g.colls.city?.cfg)) return false;
  let pk;
  try { pk = JSON.parse(fs.readFileSync(path.join(CITY_PACK_DIR, 'pakiet.json'), 'utf8')); } catch (e) { return false; }
  if (!pk || !Array.isArray(pk.zones || [])) return false;
  const files = g.files ??= {}, up = {};
  const names = [pk.overview, ...(pk.tiles || []).map(t => t?.file)].filter(n => typeof n === 'string' && /^[\w.-]{1,120}$/.test(n));
  if (Object.keys(files).length + names.length > 500) return false;
  try {
    fs.mkdirSync(path.join(UP_DIR, g.id), { recursive: true });
    for (const n of names) {
      if (up[n]) continue;
      const buf = fs.readFileSync(path.join(CITY_PACK_DIR, n)), ext = sniff(buf);
      if (!ext) continue;
      const id = crypto.randomBytes(12).toString('base64url');
      fs.writeFileSync(path.join(UP_DIR, g.id, id + '.' + ext), buf);
      files[id] = { ext, size: buf.length, name: n, t: Date.now() };
      up[n] = id;
    }
  } catch (e) { console.error('Pakiet mapy:', e.message); return false; }
  const city = o.force ? (g.colls.city ??= {}) : (g.colls.city = {});
  city.cfg = cleanCity(g, 'cfg', { ...(city.cfg || {}), name: pk.name || 'Mapa miasta', bg: up[pk.overview] || '', ar: pk.ar, tw: pk.tw,
    tiles: (pk.tiles || []).filter(t => up[t?.file]).map(t => ({ ...t, f: up[t.file] })) });
  const sid = (p, x) => p + String(x).replace(/[^\w-]/g, '').slice(0, 20), ids = new Set();
  let added = 0, upd = 0, removed = 0;
  const put = (id, d) => {
    const old = city[id];
    if (old && old.k === d.k) { d = { ...d, see: citySee(old), vis: old.vis, kn: old.kn, log: old.log, url: old.url || d.url, world: old.world || d.world }; upd++; }
    else { if (o.disc === 'undisc') d = { ...d, see: d.hid ? 'gm' : 'disc', vis: [] }; added++; }
    const c = cleanCity(g, id, d); if (c) { city[id] = c; ids.add(id); }
  };
  for (const z of pk.zones || []) put(sid('pz-', z.id), { ...z, k: 'zone' });
  for (const p of pk.pins || []) put(sid('pp-', p.id), { ...p, k: 'pin', icon: p.icon ?? '' });
  if (o.replace) for (const [k, d] of Object.entries(city)) if (/^p[zp]-/.test(k) && !ids.has(k) && !d.by) { delete city[k]; removed++; }
  g.citySeeded = true;
  save();
  console.log(`Gra „${g.name}”: wczytano mapę miasta (${(pk.zones || []).length} dzielnic, ${(pk.pins || []).length} lokacji).`);
  return { added, upd, removed };
}
// propozycja NPC od gracza: znajomy z przeszłości jego postaci; MG przyjmuje ją do kartoteki albo odrzuca
const NPROP_ST = ['oczekuje', 'przyjęty', 'odrzucony'];
function cleanNprop(d) {
  const att = Math.max(-3, Math.min(3, Math.round(+d.att || 0)));
  return { char: str(d.char, 40), name: str(d.name, 80), rel: str(d.rel, 120), role: str(d.role, 120), faction: str(d.faction, 120),
    where: str(d.where, 120), desc: str(d.desc, 3000), how: str(d.how, 3000), secret: str(d.secret, 2000), att,
    status: NPROP_ST.includes(d.status) ? d.status : 'oczekuje', reply: str(d.reply, 1000), npc: str(d.npc, 40), uid: str(d.uid, 40), by: str(d.by, 60), t: +d.t || Date.now() };
}
function cleanChat(g, grp, d, uid) {
  // adresat szeptu musi widzieć czat tej drużyny (MG albo gracz z postacią w drużynie)
  const to = Array.isArray(d.to) ? [...new Set(d.to.map(String))].filter(u => u !== uid && isMember(g, u) && myGroups(g, u).has(grp)).slice(0, 12) : [];
  return { text: str(d.text, 1000), to, me: !!d.me, as: str(d.as, 40), uid, name: db.users[uid]?.login || '?', t: Date.now() };
}
const isMember = (g, uid) => g.gm === uid || g.members.includes(uid);

function myGroups(g, uid) {
  if (g.gm === uid) return new Set(Object.keys(g.colls.groups || {}));
  const s = new Set();
  for (const c of Object.values(db.chars)) if (c.owner === uid && c.game === g.id && c.group) s.add(c.group);
  return s;
}
function charOut(id) {
  const c = db.chars[id], g = c.game && db.games[c.game];
  return { ...c.data, id, owner: c.owner, ownerLogin: db.users[c.owner]?.login || '?', game: c.game, group: c.group,
    gameName: g ? g.name : '', groupName: g && c.group ? (g.colls.groups[c.group]?.name || '') : '' };
}
function charVisible(g, uid, id, mg) {
  const c = db.chars[id];
  if (!c) return false;
  if (c.owner === uid) return true;
  if (g.gm === uid) return c.game === g.id || (!c.game && isMember(g, c.owner));
  return c.game === g.id && mg.has(c.group);
}
function docVisible(g, uid, coll, doc, mg) {
  const cm = coll.match(GCOLL);
  // szepty widzi tylko nadawca i adresaci – także MG nie czyta cudzych szeptów
  if (cm && cm[2] === 'chat') return (g.gm === uid || mg.has(cm[1])) && (!(doc.to || []).length || doc.uid === uid || doc.to.includes(uid));
  if (g.gm === uid) return true;
  // żeton we mgle wojny: gracze go nie dostają (chyba że to postać gracza)
  if (cm && cm[2] === 'toks' && !doc.char && !fogOpen(g, cm[1], doc.x, doc.y)) return false;
  if (coll in GM_ONLY) return false;
  if (coll === 'pnotes') return doc.id === uid;
  if (coll === 'groups') return mg.has(doc.id);
  if (coll === 'world') return !(doc.vis || []).length || doc.vis.some(x => mg.has(x));
  if (coll === 'cat') return !doc.hid;
  if (coll === 'stash') return stashAccess(g, uid, doc, mg);
  if (coll === 'nprop') return doc.uid === uid;
  if (coll === 'city') return doc.id === 'cfg' || (doc.k === 'team' ? mg.has(doc.team) : citySees(doc, mg) || cityGhost(g, doc, mg));
  if (coll === 'hand') return !!doc.sent && (doc.to === 'all' || (doc.to || []).includes(uid));
  if (coll === 'chron') {
    if (mg.has(doc.team)) return true;
    if (doc.status !== 'zatwierdzona') return false;
    const w = g.colls.world[doc.entry];
    return !!w && docVisible(g, uid, 'world', { ...w, id: doc.entry }, mg);
  }
  return !!cm && mg.has(cm[1]);
}

const clients = new Set();
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const fail = (ws, msg) => send(ws, { op: 'err', msg });

function snap(ws) {
  const me = { id: ws.uid, login: db.users[ws.uid]?.login || '?' };
  const g = ws.game && db.games[ws.game];
  if (!g) {
    ws.game = null;
    const chars = {};
    for (const [id, c] of Object.entries(db.chars)) if (c.owner === ws.uid) chars[id] = charOut(id);
    return send(ws, { op: 'snap', game: null, me, colls: { chars } });
  }
  const mg = myGroups(g, ws.uid), colls = {};
  for (const [coll, docs] of Object.entries(g.colls)) {
    const gm = coll.match(GCOLL);
    if ((gm && !mg.has(gm[1])) || (coll in GM_ONLY && g.gm !== ws.uid)) continue;
    const o = {};
    for (const [id, d] of Object.entries(docs)) if (docVisible(g, ws.uid, coll, { ...d, id }, mg)) o[id] = docOut(g, ws.uid, coll, d, id);
    colls[coll] = o;
  }
  colls.chars = {};
  for (const id of Object.keys(db.chars)) if (charVisible(g, ws.uid, id, mg)) colls.chars[id] = charOut(id);
  if (g.gm === ws.uid) colls.files = g.files || {};
  colls.members = {};
  for (const m of [g.gm, ...g.members]) colls.members[m] = { login: db.users[m]?.login || '?', gm: m === g.gm };
  send(ws, { op: 'snap', game: { id: g.id, name: g.name, gm: g.gm, fx: fxOf(g) }, me, colls });
}
function sendLobby(ws) {
  const games = Object.values(db.games).filter(g => isMember(g, ws.uid)).map(g => ({
    id: g.id, name: g.name, gm: g.gm === ws.uid, gmLogin: db.users[g.gm]?.login || '?',
    players: g.members.length, groups: Object.keys(g.colls.groups).length
  })).sort((a, b) => a.name.localeCompare(b.name));
  const invites = Object.values(db.games).filter(g => (g.invites || []).includes(ws.uid) && !isMember(g, ws.uid))
    .map(g => ({ id: g.id, name: g.name, gmLogin: db.users[g.gm]?.login || '?' }));
  send(ws, { op: 'lobby', games, invites, role: db.users[ws.uid]?.demo ? '' : roleOf(ws.uid), announce: SET().announce });
}
/* zaproszenia: MG widzi konta z serwera (tylko nazwy, bez e-maili) i zaprasza; gracz przyjmuje w lobby */
function usersFor(g) {
  const on = new Set([...clients].map(c => c.uid)), inv = new Set(g.invites || []);
  return Object.entries(db.users).filter(([id, u]) => id !== g.gm && u.ev !== false && !u.demo)
    .map(([id, u]) => ({ id, login: u.login, online: on.has(id), member: g.members.includes(id), invited: inv.has(id) }))
    .sort((a, b) => a.login.localeCompare(b.login));
}
function usersToGm(g) { for (const c of clients) if (c.game === g.id && c.uid === g.gm) send(c, { op: 'users', game: g.id, users: usersFor(g) }); }
function lobbyFor(uid) { for (const ws of clients) if (ws.uid === uid) { sendLobby(ws); if (!ws.game) snap(ws); } }
function resnapGame(g) { for (const ws of clients) if (ws.game === g.id) snap(ws); }
function kick(ws, msg) { ws.game = null; send(ws, { op: 'kick', msg }); sendLobby(ws); snap(ws); }

/* efekty ekranu: ustawia MG, zakłócenia rozsyła serwer – wszyscy w grze widzą je w tej samej chwili */
const FX_DEFAULT = { glitch: true, every: 4, scan: 45, spark: true, matrix: true };
const fxOf = g => ({ ...FX_DEFAULT, ...(g.fx || {}) });
function cleanFx(x) {
  const o = {}, num = (v, a, b) => Math.min(b, Math.max(a, Math.round(+v || 0)));
  for (const k of ['glitch', 'spark', 'matrix']) if (k in x) o[k] = !!x[k];
  if ('every' in x) o.every = num(x.every, 1, 30);
  if ('scan' in x) o.scan = num(x.scan, 0, 100);
  return o;
}
function toGame(g, m) { for (const ws of clients) if (ws.game === g.id) send(ws, m); }
const nextGlitch = new Map();
// co 5 s: gra z graczami przy stole i włączonymi zakłóceniami dostaje je średnio co `every` minut (losowo 50–150%)
setInterval(() => {
  const live = new Set([...clients].map(ws => ws.game).filter(Boolean));
  for (const id of live) {
    const g = db.games[id];
    if (!g) continue;
    const fx = fxOf(g), now = Date.now();
    if (!fx.glitch) { nextGlitch.delete(id); continue; }
    const at = nextGlitch.get(id);
    if (at && now >= at) toGame(g, { op: 'glitch', seed: crypto.randomInt(1e9), power: 1 });
    if (!at || now >= at) nextGlitch.set(id, now + fx.every * 60000 * (0.5 + Math.random()));
  }
  for (const id of nextGlitch.keys()) if (!live.has(id)) nextGlitch.delete(id);
}, 5000).unref();

function broadcastDoc(g, coll, id) {
  const d = g.colls[coll]?.[id];
  for (const ws of clients) {
    if (ws.game !== g.id || (coll in GM_ONLY && ws.uid !== g.gm) || (coll === 'pnotes' && ws.uid !== g.gm && ws.uid !== id)) continue;
    const vis = d && docVisible(g, ws.uid, coll, { ...d, id }, myGroups(g, ws.uid));
    send(ws, { op: 'upd', coll, id, doc: vis ? docOut(g, ws.uid, coll, d, id) : null });
  }
}
function broadcastChar(id) {
  for (const ws of clients) {
    let vis;
    if (ws.game) { const g = db.games[ws.game]; vis = g && charVisible(g, ws.uid, id, myGroups(g, ws.uid)); }
    else vis = db.chars[id]?.owner === ws.uid;
    send(ws, { op: 'upd', coll: 'chars', id, doc: vis ? charOut(id) : null });
  }
}

/* rzuty losowane na serwerze: klient dostaje wynik i token, dziennik sprawdza wpis z tokenem */
const ledger = new Map();
setInterval(() => { const now = Date.now(); for (const [k, v] of ledger) if (now - v.t > 1800000) ledger.delete(k); }, 60000).unref();
function verifyLog(doc, uid) {
  const avail = [];
  for (const t of (Array.isArray(doc.rt) ? doc.rt.slice(0, 10) : [])) {
    const r = ledger.get(String(t));
    if (r && r.uid === uid) avail.push(...r.vals);
  }
  const vals = (Array.isArray(doc.vals) ? doc.vals.slice(0, 60) : []).map(v => ({ l: String(v?.l), v: +v?.v }));
  let ok = true;
  for (const v of vals) {
    const i = avail.findIndex(a => a.l === v.l && a.v === v.v);
    if (i < 0) { ok = false; break; }
    avail.splice(i, 1);
  }
  const x = Math.max(-10, Math.min(10, Math.trunc(+doc.x || 0)));
  Object.assign(doc, { vals, x, ok, uid, t: Date.now() });
  delete doc.rt;
  if (doc.kind === 'ammo') { doc.s = vals.filter(v => v.v === 6).length; doc.f = 0; delete doc.kp; }
  else if (doc.kind === 'hit' || doc.kind === 'info') { doc.s = 0; doc.f = 0; delete doc.kp; } // lokacja trafienia, ubytek pancerza, rana krytyczna
  else {
    let s = x, f = 0;
    for (const v of vals) { s += v.v >= 10 ? 2 : v.v >= 6 ? 1 : 0; if (v.v === 1) f++; }
    // zasady grupy: każdy fumbl redukuje sukces; gdy fumble zostają – krytyczna porażka
    doc.s = Math.max(0, s - f); doc.f = f;
    if (f > Math.max(0, s)) doc.kp = 1; else delete doc.kp;
  }
}
function trim(store, cap) {
  const ids = Object.keys(store);
  if (ids.length <= cap) return;
  ids.sort((a, b) => (store[a].t || 0) - (store[b].t || 0)).slice(0, ids.length - cap).forEach(id => delete store[id]);
}
function unassign(pred) {
  const owners = new Set();
  for (const c of Object.values(db.chars)) if (pred(c)) { c.game = null; c.group = null; owners.add(c.owner); }
  return owners;
}

function putChar(ws, id, doc) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return fail(ws, 'Złe dane postaci.');
  const data = { ...doc };
  for (const k of ['id', 'owner', 'ownerLogin', 'game', 'group', 'gameName', 'groupName']) delete data[k];
  if (JSON.stringify(data).length > MAX_DOC) return fail(ws, 'Karta postaci jest za duża.');
  const c = db.chars[id];
  if (c) {
    const g = c.game && db.games[c.game];
    if (c.owner !== ws.uid && !(g && g.gm === ws.uid)) { fail(ws, 'To nie twoja postać.'); return broadcastChar(id); }
    c.data = data;
  } else {
    if (Object.values(db.chars).filter(x => x.owner === ws.uid).length >= SET().maxChars) return fail(ws, 'Osiągnięto limit postaci.');
    db.chars[id] = { owner: ws.uid, game: null, group: null, data, created: Date.now() };
  }
  save();
  broadcastChar(id);
}

function handle(ws, m) {
  const uid = ws.uid;
  switch (m.op) {
    case 'lobby': ws.game = null; sendLobby(ws); return snap(ws);
    case 'open': {
      const g = db.games[m.game];
      if (!g || !isMember(g, uid)) { fail(ws, 'Nie masz dostępu do tej gry.'); return kick(ws, ''); }
      ws.game = g.id; return snap(ws);
    }
    case 'roll': {
      const dice = Array.isArray(m.dice) ? m.dice.slice(0, 40) : [];
      if (!dice.every(d => SZ[d])) return fail(ws, 'Zła pula kości.');
      const vals = dice.map(l => ({ l, v: crypto.randomInt(1, SZ[l] + 1) }));
      const token = rid();
      ledger.set(token, { uid, vals, t: Date.now() });
      return send(ws, { op: 'rolled', q: m.q, token, vals });
    }
    case 'cast': {
      // chwilowe znaki na mapie (ping, linijka): nie trafiają do bazy, idą tylko do drużyny i MG
      const g = db.games[ws.game], grp = String(m.team || '');
      if (!g || !g.colls.groups[grp] || !myGroups(g, uid).has(grp)) return;
      const now = Date.now();
      if (now - (ws.castT || 0) > 1000) { ws.castT = now; ws.castN = 0; }
      if (++ws.castN > 25) return;
      const n = v => Math.round(Math.min(200, Math.max(-5, +v || 0)) * 100) / 100;
      const k = ['ping', 'rul'].includes(m.k) ? m.k : null;
      if (!k) return;
      const o = { op: 'cast', k, team: grp, uid, name: db.users[uid]?.login || '?', x: n(m.x), y: n(m.y), x2: n(m.x2), y2: n(m.y2), end: !!m.end, focus: !!m.focus && g.gm === uid, gm: g.gm === uid };
      for (const c of clients) if (c.game === g.id && c !== ws && myGroups(g, c.uid).has(grp)) send(c, o);
      return;
    }
    case 'inviteAnswer': {
      const g = db.games[m.game];
      if (!g || !(g.invites || []).includes(uid)) { fail(ws, 'To zaproszenie już nie jest aktualne.'); return sendLobby(ws); }
      g.invites = g.invites.filter(x => x !== uid);
      if (m.yes && !isMember(g, uid)) g.members.push(uid);
      save(); resnapGame(g); lobbyFor(uid); usersToGm(g);
      toGm(g, { op: 'note', msg: `${db.users[uid]?.login || 'Gracz'} ${m.yes ? 'dołączył do gry' : 'odrzucił zaproszenie'}.` });
      return;
    }
    case 'gameCreate': {
      if (db.users[uid]?.demo) return fail(ws, 'W pokazie nie można zakładać gier.');
      const name = str(m.name, 60);
      if (!name) return fail(ws, 'Podaj nazwę gry.');
      if (Object.values(db.games).filter(g => g.gm === uid && !g.demo).length >= SET().maxGames) return fail(ws, `Masz już ${SET().maxGames} gier – to limit tego serwera.`);
      const id = rid(), gid = rid();
      db.games[id] = { id, name, gm: uid, members: [], created: Date.now(),
        colls: { groups: { [gid]: { name: 'Drużyna 1', color: '#ff2a6d', day: '1', note: '', created: Date.now() } }, world: {}, chron: {} } };
      seedCity(db.games[id]); seedCatalog(db.games[id]); libPull(uid, db.games[id]); ws.created = id;
      save(); lobbyFor(uid);
      return send(ws, { op: 'created', game: id });
    }
  }

  if (m.op === 'put' || m.op === 'del') {
    const coll = String(m.coll || ''), id = String(m.id || '');
    if (!ID.test(id)) return fail(ws, 'Zły identyfikator.');
    if (coll === 'chars') {
      if (m.op === 'put') return putChar(ws, id, m.doc);
      const c = db.chars[id];
      if (!c) return;
      if (c.owner !== uid) return fail(ws, 'Usunąć postać może tylko jej właściciel.');
      const g = c.game && db.games[c.game];
      delete db.chars[id]; save();
      if (g) resnapGame(g);
      return broadcastChar(id);
    }
    const g = db.games[ws.game];
    if (!g) return fail(ws, 'Najpierw otwórz grę.');
    const gm = g.gm === uid, mg = myGroups(g, uid);
    let doc = null;
    if (m.op === 'put') {
      if (!m.doc || typeof m.doc !== 'object' || Array.isArray(m.doc)) return fail(ws, 'Złe dane.');
      if (JSON.stringify(m.doc).length > (/^pnotes$|^hand$|\/book$/.test(coll) ? MAX_TEXT + 2000 : MAX_DOC)) return fail(ws, 'Za duży wpis.');
      doc = { ...m.doc }; delete doc.id;
    }
    let full = false;
    const denied = msg => { fail(ws, msg); snap(ws); };
    if (coll === 'groups' || coll === 'world') {
      if (!gm) return denied('Tylko MG może to zmienić.');
      full = true;
    } else if (coll === 'pnotes') {
      // prywatny notatnik gracza: pisze tylko właściciel, MG może czytać
      if (id !== uid) return fail(ws, 'To cudze notatki – możesz je tylko czytać.');
      if (!isMember(g, uid)) return fail(ws, 'Nie grasz w tej grze.');
      if (doc) doc = { text: str(doc.text, MAX_TEXT), t: Date.now() };
    } else if (coll === 'cat') {
      if (!gm) return denied('Katalog edytuje MG.');
      const store = g.colls.cat ??= {};
      if (doc && !store[id] && Object.keys(store).length >= CAT_CAP) return fail(ws, 'Katalog jest pełny (3000 pozycji).');
      if (doc) { const lid = store[id]?.lib, loc = !!doc.loc; doc = cleanCat(doc, g); if (lid) doc.lib = lid; if (loc) doc.loc = true; }
    } else if (coll === 'stash') {
      if (!isMember(g, uid)) return fail(ws, 'Nie grasz w tej grze.');
      const r = putStash(g, uid, mg, id, doc);
      if (r.err) return denied(r.err);
      doc = r.doc || null;
    } else if (coll === 'hand') {
      if (!gm) return denied('Handouty rozdaje MG.');
      const store = g.colls.hand ??= {};
      if (doc && !store[id] && Object.keys(store).length >= 1000) return fail(ws, 'Osiągnięto limit handoutów (1000).');
      if (doc) doc = cleanHand(g, doc);
    } else if (coll === 'city') {
      const store = g.colls.city ??= {};
      if (doc && !store[id] && Object.keys(store).length >= CITY_CAP) return fail(ws, 'Za dużo elementów na mapie miasta.');
      if (!gm) {
        const r = cityPlayerPut(g, uid, mg, id, doc);
        if (r.hit) { send(ws, { op: 'cityHit', id: r.hit, msg: r.err }); return snap(ws); }
        if (r.err) return denied(r.err);
        doc = r.doc;
      } else if (doc) {
        const old = store[id];
        if (id === 'cfg') doc = { ...(old || {}), ...doc };
        // MG zapisuje lokację gracza – autor zostaje
        else if (old?.by && doc.by === undefined) doc = { ...doc, by: old.by, byn: old.byn };
        const ghostWas = store.cfg?.ghost;
        doc = cleanCity(g, id, doc); if (!doc) return fail(ws, 'Złe dane mapy miasta (dzielnica potrzebuje co najmniej 3 punktów).');
        if (id === 'cfg' && doc.ghost !== ghostWas) full = true;
      }
    } else if (coll === 'nprop') {
      const store = g.colls.nprop ??= {}, old = store[id];
      if (!gm) {
        // gracz zmienia albo wycofuje swoją propozycję, dopóki MG jej nie przyjął (odrzuconą może poprawić i wysłać ponownie)
        if (old && (old.uid !== uid || old.status === 'przyjęty')) return denied(old.uid === uid ? 'MG już przyjął ten NPC do kartoteki.' : 'To nie twoja propozycja.');
        if (doc) {
          const c = db.chars[String(doc.char || '')];
          if (!c || c.owner !== uid || c.game !== g.id) return denied('NPC proponujesz dla własnej postaci w tej grze.');
          if (!old && Object.values(store).filter(x => x.uid === uid).length >= 40) return fail(ws, 'Masz już 40 propozycji NPC.');
          doc = cleanNprop({ ...doc, status: 'oczekuje', reply: '', npc: '', uid, by: db.users[uid]?.login || '?', t: old?.t || Date.now() });
          if (!doc.name) return fail(ws, 'Podaj imię albo ksywę NPC.');
        }
      } else if (doc) {
        if (!old && Object.keys(store).length >= 1000) return fail(ws, 'Za dużo propozycji NPC.');
        doc = cleanNprop(old ? { ...old, status: doc.status, reply: doc.reply, npc: doc.npc } : doc);
      }
    } else if (coll in GM_ONLY) {
      if (!gm) return fail(ws, 'To notatki MG.');
      const store = g.colls[coll] ??= {};
      if (doc && !store[id] && Object.keys(store).length >= GM_ONLY[coll]) return fail(ws, 'Osiągnięto limit wpisów.');
    } else if (coll === 'chron') {
      if (!gm) {
        if (!doc) return denied('Kronikę porządkuje MG.');
        if (g.colls.chron[id]) return denied('Zgłoszenia nie można już zmienić.');
        if (!mg.has(doc.team)) return denied('Możesz zgłaszać zmiany tylko za swoją drużynę.');
        Object.assign(doc, { status: 'oczekuje', gm: false, uid, t: Date.now() });
        delete doc.reply;
      }
    } else {
      const mm = coll.match(GCOLL);
      if (!mm || !g.colls.groups[mm[1]]) return fail(ws, 'Nieznana kolekcja.');
      if (!gm && !mg.has(mm[1])) return denied('To nie twoja drużyna.');
      if (mm[2] === 'table' && /^cv-/.test(id)) {
        const r = chaseChoice(g, coll, uid, gm, id, doc);
        if (r.err) return denied(r.err);
        doc = r.doc;
      } else if (mm[2] === 'table' && !gm && id !== 'init') return denied('Mapę zmienia MG.');
      if (mm[2] === 'chat') {
        const old = g.colls[coll]?.[id];
        if (!doc) { if (old && old.uid !== uid && !gm) return denied('Cudzą wiadomość usuwa MG.'); }
        else {
          if (old) return denied('Wiadomości nie da się zmienić.');
          const asked = Array.isArray(doc.to) && doc.to.length > 0;
          doc = cleanChat(g, mm[1], doc, uid);
          if (!doc.text) return fail(ws, 'Pusta wiadomość.');
          // szept bez ważnego adresata nie może stać się wiadomością do wszystkich
          if (asked && !doc.to.length) return fail(ws, 'Ten adresat nie widzi czatu tej drużyny – szept nie został wysłany.');
        }
      }
      if (mm[2] === 'book') {
        // wspólna księga drużyny: autora i edytujących zapisuje serwer, nie da się ich podrobić
        const old = g.colls[coll]?.[id], who = { uid, name: db.users[uid]?.login || '?', t: Date.now() };
        if (!doc) { if (old && old.by !== uid && !gm) return denied('Usunąć fragment może jego autor albo MG.'); }
        else if (old) {
          if (m.base !== undefined && m.base !== old.rev) return fail(ws, 'Ktoś w międzyczasie zmienił ten fragment. Skopiuj swój tekst, zamknij edycję i spróbuj jeszcze raz.');
          const eds = (old.eds || []).filter(e => e.uid !== uid).concat(who).slice(-12);
          doc = { ...old, title: str(doc.title, 120), text: str(doc.text, MAX_TEXT), rev: (old.rev || 1) + 1, eds, et: who.t };
        } else doc = { title: str(doc.title, 120), text: str(doc.text, MAX_TEXT), by: uid, byName: who.name, t: who.t, o: who.t, rev: 1, eds: [] };
      }
      if (mm[2] === 'log') {
        if (!doc && !gm) return denied('Dziennik czyści MG.');
        if (doc) {
          const old = g.colls[coll]?.[id];
          if (old && old.uid !== uid) return denied('To nie twój wpis.');
          verifyLog(doc, uid);
        }
      }
    }
    const store = g.colls[coll] ??= {};
    const prevCat = coll === 'cat' ? store[id] : null;
    if (doc) store[id] = doc; else delete store[id];
    if (coll === 'cat' && gm) catShared(uid, g, id, doc, prevCat);
    if (coll === 'groups' && !doc) {
      for (const k of ['toks', 'log', 'table', 'book', 'chat']) delete g.colls[`g/${id}/${k}`];
      unassign(c => c.game === g.id && c.group === id).forEach(lobbyFor);
    }
    if (coll.endsWith('/log')) trim(store, LOG_CAP);
    if (coll.endsWith('/chat')) trim(store, CHAT_CAP);
    // zmiana mgły: gracze dostają albo tracą żetony stojące w zasłoniętych polach
    if (coll.endsWith('/table') && id === 'map') { save(); const tk = `${coll.slice(0, -6)}/toks`; for (const t of Object.keys(g.colls[tk] || {})) broadcastDoc(g, tk, t); }
    if (coll === 'chron') trim(store, CHRON_CAP);
    save();
    if (full) return resnapGame(g);
    return broadcastDoc(g, coll, id);
  }

  const g = db.games[m.game || ws.game];
  if (!g) return fail(ws, 'Nie ma takiej gry.');
  if (g.gm !== uid) return fail(ws, 'To może zrobić tylko MG tej gry.');
  if (g.demo && ['gameRename', 'gameDelete', 'memberAdd', 'usersList', 'invite', 'inviteDel', 'memberDel', 'assign', 'charOwner', 'catBulk', 'catFrom', 'cityFrom', 'cityGames', 'cityServerPack', 'libList', 'libPull', 'libPush', 'libSaveAll', 'libDel'].includes(m.op)) return fail(ws, 'W pokazie ta opcja jest wyłączona.');
  switch (m.op) {
    case 'gameRename': {
      const name = str(m.name, 60);
      if (!name) return fail(ws, 'Podaj nazwę.');
      g.name = name; save();
      resnapGame(g); [g.gm, ...g.members].forEach(lobbyFor);
      return;
    }
    case 'gameFx': {
      g.fx = { ...fxOf(g), ...cleanFx(m.fx || {}) }; save();
      nextGlitch.delete(g.id);
      return toGame(g, { op: 'fx', fx: g.fx });
    }
    case 'catBulk': {
      // import wielu pozycji naraz (i opcjonalne czyszczenie kategorii albo całego katalogu)
      const store = g.colls.cat ??= {};
      if (m.clear === true) for (const k of Object.keys(store)) delete store[k];
      else if (typeof m.clearCat === 'string') for (const [k, v] of Object.entries(store)) if (v.cat === m.clearCat) delete store[k];
      for (const k of (Array.isArray(m.del) ? m.del.slice(0, CAT_CAP) : [])) delete store[String(k)];
      const docs = m.docs && typeof m.docs === 'object' ? Object.entries(m.docs).slice(0, 1000) : [];
      let added = 0;
      for (const [id, d] of docs) {
        if (!ID.test(id) || !d || typeof d !== 'object') continue;
        if (!store[id] && Object.keys(store).length >= CAT_CAP) break;
        store[id] = cleanCat(d, g); added++;
      }
      libSpread(uid, g, docs.map(([id]) => store[id] && libSave(uid, g, id)).filter(Boolean));
      save(); resnapGame(g);
      return send(ws, { op: 'catDone', added, total: Object.keys(store).length });
    }
    case 'catFrom': {
      // MG przenosi katalog z innej swojej gry: dochodzą tylko pozycje, których tu nie ma (ta sama kategoria i nazwa)
      const f = db.games[m.from];
      if (!f || f.gm !== uid || f.id === g.id || f.demo) return fail(ws, 'Możesz przenieść katalog tylko z innej gry, którą prowadzisz.');
      const store = g.colls.cat ??= {}, have = new Set(Object.values(store).map(v => v.cat + '|' + v.n));
      // stare id → id w tej grze (zestawy wskazują pozycje po id)
      const idOf = new Map(Object.entries(store).map(([k, v]) => [v.cat + '|' + v.n, k])), map = {};
      let added = 0;
      const src = Object.entries(f.colls.cat || {}).sort(([, a], [, b]) => (a.kind === 'kit') - (b.kind === 'kit'));
      for (const [oid, d] of src) {
        const key = d.cat + '|' + d.n;
        if (idOf.has(key)) { map[oid] = idOf.get(key); continue; }
        if (Object.keys(store).length >= CAT_CAP) break;
        const nid = rid(), doc = d.kind === 'kit' ? { ...d, kit: (d.kit || []).filter(k => map[k.id]).map(k => ({ ...k, id: map[k.id] })) } : d;
        store[nid] = cleanCat(doc, g); idOf.set(key, nid); map[oid] = nid; added++;
      }
      save(); resnapGame(g);
      return send(ws, { op: 'catDone', added, total: Object.keys(store).length });
    }
    case 'cityServerPack': {
      const r = seedCity(g, { force: true, replace: m.replace !== false, disc: m.disc === 'undisc' ? 'undisc' : 'all' });
      if (!r) return fail(ws, 'Na serwerze nie ma pakietu mapy – administrator wgrywa go skryptem deploy/pakiet.sh. Możesz też zaimportować pakiet z plików.');
      resnapGame(g);
      return send(ws, { op: 'cityDone', ...r, from: 'pakiet z serwera' });
    }
    case 'cityGames': return send(ws, { op: 'cityGames', games: Object.values(db.games).filter(x => x.gm === uid && x.id !== g.id && !x.demo).map(x => ({ id: x.id, name: x.name, n: Object.keys(x.colls.city || {}).filter(k => k !== 'cfg').length })) });
    case 'cityFrom': {
      const f = db.games[m.from];
      if (!f || f.gm !== uid || f.id === g.id) return fail(ws, 'Mapę możesz skopiować tylko z innej kampanii, którą prowadzisz.');
      if (!f.colls.city || !Object.keys(f.colls.city).length) return fail(ws, 'W tamtej kampanii mapa miasta jest pusta.');
      let r;
      try { r = cityCopy(g, f, { mode: m.mode === 'replace' ? 'replace' : 'merge', bg: m.bg !== false, disc: ['keep', 'undisc', 'all'].includes(m.disc) ? m.disc : 'keep', log: !!m.log, pl: !!m.pl }); }
      catch (e) { save(); resnapGame(g); return fail(ws, e.message); }
      save(); resnapGame(g);
      return send(ws, { op: 'cityDone', ...r, from: f.name });
    }
    case 'libList': {
      const lib = libOf(uid);
      return send(ws, { op: 'lib', items: Object.entries(lib).map(([id, d]) => ({ id, n: d.n, cat: d.cat, kind: d.kind, price: d.price })) });
    }
    case 'libSaveAll': {
      let n = 0; for (const id of Object.keys(g.colls.cat || {})) if (libSave(uid, g, id)) n++;
      save(); resnapGame(g);
      return send(ws, { op: 'libDone', msg: `W twojej bazie: ${Object.keys(libOf(uid)).length} pozycji (zapisano ${n} z tej gry).` });
    }
    case 'libPull': {
      const r = libPull(uid, g, Array.isArray(m.ids) ? m.ids.map(String) : null, false);
      save(); resnapGame(g);
      return send(ws, { op: 'libDone', msg: `Dodano z twojej bazy: ${r.added}. Ceny i ukrycie tego, co już było, zostały bez zmian.` });
    }
    case 'libPush': {
      const lid = libSave(uid, g, String(m.id));
      if (!lid) return fail(ws, 'Nie ma takiej pozycji.');
      const mine = Object.values(db.games).filter(x => x.gm === uid && !x.demo);
      for (const x of mine) { libPull(uid, x, [lid], true); resnapGame(x); }
      save();
      return send(ws, { op: 'libDone', msg: `„${libOf(uid)[lid].n}” – takie samo w ${mine.length} twoich kampaniach (ukrycie przed graczami zostało w każdej swoje).` });
    }
    case 'libDel': {
      const lib = libOf(uid); let n = 0;
      const gone = (Array.isArray(m.ids) ? m.ids : []).map(String).filter(id => lib[id]), keys = new Set(gone.map(id => ckey(lib[id])));
      for (const id of gone) { delete lib[id]; n++; }
      for (const d of Object.values(lib)) if (d.kit) d.kit = d.kit.filter(k => lib[k.id]);
      // w kampaniach zostają jako ich własne – inaczej następna zmiana wróciłaby je do bazy
      for (const x of gmGames(uid)) { let ch = false; for (const v of Object.values(x.colls.cat || {})) if (!v.loc && (gone.includes(v.lib) || keys.has(ckey(v)))) { v.loc = true; delete v.lib; ch = true; } if (ch) resnapGame(x); }
      save();
      return send(ws, { op: 'libDone', msg: `Usunięto ze wspólnej bazy: ${n}. W kampaniach zostają jako „tylko ta kampania”.` });
    }
    case 'glitchNow':
      return toGame(g, { op: 'glitch', seed: crypto.randomInt(1e9), power: 2 });
    case 'gameDelete': return deleteGame(g);
    case 'fileDel': {
      const id = str(m.id, 40), f = g.files?.[id];
      if (!f) return;
      delete g.files[id]; save();
      fs.promises.unlink(path.join(UP_DIR, g.id, id + '.' + f.ext)).catch(() => {});
      return toGm(g, { op: 'upd', coll: 'files', id, doc: null });
    }
    case 'memberAdd': {
      const f = findAccount(str(m.login, 254));
      if (!f) return fail(ws, 'Nie ma gracza o takim e-mailu ani nazwie.');
      if (isMember(g, f[0])) return fail(ws, 'Ten gracz już jest w grze.');
      g.members.push(f[0]); g.invites = (g.invites || []).filter(x => x !== f[0]); save();
      resnapGame(g); lobbyFor(f[0]); usersToGm(g);
      return;
    }
    case 'usersList': return send(ws, { op: 'users', game: g.id, users: usersFor(g) });
    case 'invite': {
      const u = String(m.user || '');
      if (!db.users[u] || db.users[u].ev === false || u === g.gm) return fail(ws, 'Nie ma takiego gracza.');
      if (isMember(g, u)) return fail(ws, 'Ten gracz już jest w grze.');
      g.invites = [...new Set([...(g.invites || []), u])].slice(-200); save();
      lobbyFor(u); usersToGm(g);
      for (const c of clients) if (c.uid === u) send(c, { op: 'note', msg: `Zaproszenie do gry „${g.name}” od ${db.users[g.gm]?.login || 'MG'} – znajdziesz je w lobby.` });
      return;
    }
    case 'inviteDel': {
      const u = String(m.user || '');
      g.invites = (g.invites || []).filter(x => x !== u); save();
      lobbyFor(u); usersToGm(g);
      return;
    }
    case 'memberDel': {
      const u = String(m.user || '');
      if (!g.members.includes(u)) return;
      g.members = g.members.filter(x => x !== u);
      unassign(c => c.game === g.id && c.owner === u);
      save();
      for (const c of clients) if (c.game === g.id && c.uid === u) kick(c, 'MG usunął cię z gry.');
      resnapGame(g); lobbyFor(u); usersToGm(g);
      return;
    }
    case 'charOwner': {
      // MG oddaje postać graczowi (np. przygotował ją sam) albo przenosi postać tej gry na innego gracza
      const cid = String(m.char || ''), c = db.chars[cid], to = String(m.user || '');
      if (!c) return fail(ws, 'Nie ma takiej postaci.');
      if (c.game ? c.game !== g.id : c.owner !== uid) return fail(ws, 'Możesz przekazać tylko swoją postać albo postać z tej gry.');
      if (!isMember(g, to)) return fail(ws, 'Ten gracz nie gra w tej grze.');
      if (c.owner === to) return;
      if (Object.values(db.chars).filter(x => x.owner === to).length >= SET().maxChars) return fail(ws, 'Ten gracz ma już limit postaci.');
      const was = c.owner;
      c.owner = to; save();
      broadcastChar(cid); resnapGame(g); lobbyFor(was); lobbyFor(to);
      for (const x of clients) if (x.uid === to && to !== uid) send(x, { op: 'note', msg: `MG przekazał ci postać: ${c.data?.name || 'bez imienia'}.` });
      return;
    }
    case 'assign': {
      const c = db.chars[String(m.char || '')];
      if (!c) return fail(ws, 'Nie ma takiej postaci.');
      if (!isMember(g, c.owner)) return fail(ws, 'Właściciel tej postaci nie jest graczem tej gry.');
      if (c.game && c.game !== g.id) return fail(ws, `Ta postać gra już w innej grze („${db.games[c.game]?.name || '?'}”).`);
      const grp = String(m.group || '');
      if (grp) {
        if (!g.colls.groups[grp]) return fail(ws, 'Nie ma takiej drużyny.');
        c.game = g.id; c.group = grp;
      } else { c.game = null; c.group = null; }
      save();
      resnapGame(g); lobbyFor(c.owner);
      return;
    }
  }
  fail(ws, 'Nieznana operacja.');
}

/* ---------------- demo strzelaniny: jednorazowa gra z kontami MG i dwojga graczy, znika po 2 godzinach ---------------- */
const DEMO_TTL = 2 * 3600e3;
function demoClean(force) {
  const now = Date.now();
  for (const g of Object.values(db.games)) {
    if (!g.demo || (!force && g.demo > now)) continue;
    const people = new Set([g.gm, ...g.members]);
    for (const [id, c] of Object.entries(db.chars)) if (c.game === g.id || people.has(c.owner)) delete db.chars[id];
    for (const [t, s] of Object.entries(db.sessions)) if (people.has(s.uid)) delete db.sessions[t];
    for (const u of people) if (db.users[u]?.demo) delete db.users[u];
    delete db.games[g.id];
    fs.promises.rm(path.join(UP_DIR, g.id), { recursive: true, force: true }).catch(() => {});
    for (const c of clients) if (people.has(c.uid)) c.terminate();
  }
  for (const [id, u] of Object.entries(db.users)) if (u.demo && u.demo < now) {
    delete db.users[id];
    for (const [t, s] of Object.entries(db.sessions)) if (s.uid === id) delete db.sessions[t];
  }
  save();
}
setInterval(() => demoClean(), 5 * 60000).unref();
const W_ = (n, k, d, c, r, rof, mag, extra = {}) => ({ n, k, d, c, r, rof, mag, a: mag, mags: k === 'gun' ? 2 : 0, am: 0, light: 0, sg: 0, ...(k === 'gun' ? { rel: 4, relM: 4 } : {}), wt: 1, ...extra });
function demoCreate() {
  const exp = Date.now() + DEMO_TTL, mk = login => { const id = rid(); db.users[id] = { login, demo: exp, created: Date.now() }; return id; };
  const gm = mk('MG (demo)'), p1 = mk('Ola (demo)'), p2 = mk('Bartek (demo)');
  const id = rid(), grp = rid();
  const g = db.games[id] = { id, name: 'Demo: zasadzka w Magazynie 7', gm, members: [p1, p2], created: Date.now(), demo: exp, fx: { glitch: false },
    colls: { groups: { [grp]: { name: 'Nocne Kruki', color: '#ff2a6d', day: '4', note: 'Demo strzelaniny', created: Date.now() } }, world: {}, chron: {} } };
  // pokaz jest dla każdego bez konta: tylko publiczny katalog z repozytorium, bez prywatnych pakietów (mapa miasta, katalog grupy)
  seedCatalog(g, catalogPacks().filter(pk => pk.key.startsWith('pub:')));
  const kira = rid(), vex = rid();
  db.chars[kira] = { owner: p1, game: id, group: grp, created: Date.now(), data: { name: 'Kira „Brzytwa”', role: 'Solo', color: '#ff2a6d',
    attr: { Cialo: 'B', Refleks: 'A', Umysl: 'C', Psyche: 'B' },
    skills: { Strzelanie: 'A', 'Walka Wręcz': 'B', Atletyka: 'C', Szybkość: 'C', Percepcja: 'C', Opanowanie: 'C', Wytrzymałość: 'D', Sprawność: 'C' },
    talents: [{ name: 'Zimna krew', lvl: 1, skill: 'Opanowanie' }],
    cyber: [{ name: 'Smart Weapon Interface – sprzęg broni smart', p: 2 }, { name: 'NightVision – wzmacniacz światła', p: 1 }], items: [], dmg: 0,
    cb: { sel: 0, ar: { h: 0, t: 2, a: 1, l: 0 }, w: [
      W_('Sowa SR – karabin smart', 'gun', 2, 3, 14, 3, 20, { rel: 2, relM: 3, wt: 4.5, smart: 1 }),
      W_('Ferrum H12 – ciężki pistolet', 'gun', 2, 3, 4, 2, 10, { light: 1, wt: 1.2 }),
      W_('Katana z kompozytu', 'melee', 2, 2, 0, 0, 0, { wt: 1.1 })] },
    stress: 1, cash: 4200, rep: 2, xp: 14, cufPen: 0, gear: '', notes: 'Postać pokazowa (demo).' } };
  db.chars[vex] = { owner: p2, game: id, group: grp, created: Date.now(), data: { name: 'Vex', role: 'Netrunner', color: '#05d9e8',
    attr: { Cialo: 'C', Refleks: 'B', Umysl: 'A', Psyche: 'B' },
    skills: { Technika: 'A', Wiedza: 'B', Sprawność: 'C', Charyzma: 'C', Percepcja: 'B', Strzelanie: 'C', Opanowanie: 'C' },
    talents: [{ name: 'Włamywacz', lvl: 2, skill: 'Technika' }], cyber: [{ name: 'Neuroport', p: 1 }], items: [], dmg: 0,
    cb: { sel: 0, ar: { h: 0, t: 1, a: 0, l: 0 }, w: [W_('Pistolet', 'gun', 1, 3, 4, 2, 12, { light: 1, rel: 4, relM: 4 })] },
    stress: 2, cash: 2600, rep: 1, xp: 8, cufPen: 0, gear: '', notes: 'Postać pokazowa (demo).' } };
  // mapa 24×16: ściana hali, kontenery (osłona), mgła nad dachem biura po prawej
  const Wd = 24, Hd = 16, cells = Array(Wd * Hd).fill('-'), fog = Array(Wd * Hd).fill('0'), at = (x, y, v) => { cells[y * Wd + x] = v; };
  for (let y = 0; y <= 4; y++) at(9, y, 'w');
  for (let y = 12; y < Hd; y++) at(9, y, 'w');
  for (const [x, y] of [[3, 7], [3, 8], [4, 10], [5, 10], [12, 7], [12, 8], [13, 10], [14, 10], [16, 5]]) at(x, y, 'p');
  for (let y = 0; y < Hd; y++) for (let x = 0; x <= 16; x++) fog[y * Wd + x] = '1';
  const T = `g/${grp}/toks`, tb = `g/${grp}/table`, npc = (name, x, y, tier, max, R, gun, cuf, w, ar) =>
    ({ name, x, y, color: '#6b6b8a', side: 'wróg', max, dmg: 0, tier, sk: { R, gun, melee: 'C', throw: 'C', cuf }, cb: { w, sel: 0, ar } });
  const tk = { kira: rid(), vex: rid(), s1: rid(), s2: rid(), s3: rid(), sn: rid() };
  g.colls[T] = {
    [tk.kira]: { char: kira, name: 'Kira', x: 3, y: 8, color: '#ff2a6d' },
    [tk.vex]: { char: vex, name: 'Vex', x: 4, y: 10, color: '#05d9e8' },
    [tk.s1]: npc('Szczur 1', 12, 7, 'typowy', 3, 'C', 'C', 'CD', [W_('Pistolet maszynowy', 'gun', 1, 3, 5, 5, 30, { light: 1, rel: 3, relM: 3 })], { h: 0, t: 1, a: 0, l: 0 }),
    [tk.s2]: npc('Szczur 2', 13, 10, 'typowy', 3, 'C', 'C', 'CD', [W_('Pistolet', 'gun', 1, 3, 4, 2, 12, { light: 1 })], { h: 0, t: 1, a: 0, l: 0 }),
    [tk.s3]: npc('Szczur 3', 15, 4, 'statysta', 2, 'D', 'D', 'D', [W_('Pistolet', 'gun', 1, 3, 4, 2, 12, { light: 1 })], { h: 0, t: 0, a: 0, l: 0 }),
    [tk.sn]: npc('Snajper', 21, 2, 'typowy', 4, 'B', 'B', 'CC', [W_('Karabin wyborowy', 'gun', 3, 2, 20, 1, 5, { rel: 5, relM: 5, wt: 5 })], { h: 1, t: 2, a: 0, l: 0 })
  };
  g.colls[tb] = {
    map: { cells: cells.join(''), fogc: fog.join(''), fog: true, w: Wd, h: Hd, cov: 2 },
    init: { list: [[tk.kira, 2], [tk.s1, 3], [tk.vex, 4], [tk.sn, 5], [tk.s2, 7], [tk.s3, 9]].map(([i, card]) => ({ id: i, card, alt: null, two: false })), cur: 0, round: 1, tally: {} }
  };
  g.colls.stash = { [rid()]: { kind: 'veh', name: 'Szara Furgonetka', type: 'Furgonetka', where: 'za kontenerami, 10 m od drużyny', desc: 'Stary dostawczak z podrobionymi blachami.',
    share: 'team', team: grp, allow: [], owner: p1, veh: { hp: 7, dmg: 0, ap: 1, as: 1, ar: 1, spd: 130, seats: 3, cap: 1200, zw: 'C', pz: 'D' },
    boxes: [{ id: 'bag', n: 'Bagażnik', owner: p1, lock: 0, items: [{ n: 'Granat odłamkowy', q: 2, note: 'rzucana', w: W_('Granat odłamkowy', 'throw', 3, 2, 3, 0, 1, { wt: 0.4 }) },
      { n: 'Apteczka', q: 1, note: '' }, { n: 'Magazynek do karabinu', q: 2, note: '' }] }] } };
  const sess = uid => { const t = crypto.randomBytes(32).toString('base64url'); db.sessions[t] = { uid, exp, demo: 1 }; return t; };
  const out = { game: id, toks: { gm: sess(gm), p1: sess(p1), p2: sess(p2) } };
  save();
  return out;
}

/* ---------------- WebSocket ---------------- */
const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });
server.on('upgrade', (req, sock, head) => {
  let ok = false;
  try {
    const u = new URL(req.url, 'http://x'), origin = req.headers.origin;
    ok = u.pathname === '/ws' && !!origin && new URL(origin).host === req.headers.host;
  } catch (e) { ok = false; }
  // demo: token sesji pokazowej w adresie (kilka kont w jednej przeglądarce, bez ruszania ciasteczka zalogowanego gracza)
  let user = null;
  if (ok) {
    const dt = new URL(req.url, 'http://x').searchParams.get('demo'), ds = dt && db.sessions[dt];
    if (dt) user = ds && ds.demo && ds.exp > Date.now() && db.users[ds.uid] ? { id: ds.uid, login: db.users[ds.uid].login, token: dt } : null;
    else user = sessionUser(req);
  }
  if (!user) { sock.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n'); return; }
  wss.handleUpgrade(req, sock, head, ws => {
    Object.assign(ws, { uid: user.id, token: user.token, game: null, alive: true });
    clients.add(ws);
    ws.on('pong', () => { ws.alive = true; });
    ws.on('close', () => clients.delete(ws));
    ws.on('message', raw => {
      let m;
      try { m = JSON.parse(raw); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;
      const d0 = dirty, g0 = db.games[m.game || ws.game];
      try { handle(ws, m); } catch (e) { console.error(e); fail(ws, 'Błąd serwera.'); }
      if (dirty !== d0) auditWs(ws, m, g0);
    });
  });
});
setInterval(() => {
  for (const ws of clients) {
    if (!db.sessions[ws.token] || !ws.alive) { ws.terminate(); continue; }
    ws.alive = false; ws.ping();
  }
}, 30000).unref();

// wycofane pakiety: pozycje znikają z katalogów gier i z baz sprzętu MG (raz). Plik zostaje w public/katalog/opcjonalne –
// MG może go przejrzeć i dodać ręcznie (Katalog → pakiety). Pozycje o nazwach z zestawu startowego zostają.
const RETIRED_PACKS = [{ key: 'pub:bron-i-pancerze.katalog.json', file: 'opcjonalne/bron-i-pancerze.katalog.json', id: 'bip',
  keep: ['Amunicja|Magazynek do pistoletu', 'Amunicja|Magazynek do pistoletu maszynowego', 'Amunicja|Magazynek do karabinu', 'Amunicja|Naboje do strzelby (6 szt.)',
    'Pancerz|Kurtka kevlarowa', 'Pancerz|Kamizelka kuloodporna', 'Pancerz|Hełm', 'Pancerz|Ciężki pancerz']  },
  // wymyślone dragi i leki: zastąpione pakietem z dokumentu medycznego grupy (medyczne-cpyze)
  { key: 'pub:dragi-i-leki.katalog.json', file: 'opcjonalne/dragi-i-leki.katalog.json', id: 'dragi', keep: [] }];
function retirePacks() {
  let gn = 0, un = 0;
  for (const rp of RETIRED_PACKS) {
    let items; try { items = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'katalog', rp.file), 'utf8')).items; } catch (e) { continue; }
    const keys = new Set(items.map(ckey).filter(k => !rp.keep.includes(k)));
    for (const g of Object.values(db.games)) {
      if (!g.catPacks?.[rp.key]) continue;
      delete g.catPacks[rp.key];
      const st = g.colls.cat || {};
      for (const [id, e] of Object.entries(st)) if (e.kind !== 'kit' && keys.has(ckey(e))) { delete st[id]; gn++; }
      for (const e of Object.values(st)) if (e.kind === 'kit' && Array.isArray(e.kit)) e.kit = e.kit.filter(x => st[x.id]);
    }
    if ((db.retired ??= []).includes(rp.id)) continue;
    db.retired.push(rp.id);
    for (const u of Object.values(db.users)) {
      for (const [id, e] of Object.entries(u.lib || {})) if (e.kind !== 'kit' && keys.has(ckey(e))) { delete u.lib[id]; un++; }
      for (const e of Object.values(u.lib || {})) if (e.kind === 'kit' && Array.isArray(e.kit)) e.kit = e.kit.filter(x => u.lib[x.id]);
    }
  }
  if (gn || un) { console.log(`Wycofane pakiety katalogu: usunięto ${gn} pozycji z gier i ${un} z baz sprzętu MG.`); save(); }
}
retirePacks();
// wycofane pojedyncze pozycje pakietów (nowa wersja dokumentu grupy ich nie ma): znikają z katalogów gier i baz sprzętu MG raz,
// tylko jeśli MG ich nie zmienił (ten sam efekt co w starej wersji pakietu)
const RETIRED_ITEMS = [{ id: 'zab-systemy-2026-12', items: [
    ["Systemy zabezpieczeń|Centralka – zabezpieczenie sprzętowe +1", "+1 zab. sprz. / +20% wyliczonej bazowej ceny centralki"],
    ["Systemy zabezpieczeń|Centralka – zabezpieczenie sprzętowe +2", "+2 zab. sprz. / +60% wyliczonej bazowej ceny centralki"],
    ["Systemy zabezpieczeń|Centralka – zabezpieczenie sprzętowe +3", "+3 zab. sprz. / +180% wyliczonej bazowej ceny centralki"],
    ["Systemy zabezpieczeń|Centralka – zabezpieczenie sprzętowe +4", "+4 zab. sprz. / +360% wyliczonej bazowej ceny centralki"],
    ["Systemy zabezpieczeń|Centralka – zabezpieczenie sprzętowe +5", "+5 zab. sprz. / +720% wyliczonej bazowej ceny centralki"],
    ["Systemy zabezpieczeń|Centralka – zabezpieczenie sprzętowe +6", "+6 zab. sprz. / +1440% wyliczonej bazowej ceny centralki"],
    ["Systemy zabezpieczeń|System sterujący / dozorujący – Mini AI", "+3 zab. sprz. +3 zab. sys. / Montaż 25 / +120% ceny centralki"],
    ["Systemy zabezpieczeń|Zabezpieczenie sprzętowe +2", "+2 zab. sprz. (kamera albo czujnik)"],
    ["Systemy zabezpieczeń|Zabezpieczenie sprzętowe +3", "+3 zab. sprz. (kamera albo czujnik)"]] }];
function retireItems() {
  let n = 0;
  const drop = (st, set) => { let k = 0; for (const [id, e] of Object.entries(st || {})) if (e.kind !== 'kit' && set.get(ckey(e)) === e.eff) { delete st[id]; k++; }
    if (k) for (const e of Object.values(st)) if (e.kind === 'kit' && Array.isArray(e.kit)) e.kit = e.kit.filter(x => st[x.id]); return k; };
  for (const ri of RETIRED_ITEMS) {
    const set = new Map(ri.items);
    for (const g of Object.values(db.games)) { if ((g.retired ??= []).includes(ri.id)) continue; g.retired.push(ri.id); n += drop(g.colls.cat, set); }
    if ((db.retired ??= []).includes(ri.id)) continue;
    db.retired.push(ri.id);
    for (const u of Object.values(db.users)) n += drop(u.lib, set);
  }
  if (n) { console.log(`Wycofane pozycje katalogu: usunięto ${n}.`); save(); }
}
retireItems();
{ const packs = catalogPacks(); for (const g of Object.values(db.games)) if (!g.demo) { seedCity(g); seedCatalog(g, packs); } libMigrate(); }
demoClean();
/* ---------------- administracja: właściciel, administratorzy, dziennik zmian, kopie bazy ---------------- */
// Właściciel serwera: konto z tym adresem (potwierdzonym listem albo przez Google). W kodzie jest tylko skrót SHA-256 adresu,
// nie sam adres. Kolejne adresy można dopisać w OWNER_EMAILS (po przecinku) w pliku środowiska serwera.
const shaHex = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const OWNER_HASHES = new Set(['f92b154b9ce6c5948f2de0535d50351a4ac4bbbbae5137360fd21ab71a74f567',
  ...String(process.env.OWNER_EMAILS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean).map(shaHex)]);
const ownerMail = e => !!e && OWNER_HASHES.has(shaHex(String(e).trim().toLowerCase()));
function roleOf(id) {
  const u = db.users[id];
  if (!u || u.demo || u.ev === false) return '';
  // adres z rejestracji liczy się tylko, gdy serwer potwierdza adresy listem; adres Google potwierdza Google
  if ((mailOn() && ownerMail(u.email)) || (u.google && ownerMail(u.googleEmail))) return 'owner';
  return db.admins?.[id] ? 'admin' : '';
}

const AUDIT = path.join(DATA_DIR, 'dziennik-zmian.jsonl'), AUDIT_OLD = AUDIT.replace(/\.jsonl$/, '.1.jsonl'), AUDIT_MAX = 20 * 1048576;
let auditSize = 0; try { auditSize = fs.statSync(AUDIT).size; } catch (e) { /* nowy plik */ }
function audit(e) {
  const line = JSON.stringify({ t: Date.now(), ...e }) + '\n';
  try {
    if (auditSize + line.length > AUDIT_MAX) { fs.renameSync(AUDIT, AUDIT_OLD); auditSize = 0; }
    fs.appendFileSync(AUDIT, line); auditSize += Buffer.byteLength(line);
  } catch (err) { console.error('Dziennik zmian:', err.message); }
}
const docName = d => d && typeof d === 'object' ? str(d.name ?? d.n ?? d.title ?? d.t ?? '', 60) : '';
function auditWs(ws, m, g0) {
  const g = db.games[m.game || ws.game] || g0 || (m.op === 'gameCreate' ? db.games[ws.created] : null);
  if (g && !g.demo) g.at = Date.now();
  if (db.users[ws.uid]?.demo || g?.demo) return;
  const e = { u: ws.uid, l: db.users[ws.uid]?.login || '?', a: str(m.op, 30) };
  if (g) Object.assign(e, { g: g.id, gn: g.name });
  if (m.coll) e.c = str(m.coll, 60);
  if (m.id) e.i = str(m.id, 60);
  const n = (m.coll === 'chars' ? docName(m.doc?.data || m.doc) || docName(db.chars[m.id]?.data) : docName(m.doc)) || str(m.name ?? m.login ?? '', 60);
  if (n) e.n = n;
  if (m.op === 'put' && m.doc) e.sz = JSON.stringify(m.doc).length;
  audit(e);
}
function auditHttp(req, p, d0, game) {
  if (dirty === d0 || p.startsWith('/api/admin/')) return;
  const uid = req.who || sessionUser(req)?.id, g = game && db.games[game];
  if (g) g.at = Date.now();
  audit({ u: uid || '', l: (uid && db.users[uid]?.login) || '', a: p.replace('/api/', ''), ip: ipOf(req), ...(g ? { g: g.id, gn: g.name } : {}) });
}
async function readAudit() {
  const out = [];
  for (const f of [AUDIT_OLD, AUDIT]) {
    let t; try { t = await fs.promises.readFile(f, 'utf8'); } catch (e) { continue; }
    for (const l of t.split('\n')) if (l) { try { out.push(JSON.parse(l)); } catch (e) { /* pomiń */ } }
  }
  return out;
}

const BK_DIR = path.join(DATA_DIR, 'kopie'), BK_KEEP = 30, BK_RE = /^db-[\w-]+\.json$/;
function backup(why) {
  flush();
  fs.mkdirSync(BK_DIR, { recursive: true });
  const name = `db-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}-${String(why).replace(/[^a-z-]/g, '').slice(0, 30) || 'kopia'}.json`;
  if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, path.join(BK_DIR, name));
  const all = backups();
  for (const b of all.slice(BK_KEEP)) fs.rmSync(path.join(BK_DIR, b.name), { force: true });
  return name;
}
function backups() {
  let l = []; try { l = fs.readdirSync(BK_DIR).filter(n => BK_RE.test(n)); } catch (e) { return []; }
  return l.map(name => { const s = fs.statSync(path.join(BK_DIR, name)); return { name, size: s.size, t: s.mtimeMs }; }).sort((a, b) => b.t - a.t);
}
function dirSize(d) {
  let n = 0;
  try { for (const e of fs.readdirSync(d, { withFileTypes: true })) n += e.isDirectory() ? dirSize(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size; } catch (e) { /* brak */ }
  return n;
}
const gameAt = g => g.at || Math.max(g.created || 0, ...Object.values(g.colls || {}).flatMap(c => Object.values(c).map(d => +d?.t || 0)));

function deleteGame(g) {
  const people = [g.gm, ...g.members, ...(g.invites || [])];
  unassign(c => c.game === g.id);
  delete db.games[g.id]; save();
  fs.promises.rm(path.join(UP_DIR, g.id), { recursive: true, force: true }).catch(e => console.error(e));
  for (const c of clients) if (c.game === g.id) kick(c, 'Gra została usunięta.');
  people.forEach(lobbyFor);
}
// usuwa konto; postacie grające w cudzych grach mogą przejść do MG tej gry
function deleteUser(id, charsToGm) {
  const touched = new Set();
  for (const [cid, c] of Object.entries(db.chars)) {
    if (c.owner !== id) continue;
    const g = c.game && db.games[c.game];
    if (charsToGm && g && g.gm !== id && db.users[g.gm]) c.owner = g.gm; else delete db.chars[cid];
    if (g) touched.add(g);
  }
  for (const g of Object.values(db.games)) {
    const n = g.members.length + (g.invites || []).length;
    g.members = g.members.filter(x => x !== id);
    if (g.invites) g.invites = g.invites.filter(x => x !== id);
    if (g.members.length + (g.invites || []).length !== n) touched.add(g);
  }
  for (const k of ['sessions', 'tokens']) for (const [t, x] of Object.entries(db[k])) if (x.uid === id) delete db[k][t];
  if (db.admins) delete db.admins[id];
  delete db.users[id];
  save();
  for (const ws of clients) if (ws.uid === id) ws.close(4001, 'konto');
  for (const g of touched) { resnapGame(g); [g.gm, ...g.members].forEach(lobbyFor); }
}
function logoutUser(id) {
  for (const [t, x] of Object.entries(db.sessions)) if (x.uid === id) delete db.sessions[t];
  save();
  for (const ws of clients) if (ws.uid === id) ws.close(4001, 'wylogowano');
}

function adminDownload(req, res, p) {
  const u = sessionUser(req), name = p.slice('/api/admin/kopia/'.length);
  if (!u || roleOf(u.id) !== 'owner') return json(req, res, 403, { error: 'Kopie bazy pobiera tylko właściciel serwera.' });
  if (!BK_RE.test(name) || !fs.existsSync(path.join(BK_DIR, name))) return json(req, res, 404, { error: 'Nie ma takiej kopii.' });
  audit({ u: u.id, l: u.login, a: 'admin:pobranie-kopii', n: name, ip: ipOf(req) });
  res.writeHead(200, { ...secHeaders(req), 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' });
  fs.createReadStream(path.join(BK_DIR, name)).pipe(res);
}

async function adminApi(req, res, p, u, b) {
  const role = roleOf(u.id);
  if (!role) return json(req, res, 403, { error: 'To wymaga uprawnień administratora.' });
  const owner = role === 'owner';
  const ok = (o = {}) => json(req, res, 200, { ok: true, ...o }), bad = (msg, code = 400) => json(req, res, code, { error: msg });
  const act = (a, x = {}) => audit({ u: u.id, l: u.login, a: 'admin:' + a, ip: ipOf(req), ...x });
  const users = Object.entries(db.users).filter(([, x]) => !x.demo), games = Object.values(db.games).filter(g => !g.demo);
  const login = id => db.users[id]?.login || '(usunięte konto)';
  switch (p.slice('/api/admin/'.length)) {
    case 'przeglad': {
      let dbSize = 0; try { dbSize = fs.statSync(DB_FILE).size; } catch (e) { /* jeszcze nie zapisano */ }
      const now = Date.now(), on = new Set([...clients].map(c => c.uid));
      return ok({ role, me: u.id, owner, mailOn: mailOn(), googleOn: googleOn(), settings: SET(),
        stats: { users: users.length, unverified: users.filter(([, x]) => x.ev === false).length, google: users.filter(([, x]) => x.google).length,
          admins: users.filter(([id]) => roleOf(id)).length, online: users.filter(([id]) => on.has(id)).length,
          active30: users.filter(([, x]) => now - (x.seen || 0) < 30 * 864e5).length,
          games: games.length, demo: Object.values(db.games).length - games.length, chars: Object.keys(db.chars).length,
          sessions: Object.values(db.sessions).filter(s => !s.demo && s.exp > now).length,
          dbSize, uploads: dirSize(UP_DIR), audit: auditSize + (fs.existsSync(AUDIT_OLD) ? fs.statSync(AUDIT_OLD).size : 0) },
        backups: backups() });
    }
    case 'konta': {
      const on = new Set([...clients].map(c => c.uid)), ch = {}, gm = {}, mem = {}, ses = {};
      for (const c of Object.values(db.chars)) ch[c.owner] = (ch[c.owner] || 0) + 1;
      for (const g of games) { gm[g.gm] = (gm[g.gm] || 0) + 1; for (const m of g.members) mem[m] = (mem[m] || 0) + 1; }
      for (const s of Object.values(db.sessions)) if (!s.demo && s.exp > Date.now()) ses[s.uid] = (ses[s.uid] || 0) + 1;
      return ok({ users: users.map(([id, x]) => ({ id, login: x.login, email: x.email || '', googleEmail: x.google ? x.googleEmail || '' : '',
        created: x.created || 0, seen: x.seen || 0, ev: x.ev !== false, role: roleOf(id), by: db.admins?.[id] ? login(db.admins[id].by) : '',
        chars: ch[id] || 0, gm: gm[id] || 0, member: mem[id] || 0, sessions: ses[id] || 0, lib: Object.keys(x.lib || {}).length, online: on.has(id) }))
        .sort((a, c) => a.login.localeCompare(c.login)) });
    }
    case 'gry': {
      return ok({ games: games.map(g => {
        const files = Object.values(g.files || {});
        return { id: g.id, name: g.name, gm: g.gm, gmLogin: login(g.gm), members: g.members.map(login), created: g.created || 0, at: gameAt(g),
          size: JSON.stringify(g).length, files: files.length, filesSize: dirSize(path.join(UP_DIR, g.id)),
          chars: Object.values(db.chars).filter(c => c.game === g.id).length, groups: Object.keys(g.colls.groups || {}).length };
      }).sort((a, c) => c.at - a.at) });
    }
    case 'podglad': {
      const id = str(b.id, 60);
      if (b.kind === 'user') {
        const x = db.users[id]; if (!x) return bad('Nie ma takiego konta.');
        const { hash, salt, ...rest } = x;
        return ok({ doc: { id, ...rest, hasPass: !!hash, role: roleOf(id), chars: Object.entries(db.chars).filter(([, c]) => c.owner === id).map(([cid, c]) => ({ id: cid, name: c.data?.name, game: c.game })),
          games: games.filter(g => isMember(g, id)).map(g => ({ id: g.id, name: g.name, gm: g.gm === id })) } });
      }
      if (b.kind === 'game') { const g = db.games[id]; return g ? ok({ doc: g }) : bad('Nie ma takiej gry.'); }
      if (b.kind === 'char') { const c = db.chars[id]; return c ? ok({ doc: { id, ...c, ownerLogin: login(c.owner) } }) : bad('Nie ma takiej postaci.'); }
      return bad('Zły rodzaj.');
    }
    case 'dziennik': {
      const all = await readAudit(), q = str(b.q, 80).toLowerCase(), fu = str(b.u, 60), fg = str(b.g, 60), fa = str(b.a, 40);
      const since = Date.now() - Math.max(1, Math.min(3650, +b.days || 30)) * 864e5;
      const hit = all.filter(e => e.t >= since && (!fu || e.u === fu) && (!fg || e.g === fg) && (!fa || e.a === fa || (fa === 'admin' && String(e.a).startsWith('admin:')))
        && (!q || JSON.stringify(e).toLowerCase().includes(q)));
      const count = key => Object.entries(hit.reduce((o, e) => { const k = key(e); if (k) o[k] = (o[k] || 0) + 1; return o; }, {})).sort((a, c) => c[1] - a[1]).slice(0, 15);
      const days = {}; for (const e of hit) { const d = new Date(e.t).toISOString().slice(0, 10); days[d] = (days[d] || 0) + 1; }
      const lim = Math.max(10, Math.min(2000, +b.limit || 300));
      return ok({ total: all.length, n: hit.length, list: hit.slice(-lim).reverse(),
        stats: { byUser: count(e => e.l), byAct: count(e => e.a), byGame: count(e => e.gn), byDay: Object.entries(days).sort() } });
    }
    case 'usun': {
      const uids = (Array.isArray(b.users) ? b.users : []).map(x => str(x, 60)).filter(id => db.users[id] && !db.users[id].demo);
      const gids = (Array.isArray(b.games) ? b.games : []).map(x => str(x, 60)).filter(id => db.games[id] && !db.games[id].demo);
      const ownGames = !!b.ownGames, skipped = [];
      if (!uids.length && !gids.length) return bad('Nic nie zaznaczono.');
      const kopia = backup('przed-usunieciem');
      let ng = 0, nu = 0;
      for (const id of gids) { const g = db.games[id]; if (!g) continue; act('usuniecie-gry', { g: id, gn: g.name, n: g.name }); deleteGame(g); ng++; }
      for (const id of uids) {
        const x = db.users[id]; if (!x) continue;
        const r = roleOf(id);
        if (id === u.id) { skipped.push({ login: x.login, why: 'nie usuwasz własnego konta' }); continue; }
        if (r === 'owner' || (r === 'admin' && !owner)) { skipped.push({ login: x.login, why: r === 'owner' ? 'właściciel serwera' : 'administrator – usuwa go tylko właściciel' }); continue; }
        const led = Object.values(db.games).filter(g => g.gm === id && !g.demo);
        if (led.length && !ownGames) { skipped.push({ login: x.login, why: 'prowadzi gry: ' + led.map(g => g.name).join(', ') + ' – usuń je albo przekaż innemu MG' }); continue; }
        for (const g of led) { act('usuniecie-gry', { g: g.id, gn: g.name, n: g.name }); deleteGame(g); ng++; }
        act('usuniecie-konta', { i: id, n: x.login });
        deleteUser(id, b.chars === 'gm'); nu++;
      }
      return ok({ users: nu, games: ng, skipped, kopia });
    }
    case 'przekaz-gre': {
      const g = db.games[str(b.id, 60)], to = str(b.to, 60);
      if (!g || g.demo) return bad('Nie ma takiej gry.');
      if (!db.users[to] || db.users[to].demo || db.users[to].ev === false) return bad('Nie ma takiego konta.');
      if (g.gm === to) return bad('To konto już prowadzi tę grę.');
      const old = g.gm;
      g.members = g.members.filter(x => x !== to);
      if (db.users[old] && !g.members.includes(old)) g.members.push(old);
      g.gm = to; save();
      act('przekazanie-gry', { g: g.id, gn: g.name, n: `${login(old)} → ${login(to)}` });
      resnapGame(g); [g.gm, ...g.members].forEach(lobbyFor);
      return ok();
    }
    case 'konto': {
      const id = str(b.id, 60), x = db.users[id];
      if (!x || x.demo) return bad('Nie ma takiego konta.');
      const r = roleOf(id);
      if (r === 'owner' && id !== u.id) return bad('Konta właściciela nie zmieniasz.');
      if (r === 'admin' && !owner && id !== u.id) return bad('Konto administratora zmienia tylko właściciel.');
      switch (b.do) {
        case 'wyloguj': logoutUser(id); act('wylogowanie', { i: id, n: x.login }); return ok();
        case 'potwierdz': delete x.ev; save(); act('potwierdzenie-adresu', { i: id, n: x.login }); return ok();
        case 'reset':
          if (!mailOn() || !x.email) return bad('Serwer nie wysyła e-maili albo konto nie ma adresu. Hasło ustawisz na serwerze: node tools/reset-password.js.');
          mailedAt.delete(id + 'reset'); mailLink(id, 'reset', x.email); act('link-resetu-hasla', { i: id, n: x.login }); return ok({ msg: 'Wysłano link do ustawienia hasła na ' + x.email });
        case 'admin': case 'odbierz': {
          if (!owner) return bad('Administratorów mianuje tylko właściciel serwera.', 403);
          if (r === 'owner') return bad('Właściciel ma pełne prawa zawsze.');
          if (x.ev === false) return bad('Najpierw konto musi mieć potwierdzony adres.');
          db.admins ??= {};
          if (b.do === 'admin') db.admins[id] = { by: u.id, t: Date.now() }; else delete db.admins[id];
          save(); act(b.do === 'admin' ? 'mianowanie-admina' : 'odebranie-admina', { i: id, n: x.login });
          lobbyFor(id);
          return ok();
        }
      }
      return bad('Nieznana operacja.');
    }
    case 'ustawienia': {
      const o = b.set || {}, cur = SET(), n = (v, lo, hi, d) => Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : d;
      const reg = ['open', 'code', 'closed'].includes(o.reg) ? o.reg : cur.reg, regCode = str(o.regCode ?? cur.regCode, 40);
      if (reg === 'code' && !regCode) return bad('Podaj kod zaproszenia albo wybierz inny tryb rejestracji.');
      db.settings = { reg, regCode, upMb: n(o.upMb, 1, 100, cur.upMb), gameMb: n(o.gameMb, 10, 5000, cur.gameMb), demo: o.demo === undefined ? cur.demo : !!o.demo,
        demoMax: n(o.demoMax, 1, 100, cur.demoMax), maxGames: n(o.maxGames, 1, 200, cur.maxGames), maxChars: n(o.maxChars, 1, 500, cur.maxChars), announce: str(o.announce ?? cur.announce, 1000) };
      save(); act('ustawienia', { n: Object.keys(db.settings).filter(k => JSON.stringify(db.settings[k]) !== JSON.stringify(cur[k])).join(', ') });
      return ok({ settings: SET() });
    }
    case 'porzadki': {
      // dry: tylko policz, co zostałoby usunięte
      const dry = !!b.dry, what = str(b.what, 20), now = Date.now();
      if (what === 'sesje') {
        let n = 0;
        for (const k of ['sessions', 'pending', 'tokens']) for (const [t, x] of Object.entries(db[k])) if (x.exp < now || !db.users[x.uid] && k !== 'pending') { n++; if (!dry) delete db[k][t]; }
        if (!dry && n) { save(); act('porzadki-sesje', { n: String(n) }); }
        return ok({ n, msg: `Wygasłe sesje i linki: ${n}.` });
      }
      if (what === 'pokazy') {
        const n = Object.values(db.games).filter(g => g.demo).length;
        if (!dry) { demoClean(true); save(); act('porzadki-pokazy', { n: String(n) }); }
        return ok({ n, msg: `Trwające pokazy (gry pokazowe): ${n}.` });
      }
      if (what === 'sieroty') {
        let chars = 0, refs = 0, adm = 0;
        for (const [id, c] of Object.entries(db.chars)) if (!db.users[c.owner]) { chars++; if (!dry) delete db.chars[id]; }
        for (const g of Object.values(db.games)) {
          const m = g.members.filter(x => db.users[x]), i = (g.invites || []).filter(x => db.users[x]);
          refs += g.members.length - m.length + (g.invites || []).length - i.length;
          if (!dry) { g.members = m; if (g.invites) g.invites = i; }
        }
        for (const id of Object.keys(db.admins || {})) if (!db.users[id]) { adm++; if (!dry) delete db.admins[id]; }
        for (const c of Object.values(db.chars)) if (c.game && !db.games[c.game]) { refs++; if (!dry) { c.game = null; c.group = null; } }
        const n = chars + refs + adm;
        if (!dry && n) { save(); act('porzadki-sieroty', { n: String(n) }); }
        return ok({ n, msg: `Postacie bez właściciela: ${chars}, odwołania do usuniętych kont i gier: ${refs}, admini bez konta: ${adm}.` });
      }
      if (what === 'pliki') {
        let n = 0, bytes = 0;
        let dirs = []; try { dirs = fs.readdirSync(UP_DIR, { withFileTypes: true }); } catch (e) { /* brak */ }
        for (const d of dirs) {
          const full = path.join(UP_DIR, d.name), g = db.games[d.name];
          if (!d.isDirectory()) continue;
          if (!g) { const s = dirSize(full); n++; bytes += s; if (!dry) fs.rmSync(full, { recursive: true, force: true }); continue; }
          const keep = new Set(Object.entries(g.files || {}).map(([id, f]) => id + '.' + f.ext));
          for (const f of fs.readdirSync(full)) {
            if (keep.has(f) || !/^[\w-]+\.\w+$/.test(f)) continue;
            const fp = path.join(full, f), st = fs.statSync(fp);
            if (!st.isFile() || now - st.mtimeMs < 3600e3) continue; // świeży plik może właśnie się zapisywać
            n++; bytes += st.size; if (!dry) fs.rmSync(fp, { force: true });
          }
        }
        if (!dry && n) act('porzadki-pliki', { n: `${n} (${Math.round(bytes / 1048576)} MB)` });
        return ok({ n, msg: `Pliki bez gry albo nieużywane: ${n} (${(bytes / 1048576).toFixed(1)} MB).` });
      }
      if (what === 'dziennik') {
        if (!owner) return bad('Dziennik zmian czyści tylko właściciel.', 403);
        if (!dry) { for (const f of [AUDIT, AUDIT_OLD]) fs.rmSync(f, { force: true }); auditSize = 0; act('wyczyszczenie-dziennika'); }
        return ok({ n: 1, msg: 'Dziennik zmian zostanie wyczyszczony.' });
      }
      return bad('Nieznane porządki.');
    }
    case 'kopia': {
      const name = backup('reczna'); act('kopia', { n: name });
      return ok({ name, backups: backups() });
    }
    case 'przywroc': {
      if (!owner) return bad('Bazę z kopii przywraca tylko właściciel.', 403);
      const name = str(b.name, 120);
      if (!BK_RE.test(name)) return bad('Zła nazwa kopii.');
      let data; try { data = JSON.parse(fs.readFileSync(path.join(BK_DIR, name), 'utf8')); } catch (e) { return bad('Nie mogę odczytać tej kopii.'); }
      if (!data || typeof data.users !== 'object' || typeof data.games !== 'object') return bad('To nie wygląda na kopię bazy.');
      const before = backup('przed-przywroceniem');
      for (const k of Object.keys(db)) delete db[k];
      Object.assign(db, { users: {}, sessions: {}, pending: {}, tokens: {}, chars: {}, games: {} }, data);
      flush();
      audit({ u: u.id, l: u.login, a: 'admin:przywrocenie-kopii', n: name, ip: ipOf(req) });
      setTimeout(() => { for (const ws of clients) ws.close(4002, 'przywrocono'); }, 100);
      return ok({ before });
    }
  }
  return bad('Nie ma takiej operacji.', 404);
}

server.listen(PORT, HOST, () => console.log(`Miasto Nocy VTT działa na http://${HOST}:${PORT}`));
