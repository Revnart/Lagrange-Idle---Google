/* Google sign-in (OAuth device flow) and a save file in the app's private Drive folder.
   HTTP goes through the Android bridge `Native`; in a plain browser cloud save is unavailable. */
const CLOUD_KEY = 'starfarer.cloud.v1';
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FILE = 'starfarer-save.json';

const Cloud = (() => {
  let c = {};
  try { c = JSON.parse(localStorage.getItem(CLOUD_KEY)) || {}; } catch (e) {}
  const keep = () => { try { localStorage.setItem(CLOUD_KEY, JSON.stringify(c)); } catch (e) {} };
  let access = null, expires = 0, pending = null, timer = null, busy = false, seq = 0;
  const waiting = {};
  const st = {status:'', conflict:null, checked:false};
  let hooks = {read:() => null, write:() => {}, changed:() => {}};

  const native = () => window.Native;
  const creds = () => ({id: GOOGLE_CLIENT.id || c.id, secret: GOOGLE_CLIENT.secret || c.secret});
  window.nativeHttp = (id, status, body) => { const f = waiting[id]; delete waiting[id]; if (f) f({status, body}); };
  function http(method, url, headers, body) {
    return new Promise((res, rej) => {
      const id = ++seq; waiting[id] = r => r.status ? res(r) : rej(new Error('No connection'));
      native().http(id, method, url, JSON.stringify(headers || {}), body || '');
    });
  }
  const form = o => Object.entries(o).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  const post = (url, o) => http('POST', url, {'Content-Type':'application/x-www-form-urlencoded'}, form(o));
  const set = msg => { st.status = msg; hooks.changed(); };

  function tokens(t) {
    access = t.access_token; expires = Date.now() + (t.expires_in - 60) * 1000;
    if (t.refresh_token) c.refresh = t.refresh_token;
    if (t.id_token) try { c.email = JSON.parse(atob(t.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email; } catch (e) {}
    keep();
  }
  async function token() {
    if (access && Date.now() < expires) return access;
    const k = creds();
    const r = await post('https://oauth2.googleapis.com/token', {client_id:k.id, client_secret:k.secret, refresh_token:c.refresh, grant_type:'refresh_token'});
    if (r.status !== 200) {
      if (/invalid_grant/.test(r.body)) { delete c.refresh; keep(); throw new Error('Google sign-in expired. Sign in again.'); }
      throw new Error('Google refused the request (' + r.status + ')');
    }
    tokens(JSON.parse(r.body)); return access;
  }
  async function api(method, url, headers, body) {
    const r = await http(method, url, {...headers, Authorization:'Bearer ' + await token()}, body);
    if (r.status === 401) access = null;
    if (r.status >= 300) {
      throw new Error(/accessNotConfigured|SERVICE_DISABLED/.test(r.body) ? 'Enable the Google Drive API in your Cloud project' : 'Drive error ' + r.status);
    }
    return r.body;
  }
  const find = async () => {
    const q = encodeURIComponent("name='" + FILE + "'");
    const list = JSON.parse(await api('GET', `${DRIVE}?spaces=appDataFolder&q=${q}&orderBy=modifiedTime%20desc&fields=files(id,modifiedTime)`)).files;
    return list[0] || null;
  };

  /* Compare with the cloud; never overwrite another device's progress without asking. */
  async function sync() {
    if (busy || st.conflict || !c.refresh || !native()) return;
    busy = true;
    try {
      const file = await find();
      if (file && file.modifiedTime !== c.seen) {
        const data = JSON.parse(await api('GET', `${DRIVE}/${file.id}?alt=media`));
        st.conflict = {data, file}; set('Choose which save to keep'); return;
      }
      await upload(file);
    } catch (e) { set(e.message); } finally { busy = false; }
  }
  async function upload(file) {
    const body = JSON.stringify(hooks.read());
    let out;
    if (file) out = await api('POST', `${UPLOAD}/${file.id}?uploadType=media&fields=modifiedTime`, {'Content-Type':'application/json', 'X-HTTP-Method-Override':'PATCH'}, body);
    else {
      const b = 'starfarer-boundary';
      const multi = `--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify({name:FILE, parents:['appDataFolder']})}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
      out = await api('POST', `${UPLOAD}?uploadType=multipart&fields=modifiedTime`, {'Content-Type':'multipart/related; boundary=' + b}, multi);
    }
    c.seen = JSON.parse(out).modifiedTime; c.at = Date.now(); keep(); set('Saved to Google Drive');
  }
  async function resolve(useCloud) {
    const k = st.conflict; if (!k) return;
    st.conflict = null; c.seen = k.file.modifiedTime; keep();
    if (useCloud) { hooks.write(k.data); c.at = Date.now(); keep(); set('Loaded your cloud save'); }
    else await sync();
  }

  async function poll() {
    clearTimeout(timer);
    const p = pending; if (!p) return;
    if (Date.now() > p.until) { pending = null; return set('Code expired. Try again.'); }
    try {
      const k = creds();
      const r = await post('https://oauth2.googleapis.com/token', {client_id:k.id, client_secret:k.secret, device_code:p.device, grant_type:'urn:ietf:params:oauth:grant-type:device_code'});
      if (pending !== p) return;
      const d = JSON.parse(r.body);
      if (r.status === 200) { pending = null; tokens(d); delete c.seen; keep(); set('Signed in'); return sync(); }
      if (d.error === 'slow_down') p.every += 5000;
      else if (d.error !== 'authorization_pending') { pending = null; return set('Sign-in failed: ' + (d.error_description || d.error)); }
    } catch (e) { st.status = e.message; }
    timer = setTimeout(poll, p.every);
  }
  async function signIn() {
    if (!native()) return set('Cloud save works in the Android app only');
    try {
      set('Contacting Google…');
      const r = await post('https://oauth2.googleapis.com/device/code', {client_id:creds().id, scope:'email https://www.googleapis.com/auth/drive.appdata'});
      const d = JSON.parse(r.body);
      if (r.status !== 200) return set('Google rejected the client ID: ' + (d.error_description || d.error || r.status));
      pending = {device:d.device_code, code:d.user_code, url:d.verification_url, every:(d.interval || 5) * 1000, until:Date.now() + d.expires_in * 1000};
      set('Waiting for you to approve…'); timer = setTimeout(poll, pending.every);
    } catch (e) { set(e.message); }
  }
  return {
    st, sync, signIn, resolve, poll,
    init:h => { hooks = h; },
    forget() { delete c.seen; keep(); },   // local progress was replaced: ask before overwriting Drive
    get pending() { return pending; }, get email() { return c.email; }, get at() { return c.at; },
    get available() { return !!native(); },
    get configured() { return !!(creds().id && creds().secret); },
    get signedIn() { return !!c.refresh; },
    openPage() { if (pending) { native().copy(pending.code); native().open(pending.url); } },
    configure(id, secret) { c.id = id; c.secret = secret; keep(); set(''); },
    cancel() { pending = null; clearTimeout(timer); set(''); },
    signOut() { const t = c.refresh; c = {id:c.id, secret:c.secret}; access = null; st.conflict = null; keep(); set('Signed out');
      if (t && native()) post('https://oauth2.googleapis.com/revoke', {token:t}).catch(() => {}); }
  };
})();
