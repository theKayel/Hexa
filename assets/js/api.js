/* Thin API client with timeout + readable errors. */
(function(){
  const base = (window.HEXA_CONFIG.apiBase || '').replace(/\/+$/, '');
  async function req(path, opts){
    opts = opts || {};
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeout || 25000);
    try {
      const r = await fetch(base + path, {
        method: opts.method || 'GET',
        headers: opts.headers || {},
        body: opts.body,
        signal: ctrl.signal,
        mode: 'cors'
      });
      const ct = r.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await r.json() : await r.text();
      if (!r.ok) {
        const err = new Error((data && data.error) || ('HTTP ' + r.status));
        err.status = r.status; err.data = data; throw err;
      }
      return data;
    } finally { clearTimeout(timer); }
  }
  window.API = {
    base,
    get: (p, o) => req(p, o),
    post: (p, body, o) => req(p, Object.assign({ method:'POST', body: JSON.stringify(body), headers:{ 'Content-Type':'application/json' } }, o || {})),
    postForm: (p, form, o) => req(p, Object.assign({ method:'POST', body: form }, o || {})),
    async settings(force){
      const key = 'hexa_settings';
      if (!force){
        try { const c = JSON.parse(sessionStorage.getItem(key) || 'null');
              if (c && Date.now() - c.at < 300000) return c.v; } catch(e){}
      }
      try {
        const v = await req('/api/config', { timeout: 8000 });
        sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), v }));
        return v;
      } catch(e){ return { vodafone:'', instapay:'', whatsapp:'', email: window.HEXA_CONFIG.contactEmail, ready:false }; }
    }
  };
  window.uuid = function(){
    if (crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random()*16|0, v = c === 'x' ? r : (r & 0x3 | 0x8); return v.toString(16);
    });
  };
})();
