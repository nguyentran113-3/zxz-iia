import crypto from 'node:crypto';
import pg from 'pg';

const { Pool } = pg;
const pool = globalThis.__pool || (globalThis.__pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('localhost') ? false : { rejectUnauthorized: false }
}));

const rand = () => crypto.randomBytes(32).toString('hex');
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const now = () => Math.floor(Date.now() / 1000);

function hashPw(pw, salt, pepper) {
  const pre = crypto.createHmac('sha256', String(pepper || '')).update(String(pw)).digest();
  return crypto.pbkdf2Sync(pre, String(salt), 25000, 32, 'sha256').toString('hex');
}

function safeHttpsUrl(raw, max = 500) {
  const s = String(raw || '').trim().slice(0, max);
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

function renderMedia(link, videoUrl) {
  const parts = [];
  const v = safeHttpsUrl(videoUrl);
  if (v) {
    const yt = v.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/)?.[1];
    const vm = v.match(/^https:\/\/(?:player\.)?vimeo\.com\/(?:video\/)?(\d+)/)?.[1];
    if (yt) {
      parts.push(`<div class="media-wrap"><iframe src="https://www.youtube-nocookie.com/embed/${yt}" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen title="Video YouTube"></iframe></div>`);
    } else if (vm) {
      parts.push(`<div class="media-wrap"><iframe src="https://player.vimeo.com/video/${vm}" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen title="Video Vimeo"></iframe></div>`);
    } else {
      parts.push(`<div class="media-wrap"><video controls playsinline preload="metadata" src="${esc(v)}"></video></div>`);
    }
  }
  const l = safeHttpsUrl(link);
  if (l && l !== v) {
    parts.push(`<div class="box link-box"><span class="mu">Liên kết đính kèm</span><a href="${esc(l)}" rel="noopener noreferrer nofollow" target="_blank">${esc(l)}</a></div>`);
  }
  return parts.join('');
}

const HEAD = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self' https://challenges.cloudflare.com; style-src 'unsafe-inline'; img-src 'self' data: https:; media-src 'self' https: blob:; frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com https://player.vimeo.com; connect-src 'self' https:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000',
  'Cache-Control': 'no-store'
};

const CSS = `:root{color-scheme:light;--bg:#f2f4f9;--card:#fff;--tx:#151826;--mu:#656b82;--ln:#e2e6f0;--a:#4f46e5;--a2:#ec4899;--bad:#dc2626}
:root[data-theme=dark]{color-scheme:dark;--bg:#0e1018;--card:#171a26;--tx:#f1f3fa;--mu:#9ba1ba;--ln:#292e42;--a:#818cf8;--a2:#f472b6}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--tx);font:15.5px/1.6 system-ui,-apple-system,sans-serif;overflow-wrap:anywhere}
a{color:var(--a);text-decoration:none}
header{position:sticky;top:0;z-index:20;backdrop-filter:blur(12px);background:color-mix(in srgb,var(--card) 88%,transparent);border-bottom:1px solid var(--ln)}
.bar{max-width:740px;margin:auto;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.logo{font-weight:850;font-size:20px;letter-spacing:-.4px;color:var(--tx);display:flex;align-items:center;gap:8px}
.logo span{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:10px;background:linear-gradient(135deg,var(--a),var(--a2));color:#fff;font-size:14px}
nav{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
nav a,nav button{padding:6px 13px;border-radius:999px;font-weight:600;font-size:13.5px}
nav a{color:var(--tx)}nav a:hover{background:var(--bg)}
nav .hot,button.pri{background:linear-gradient(120deg,var(--a),var(--a2));color:#fff;border:0}
main{max-width:740px;margin:auto;padding:18px 16px 72px}
h1{font-size:24px;line-height:1.25;margin:4px 0 16px}h2{font-size:17px;margin:24px 0 10px}
.hero{border-radius:22px;padding:22px;color:#fff;background:linear-gradient(135deg,var(--a),var(--a2));margin-bottom:14px;box-shadow:0 12px 30px -14px rgba(79,70,229,.55)}
.hero b{font-size:22px;display:block;margin-bottom:4px}
.search-row{display:flex;gap:8px;margin-bottom:10px}
.tabs{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 16px}
.tabs a{padding:6px 14px;border-radius:999px;background:var(--card);border:1px solid var(--ln);font-size:13.5px;color:var(--tx)}
.tabs .on{background:var(--a);color:#fff;border-color:transparent}
input:not([type=checkbox]):not([type=hidden]),textarea{width:100%;font:inherit;color:var(--tx);background:var(--bg);border:1px solid var(--ln);border-radius:14px;padding:11px 14px}
textarea{resize:vertical}
button{font:600 13.5px system-ui,sans-serif;border:1px solid var(--ln);background:var(--card);color:var(--tx);border-radius:999px;padding:9px 16px;cursor:pointer;transition:transform .1s,opacity .15s}
button:active{transform:scale(.96)}button:disabled{opacity:.55;cursor:not-allowed}
:focus-visible{outline:3px solid var(--a2);outline-offset:2px}
.box,.card{background:var(--card);border:1px solid var(--ln);border-radius:18px}
.box{padding:18px;margin-bottom:14px}.box>p{margin:0 0 12px}
.card{display:block;overflow:hidden;margin-bottom:14px;color:var(--tx);transition:transform .14s,border-color .14s}
.card:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--a) 45%,var(--ln))}
.thumb,.cover{background:linear-gradient(135deg,var(--a),var(--a2)) center/cover;position:relative}
.thumb{height:165px}.info{padding:14px 16px}.info b{font-size:18px;line-height:1.35;display:block}
.meta-line{display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;font-size:13px;color:var(--mu)}
.badge{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;padding:2px 8px;border-radius:999px;background:var(--bg);border:1px solid var(--ln);color:var(--mu);margin-left:6px}
.cover{height:230px;border-radius:20px;display:flex;align-items:flex-end;overflow:hidden}
.cover h1{margin:0;width:100%;color:#fff;padding:44px 18px 16px;background:linear-gradient(transparent,#000c)}
.media-wrap{margin:12px 0;border-radius:18px;overflow:hidden;background:#000;border:1px solid var(--ln)}
.media-wrap iframe,.media-wrap video{display:block;width:100%;aspect-ratio:16/9;border:0;max-height:460px}
.link-box{display:flex;flex-direction:column;gap:4px}
img.post-img{max-width:100%;border-radius:14px;display:block;margin-top:10px}
.acts{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.acts form{display:inline}
.row{display:flex;gap:10px;align-items:center}
.av{width:40px;height:40px;flex:none;border-radius:50%;background:linear-gradient(135deg,var(--a),var(--a2));color:#fff;display:grid;place-items:center;font-weight:700;font-size:15px}
.mu{color:var(--mu);font-size:13px}
.notif-badge{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--bad);color:#fff;font-size:11px;font-weight:700;margin-left:4px}
.profile-head{display:flex;gap:14px;align-items:center;padding:20px;border-radius:20px;background:var(--card);border:1px solid var(--ln);margin-bottom:16px}
.profile-head .av{width:60px;height:60px;font-size:24px}
.stat-row{display:flex;gap:16px;margin-top:6px;font-size:13.5px;color:var(--mu);flex-wrap:wrap}
.notif-item{display:block;padding:14px 16px;border-radius:16px;background:var(--card);border:1px solid var(--ln);margin-bottom:10px;color:var(--tx)}
.notif-item.unread{border-color:var(--a);background:color-mix(in srgb,var(--a) 7%,var(--card))}
.chat-wrap{background:var(--card);border:1px solid var(--ln);border-radius:20px;padding:14px;display:flex;flex-direction:column;gap:10px}
.chat-list{display:flex;flex-direction:column;gap:10px;max-height:480px;overflow-y:auto;padding-right:4px}
.msg{display:flex;gap:8px;align-items:flex-end}
.msg.me{flex-direction:row-reverse}
.bubble{max-width:78%;padding:10px 14px;border-radius:18px;background:var(--bg);border:1px solid var(--ln);white-space:pre-wrap}
.msg.me .bubble{background:linear-gradient(135deg,var(--a),var(--a2));color:#fff;border:0}
.msg-meta{font-size:11.5px;color:var(--mu);margin-top:3px;display:flex;gap:6px;align-items:center}
.msg.me .msg-meta{justify-content:flex-end}
.msg-status{font-size:11px;color:var(--mu)}
.msg-del{background:none;border:0;padding:0 4px;font-size:11.5px;color:var(--mu)}
.composer{display:flex;gap:8px;align-items:flex-end;border-top:1px solid var(--ln);padding-top:10px}
.composer textarea{min-height:44px;max-height:130px;border-radius:18px;padding:10px 14px}
.toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:#11131d;color:#fff;padding:10px 16px;border-radius:999px;font-size:13.5px;z-index:50;box-shadow:0 10px 25px rgba(0,0,0,.35)}`;

const CLIENT_JS = `const R=document.documentElement;let t;try{t=localStorage.getItem('theme')}catch{}
R.dataset.theme=t||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
const toast=m=>{const d=document.createElement('div');d.className='toast';d.textContent=m;document.body.appendChild(d);setTimeout(()=>d.remove(),2400)};
document.addEventListener('DOMContentLoaded',()=>{
const mode=document.getElementById('mode');
if(mode)mode.onclick=()=>{const n=R.dataset.theme==='dark'?'light':'dark';R.dataset.theme=n;try{localStorage.setItem('theme',n)}catch{}};
document.querySelectorAll('form[data-confirm]').forEach(f=>f.onsubmit=()=>confirm(f.dataset.confirm||'Bạn chắc chắn chứ?'));
document.querySelectorAll('input[type=file][data-compress]').forEach(i=>i.onchange=async()=>{
const f=i.files[0];if(!f)return;const b=i.form.querySelector('button[type=submit],button:not([type=button])');if(b)b.disabled=true;
try{const m=await createImageBitmap(f);let w=1280,q=.82,o;
do{const s=Math.min(1,w/m.width),c=document.createElement('canvas');c.width=Math.max(1,m.width*s);c.height=Math.max(1,m.height*s);
c.getContext('2d').drawImage(m,0,0,c.width,c.height);o=await new Promise(r=>c.toBlob(r,'image/jpeg',q));w*=.85;q-=.05}while(o.size>300000&&w>320);
const d=new DataTransfer();d.items.add(new File([o],'a.jpg',{type:'image/jpeg'}));i.files=d.files;toast('Đã tối ưu ảnh & xóa EXIF');}
catch{toast('Ảnh không đọc được');i.value=''}if(b)b.disabled=false});
const cf=document.getElementById('messenger-form');
if(cf){const ta=cf.querySelector('textarea'),list=document.getElementById('chat-list'),cnt=document.getElementById('cm-count');
const send=async()=>{const text=ta.value.trim();if(!text)return;
const row=document.createElement('div');row.className='msg me';
row.innerHTML='<div><div class="bubble"></div><div class="msg-meta"><span class="msg-status">Đang gửi...</span></div></div>';
row.querySelector('.bubble').textContent=text;list.appendChild(row);list.scrollTop=list.scrollHeight;
ta.value='';ta.style.height='auto';
try{const r=await fetch(cf.action,{method:'POST',headers:{'X-Requested-With':'fetch','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({text})});
if(!r.ok)throw new Error();const j=await r.json();
row.querySelector('.msg-status').textContent='Đã gửi';
if(cnt)cnt.textContent=String((Number(cnt.textContent)||0)+1);
const del=document.createElement('form');del.method='post';del.action=cf.dataset.del;del.style.display='inline';
del.innerHTML='<input type="hidden" name="cid" value="'+j.id+'"><button class="msg-del" type="submit">Xóa</button>';
row.querySelector('.msg-meta').appendChild(del);}
catch{row.querySelector('.msg-status').textContent='Gửi lỗi · thử lại';toast('Không gửi được bình luận');}};
cf.onsubmit=e=>{e.preventDefault();send()};
ta.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}};
ta.oninput=()=>{ta.style.height='auto';ta.style.height=Math.min(130,ta.scrollHeight)+'px'}}
});`;

async function readBody(req, maxBytes = 900000) {
  const chunks = [];
  let total = 0;
  for await (const c of req) {
    total += c.length;
    if (total > maxBytes) throw new Error('BIG');
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

function parseFormUrlEncoded(buf) {
  const p = new URLSearchParams(buf.toString('utf8'));
  const obj = {};
  for (const [k, v] of p.entries()) obj[k] = v;
  return obj;
}

function parseMultipart(buf, contentType) {
  const m = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  const boundary = m?.[1] || m?.[2];
  const fields = {};
  const files = {};
  if (!boundary) return { fields, files };
  const sep = Buffer.from(`--${boundary}`);
  let pos = buf.indexOf(sep);
  while (pos !== -1) {
    pos += sep.length;
    if (buf.slice(pos, pos + 2).equals(Buffer.from('--'))) break;
    if (buf.slice(pos, pos + 2).equals(Buffer.from('\r\n'))) pos += 2;
    const headerEnd = buf.indexOf(Buffer.from('\r\n\r\n'), pos);
    if (headerEnd === -1) break;
    const headersText = buf.slice(pos, headerEnd).toString('utf8');
    let dataStart = headerEnd + 4;
    let nextPos = buf.indexOf(sep, dataStart);
    if (nextPos === -1) break;
    let dataEnd = nextPos;
    if (buf.slice(dataEnd - 2, dataEnd).equals(Buffer.from('\r\n'))) dataEnd -= 2;
    const partData = buf.slice(dataStart, dataEnd);
    const nameMatch = headersText.match(/name="([^"]+)"/i);
    const fileMatch = headersText.match(/filename="([^"]*)"/i);
    const typeMatch = headersText.match(/Content-Type:\s*([^\r\n]+)/i);
    if (nameMatch) {
      const k = nameMatch[1];
      if (fileMatch && fileMatch[1]) {
        files[k] = { filename: fileMatch[1], mime: typeMatch?.[1]?.trim() || 'application/octet-stream', data: partData };
      } else {
        fields[k] = partData.toString('utf8');
      }
    }
    pos = nextPos;
  }
  return { fields, files };
}

function validateJpeg(file) {
  if (!file || !file.data?.length) return null;
  const b = file.data;
  if (b.length > 320000 || b[0] !== 255 || b[1] !== 216 || b[2] !== 255) throw new Error('IMG');
  return b;
}

async function limit(key, max, sec) {
  const k = `${key}:${Math.floor(now() / sec)}`;
  const { rows } = await pool.query(
    'INSERT INTO hits(k,n,exp) VALUES($1,1,$2) ON CONFLICT(k) DO UPDATE SET n=hits.n+1 RETURNING n',
    [k, now() + sec]
  );
  return (rows[0]?.n ?? 1) <= max;
}

async function verifyTurnstile(token, ip) {
  if (!process.env.TURNSTILE_SECRET) return true;
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET, response: token || '', remoteip: ip })
  });
  const j = await r.json();
  return j.success === true;
}

const av = name => `<span class="av" aria-hidden="true">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
const stateBadge = s => s === 'ok' ? '' : s === 'no' ? '<span class="badge">Bị từ chối</span>' : '<span class="badge">Chờ duyệt</span>';
const btn = (action, label, cls = '') => `<form method="post" action="${action}"><button class="${cls}">${label}</button></form>`;

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, `https://${req.headers.host || 'localhost'}`);
    const p = url.pathname;
    const post = req.method === 'POST';
    const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || '0';

    const sendHtml = (status, html, cookie) => {
      res.statusCode = status;
      for (const [k, v] of Object.entries(HEAD)) res.setHeader(k, v);
      res.setHeader('Content-Type', 'text/html;charset=utf-8');
      if (cookie) res.setHeader('Set-Cookie', cookie);
      res.end(html);
    };
    const redirect = (to, cookie) => {
      res.statusCode = 303;
      for (const [k, v] of Object.entries(HEAD)) res.setHeader(k, v);
      res.setHeader('Location', to);
      if (cookie) res.setHeader('Set-Cookie', cookie);
      res.end();
    };

    if (p === '/app.js') {
      res.statusCode = 200;
      for (const [k, v] of Object.entries(HEAD)) res.setHeader(k, v);
      res.setHeader('Content-Type', 'text/javascript;charset=utf-8');
      return res.end(CLIENT_JS);
    }

    const tok = (req.headers.cookie || '').match(/(?:^|; )__Host-s=([a-f0-9]{64})/)?.[1];
    let u = null;
    if (tok) {
      const r = await pool.query(
        'SELECT u.id,u.name,u.role FROM sessions s JOIN users u ON u.id=s.uid WHERE s.token=$1 AND s.exp>$2 AND u.banned=0',
        [sha(tok), now()]
      );
      u = r.rows[0] || null;
    }
    const admin = u?.role === 'admin';
    const unread = u ? Number((await pool.query('SELECT COUNT(*)::int n FROM notifications WHERE uid=$1 AND read=0', [u.id])).rows[0]?.n || 0) : 0;

    const layout = (title, body, status = 200, bare = false) => {
      const badge = unread > 0 ? `<span class="notif-badge">${unread > 99 ? '99+' : unread}</span>` : '';
      const nav = u
        ? `<a href="/">Trang chủ</a><a href="/notifs">Thông báo${badge}</a><a href="/u/${encodeURIComponent(u.name)}">Hồ sơ</a><a class="hot" href="/new">+ Đăng bài</a>${admin ? '<a href="/admin">Duyệt</a>' : ''}<form method="post" action="/logout" style="display:inline"><button>Thoát</button></form>`
        : `<a href="/">Trang chủ</a><a href="/login">Đăng nhập</a><a class="hot" href="/register">Đăng ký</a>`;
      sendHtml(status, `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · 3Miền Talk</title><script src="/app.js"></script><style>${CSS}</style><header><div class="bar"><a class="logo" href="/"><span>3M</span>3Miền Talk</a><nav>${nav}<button id="mode" type="button" aria-label="Đổi sáng/tối">🌓</button></nav></div></header><main>${bare ? '' : `<h1>${esc(title)}</h1>`}${body}</main></html>`);
    };

    let fields = {};
    let files = {};
    if (post) {
      const origin = req.headers.origin;
      if (origin && origin !== url.origin) return layout('Từ chối', '<div class="box">Origin không hợp lệ.</div>', 403);
      if (!await limit('post:' + ip, 40, 60)) return layout('Quá nhanh', '<div class="box">Bạn thao tác quá nhanh.</div>', 429);
      const buf = await readBody(req, 900000);
      const ct = req.headers['content-type'] || '';
      if (ct.includes('multipart/form-data')) ({ fields, files } = parseMultipart(buf, ct));
      else fields = parseFormUrlEncoded(buf);
    }
    const val = (k, max) => String(fields[k] || '').trim().slice(0, max);

    if (p === '/register' || p === '/login') {
      const reg = p === '/register';
      if (!post) return layout(reg ? 'Đăng ký' : 'Đăng nhập', `<form class="box" method="post">
        <p><input name="name" placeholder="Tên (3-20 chữ, số, _)" required pattern="[A-Za-z0-9_]{3,20}"></p>
        <p><input name="pw" type="password" placeholder="Mật khẩu (từ 10 ký tự)" required minlength="10" maxlength="100"></p>
        ${reg ? '<p><label><input type="checkbox" required> Tôi cam kết tuân thủ quy tắc cộng đồng và không đăng nội dung vi phạm pháp luật</label></p>' : ''}
        <div class="cf-turnstile" data-sitekey="${esc(process.env.TURNSTILE_SITE || '')}"></div>
        <p><button class="pri" style="width:100%">${reg ? 'Tạo tài khoản' : 'Đăng nhập'}</button></p>
      </form><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>`);
      if (!await limit('auth:' + ip, 10, 600)) return layout('Giới hạn', '<div class="box">Thử quá nhiều lần, chờ 10 phút.</div>', 429);
      if (!await verifyTurnstile(fields['cf-turnstile-response'], ip)) return layout('Lỗi', '<div class="box">Captcha chưa đúng.</div>', 400);
      const name = val('name', 20).toLowerCase();
      const pw = String(fields.pw || '');
      if (!/^[a-z0-9_]{3,20}$/.test(name) || pw.length < 10 || pw.length > 100) return layout('Lỗi', '<div class="box">Tên hoặc mật khẩu không hợp lệ.</div>', 400);
      let uid;
      if (reg) {
        const salt = rand();
        const ins = await pool.query('INSERT INTO users(name,salt,hash) VALUES($1,$2,$3) ON CONFLICT(name) DO NOTHING RETURNING id', [name, salt, hashPw(pw, salt, process.env.PEPPER)]);
        if (!ins.rows[0]) return layout('Lỗi', '<div class="box">Tên này đã có người dùng.</div>', 409);
        uid = ins.rows[0].id;
      } else {
        if (!await limit('user:' + name, 10, 600)) return layout('Giới hạn', '<div class="box">Thử quá nhiều lần, chờ 10 phút.</div>', 429);
        const r = await pool.query('SELECT * FROM users WHERE name=$1', [name]);
        const row = r.rows[0];
        if (!row || row.banned || row.hash !== hashPw(pw, row.salt, process.env.PEPPER)) return layout('Lỗi', '<div class="box">Sai thông tin hoặc tài khoản bị khóa.</div>', 401);
        uid = row.id;
      }
      const t = rand();
      await pool.query('DELETE FROM sessions WHERE exp<$1', [now()]);
      await pool.query('INSERT INTO sessions(token,uid,exp) VALUES($1,$2,$3)', [sha(t), uid, now() + 604800]);
      return redirect('/', `__Host-s=${t}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800`);
    }

    if (p === '/logout' && post) {
      if (tok) await pool.query('DELETE FROM sessions WHERE token=$1', [sha(tok)]);
      return redirect('/', '__Host-s=; Path=/; Secure; HttpOnly; Max-Age=0');
    }

    if (p === '/') {
      const n = Math.max(1, parseInt(url.searchParams.get('page')) || 1);
      const find = (url.searchParams.get('q') || '').slice(0, 60);
      const sort = { likes: 'likes', views: 'views' }[url.searchParams.get('sort')] || 'id';
      const visClause = u ? "(p.status='ok' OR p.uid=$1)" : "p.status='ok'";
      const args = u ? [u.id, `%${find}%`, (n - 1) * 20] : [`%${find}%`, (n - 1) * 20];
      const { rows } = await pool.query(`SELECT p.id,p.title,p.views,p.status,p.video_url,
        (p.bg IS NOT NULL) hb,(p.pic IS NOT NULL) hp,u.name,
        (SELECT COUNT(*)::int FROM likes WHERE pid=p.id) likes,
        (SELECT COUNT(*)::int FROM comments WHERE pid=p.id) cms
        FROM posts p JOIN users u ON u.id=p.uid
        WHERE ${visClause} AND p.title ILIKE $${u ? 2 : 1}
        ORDER BY ${sort} DESC,p.id DESC LIMIT 20 OFFSET $${u ? 3 : 2}`, args);
      const hero = u
        ? `<div class="hero"><b>Chào ${esc(u.name)} 👋</b>Mở chủ đề mới, chia sẻ link/video chất lượng cao hoặc thảo luận ngay.</div>`
        : `<div class="hero"><b>3Miền Talk — Mở cho mọi người</b>Đọc bài công khai tự do. <a href="/login" style="color:#fff;text-decoration:underline">Đăng nhập</a> để đăng bài, thả tim và bình luận.</div>`;
      const top = `${hero}<form class="search-row" method="get" action="/"><input name="q" placeholder="🔍 Tìm chủ đề..." value="${esc(find)}"><button class="pri">Tìm</button></form>
        <div class="tabs">${[['id', 'Mới nhất'], ['likes', 'Nhiều tim'], ['views', 'Xem nhiều']].map(([k, l]) => `<a class="${k === sort ? 'on' : ''}" href="/?sort=${k}&q=${encodeURIComponent(find)}">${l}</a>`).join('')}</div>`;
      const cards = rows.map(x => `<a class="card" href="/p/${x.id}">
        <div class="thumb"${x.hb || x.hp ? ` style="background-image:url(/img/${x.id}/${x.hb ? 'bg' : 'pic'})"` : ''}></div>
        <div class="info"><div class="row">${av(x.name)}<div><b>${esc(x.title)}</b><div class="mu">${esc(x.name)}${stateBadge(x.status)}${x.video_url ? '<span class="badge">▶ Video</span>' : ''}</div></div></div>
        <div class="meta-line"><span>♥ ${x.likes}</span><span>💬 ${x.cms}</span><span>👁 ${x.views}</span></div></div></a>`).join('') || '<div class="box mu">Chưa có bài viết phù hợp.</div>';
      return layout('Trang chủ', top + cards + (rows.length === 20 ? `<p><a href="/?q=${encodeURIComponent(find)}&sort=${sort}&page=${n + 1}">Xem thêm →</a></p>` : ''));
    }

    if (p === '/notifs') {
      if (!u) return redirect('/login');
      if (post) {
        await pool.query('UPDATE notifications SET read=1 WHERE uid=$1', [u.id]);
        return redirect('/notifs');
      }
      const { rows } = await pool.query(
        `SELECT n.actor,n.pid,n.text,n.read,n.created_at,p.title
         FROM notifications n JOIN posts p ON p.id=n.pid
         WHERE n.uid=$1 ORDER BY n.id DESC LIMIT 50`,
        [u.id]
      );
      const items = rows.map(n => {
        const dt = new Date(Number(n.created_at) * 1000).toLocaleString('vi-VN');
        return `<a class="notif-item${n.read ? '' : ' unread'}" href="/p/${n.pid}">
          <div><b>${esc(n.actor)}</b> đã bình luận trong <b>${esc(n.title)}</b></div>
          <div class="mu" style="margin:4px 0">"${esc(n.text)}"</div>
          <div class="mu" style="font-size:12px">${dt}${n.read ? '' : ' · Mới'}</div>
        </a>`;
      }).join('') || '<div class="box mu">Bạn chưa có thông báo nào.</div>';
      const markBtn = unread > 0 ? `<form method="post" action="/notifs" style="margin-bottom:14px"><button class="pri">Đánh dấu tất cả đã đọc</button></form>` : '';
      return layout('Thông báo', markBtn + items);
    }

    const um = p.match(/^\/u\/([a-zA-Z0-9_]{3,20})$/);
    if (um) {
      const r = await pool.query('SELECT id,name,role,created_at FROM users WHERE name=$1 AND banned=0', [um[1].toLowerCase()]);
      const target = r.rows[0];
      if (!target) return layout('Không tìm thấy', '<div class="box">Người dùng không tồn tại hoặc đã bị khóa.</div>', 404);
      const isSelf = !!(u && u.id === target.id);
      const vis = (isSelf || admin) ? '1=1' : "status='ok'";
      const { rows: posts } = await pool.query(
        `SELECT id,title,views,status,video_url,(bg IS NOT NULL) hb,(pic IS NOT NULL) hp,
         (SELECT COUNT(*)::int FROM likes WHERE pid=posts.id) likes,
         (SELECT COUNT(*)::int FROM comments WHERE pid=posts.id) cms
         FROM posts WHERE uid=$1 AND ${vis} ORDER BY id DESC LIMIT 50`,
        [target.id]
      );
      const totalLikes = Number((await pool.query('SELECT COUNT(*)::int n FROM likes l JOIN posts p ON p.id=l.pid WHERE p.uid=$1', [target.id])).rows[0]?.n || 0);
      const totalCms = Number((await pool.query('SELECT COUNT(*)::int n FROM comments WHERE uid=$1', [target.id])).rows[0]?.n || 0);
      const joined = new Date(Number(target.created_at) * 1000).toLocaleDateString('vi-VN');
      const head = `<div class="profile-head">${av(target.name)}<div>
        <b style="font-size:20px">${esc(target.name)}</b>${target.role === 'admin' ? '<span class="badge">Admin</span>' : ''}
        <div class="stat-row"><span>${posts.length} bài viết</span><span>♥ ${totalLikes} tim nhận</span><span>💬 ${totalCms} bình luận</span></div>
        <div class="mu" style="margin-top:4px">Tham gia từ ${joined}</div>
      </div></div>`;
      const cards = posts.map(x => `<a class="card" href="/p/${x.id}">
        <div class="thumb"${x.hb || x.hp ? ` style="background-image:url(/img/${x.id}/${x.hb ? 'bg' : 'pic'})"` : ''}></div>
        <div class="info"><b>${esc(x.title)}${stateBadge(x.status)}${x.video_url ? '<span class="badge">▶ Video</span>' : ''}</b>
        <div class="meta-line"><span>♥ ${x.likes}</span><span>💬 ${x.cms}</span><span>👁 ${x.views}</span></div></div></a>`).join('') || '<div class="box mu">Chưa có bài viết nào.</div>';
      return layout(`Hồ sơ ${target.name}`, head + '<h2>Lịch sử bài đã đăng</h2>' + cards, 200, true);
    }

    if (!u && (p === '/new' || p === '/admin' || (post && /^\/p\/\d+\/\w+$/.test(p)))) {
      return redirect('/login');
    }

    if (p === '/new') {
      if (!post) return layout('Đăng bài', `<form class="box" method="post" enctype="multipart/form-data">
        <p><input name="title" placeholder="Tên chủ đề" required maxlength="120"></p>
        <p><textarea name="body" rows="5" maxlength="5000" placeholder="Nội dung thảo luận"></textarea></p>
        <p><input name="video_url" type="url" placeholder="Link video (YouTube, Vimeo, .mp4, .webm — giữ nguyên chất lượng)"></p>
        <p><input name="link" type="url" placeholder="Link tham khảo khác (https://)"></p>
        <p class="mu">Ảnh trong bài (tự nén & xóa EXIF trên máy bạn)</p>
        <p><input type="file" name="pic" accept="image/jpeg,image/png,image/webp" data-compress></p>
        <button class="pri" style="width:100%">Gửi admin duyệt</button>
      </form>`);
      const title = val('title', 120);
      const link = safeHttpsUrl(val('link', 500));
      const videoUrl = safeHttpsUrl(val('video_url', 500));
      if (!title || link === null || videoUrl === null) return layout('Lỗi', '<div class="box">Cần tên chủ đề; link và video phải là URL https:// hợp lệ.</div>', 400);
      if (!await limit('new:' + u.id, 6, 3600)) return layout('Giới hạn', '<div class="box">Tối đa 6 bài mỗi giờ.</div>', 429);
      const picBuf = validateJpeg(files.pic);
      const ins = await pool.query(
        'INSERT INTO posts(uid,title,body,link,video_url,pic) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',
        [u.id, title, val('body', 5000), link, videoUrl, picBuf]
      );
      return redirect('/p/' + ins.rows[0].id);
    }

    if (p === '/admin') {
      if (!admin) return layout('Cấm truy cập', '<div class="box">Chỉ quản trị viên.</div>', 403);
      const a = await pool.query("SELECT id,title FROM posts WHERE status='wait' ORDER BY id DESC LIMIT 50");
      const b = await pool.query('SELECT DISTINCT p.id,p.title FROM reports r JOIN posts p ON p.id=r.pid LIMIT 50');
      const list = rows => rows.map(x => `<div class="box"><a href="/p/${x.id}"><b>${esc(x.title)}</b></a></div>`).join('') || '<div class="box mu">Không có mục nào.</div>';
      return layout('Bảng duyệt bài', `<h2>Chờ duyệt (${a.rows.length})</h2>${list(a.rows)}<h2>Bị báo cáo (${b.rows.length})</h2>${list(b.rows)}`);
    }

    const pm = p.match(/^\/(p|img)\/(\d+)(?:\/(\w+))?$/);
    if (!pm) return layout('404', '<div class="box">Không tìm thấy trang.</div>', 404);
    const [, kind, id, act] = pm;
    const pr = await pool.query(
      `SELECT p.id,p.uid,p.title,p.body,p.link,p.video_url,p.status,p.views,
       (p.pic IS NOT NULL) hp,(p.bg IS NOT NULL) hb,u.name
       FROM posts p JOIN users u ON u.id=p.uid WHERE p.id=$1`,
      [id]
    );
    const x = pr.rows[0];
    const own = !!(u && x && x.uid === u.id);
    if (!x || (x.status !== 'ok' && !own && !admin)) return layout('404', '<div class="box">Bài không tồn tại hoặc đang chờ duyệt.</div>', 404);

    if (kind === 'img') {
      const col = act === 'bg' ? 'bg' : 'pic';
      const r = await pool.query(`SELECT ${col} d FROM posts WHERE id=$1`, [id]);
      const d = r.rows[0]?.d;
      if (!d) return layout('404', '<div class="box">Không có ảnh.</div>', 404);
      res.statusCode = 200;
      for (const [k, v] of Object.entries(HEAD)) res.setHeader(k, v);
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.end(Buffer.from(d));
    }

    if (post) {
      const isFetch = req.headers['x-requested-with'] === 'fetch';
      if (act === 'like') {
        const d = await pool.query('DELETE FROM likes WHERE pid=$1 AND uid=$2', [id, u.id]);
        if (!d.rowCount) await pool.query('INSERT INTO likes(pid,uid) VALUES($1,$2) ON CONFLICT DO NOTHING', [id, u.id]);
      } else if (act === 'comment') {
        const t = val('text', 1000);
        if (!t || x.status !== 'ok') return layout('Lỗi', '<div class="box">Không thể bình luận.</div>', 400);
        if (!await limit('cm:' + u.id, 12, 60)) return layout('Giới hạn', '<div class="box">Bình luận chậm lại một chút.</div>', 429);
        const ins = await pool.query('INSERT INTO comments(pid,uid,text) VALUES($1,$2,$3) RETURNING id', [id, u.id, t]);
        if (x.uid !== u.id) {
          await pool.query('INSERT INTO notifications(uid,actor,pid,text) VALUES($1,$2,$3,$4)', [x.uid, u.name, id, t.slice(0, 120)]);
        }
        if (isFetch) {
          res.statusCode = 200;
          for (const [k, v] of Object.entries(HEAD)) res.setHeader(k, v);
          res.setHeader('Content-Type', 'application/json;charset=utf-8');
          return res.end(JSON.stringify({ id: ins.rows[0].id }));
        }
      } else if (act === 'delcm') {
        await pool.query('DELETE FROM comments WHERE id=$1 AND pid=$2 AND (uid=$3 OR $4)', [val('cid', 12), id, u.id, admin ? 1 : 0]);
      } else if (act === 'report') {
        await pool.query('INSERT INTO reports(pid,uid) VALUES($1,$2) ON CONFLICT DO NOTHING', [id, u.id]);
      } else if (act === 'edit' && (own || admin)) {
        const title = val('title', 120);
        const link = safeHttpsUrl(val('link', 500));
        const videoUrl = safeHttpsUrl(val('video_url', 500));
        if (!title || link === null || videoUrl === null) return layout('Lỗi', '<div class="box">Dữ liệu sửa không hợp lệ.</div>', 400);
        const nextStatus = admin ? x.status : 'wait';
        await pool.query('UPDATE posts SET title=$1,body=$2,link=$3,video_url=$4,status=$5,updated_at=$6 WHERE id=$7', [title, val('body', 5000), link, videoUrl, nextStatus, now(), id]);
      } else if (act === 'cover' && own) {
        const b = validateJpeg(files.bg);
        if (b) await pool.query("UPDATE posts SET bg=$1,status='wait',updated_at=$2 WHERE id=$3", [b, now(), id]);
      } else if ((act === 'ok' || act === 'no') && admin) {
        await pool.query('UPDATE posts SET status=$1 WHERE id=$2', [act, id]);
        await pool.query('DELETE FROM reports WHERE pid=$1', [id]);
      } else if (act === 'delete' && (own || admin)) {
        await pool.query('DELETE FROM posts WHERE id=$1', [id]);
        return redirect('/');
      } else if (act === 'ban' && admin && !own) {
        await pool.query("UPDATE users SET banned=1 WHERE id=$1 AND role!='admin'", [x.uid]);
        await pool.query('DELETE FROM sessions WHERE uid=$1', [x.uid]);
      } else {
        return layout('Cấm truy cập', '<div class="box">Bạn không có quyền.</div>', 403);
      }
      return redirect('/p/' + id);
    }

    if (x.status === 'ok' && u) {
      const v = await pool.query('INSERT INTO views(pid,uid) VALUES($1,$2) ON CONFLICT DO NOTHING', [id, u.id]);
      if (v.rowCount) {
        await pool.query('UPDATE posts SET views=views+1 WHERE id=$1', [id]);
        x.views = Number(x.views) + 1;
      }
    }
    const likes = Number((await pool.query('SELECT COUNT(*)::int n FROM likes WHERE pid=$1', [id])).rows[0]?.n || 0);
    const cm = (await pool.query('SELECT c.id,c.uid,c.text,u.name FROM comments c JOIN users u ON u.id=c.uid WHERE c.pid=$1 ORDER BY c.id ASC LIMIT 200', [id])).rows;
    const a = `/p/${id}/`;

    const chatHtml = `<div class="chat-wrap">
      <div class="chat-list" id="chat-list">${cm.map(c => {
        const me = !!(u && c.uid === u.id);
        const canDel = !!(u && (me || admin));
        return `<div class="msg${me ? ' me' : ''}">
          ${me ? '' : av(c.name)}
          <div>
            <div class="bubble">${esc(c.text)}</div>
            <div class="msg-meta"><a href="/u/${esc(c.name)}" style="color:inherit">${esc(c.name)}</a>${canDel ? `<form method="post" action="${a}delcm" style="display:inline"><input type="hidden" name="cid" value="${c.id}"><button class="msg-del" type="submit">Xóa</button></form>` : ''}</div>
          </div>
        </div>`;
      }).join('') || '<div class="mu">Chưa có bình luận nào. Mở đầu cuộc trò chuyện nhé!</div>'}</div>
      ${u && x.status === 'ok'
        ? `<form class="composer" id="messenger-form" method="post" action="${a}comment" data-del="${a}delcm">
            <textarea name="text" rows="1" placeholder="Nhắn tin... (Enter để gửi, Shift+Enter xuống dòng)" required maxlength="1000"></textarea>
            <button class="pri" type="submit">Gửi</button>
          </form>`
        : `<div class="mu">${x.status !== 'ok' ? 'Bài cần được duyệt trước khi mở bình luận.' : '<a href="/login">Đăng nhập</a> để nhắn bình luận.'}</div>`}
    </div>`;

    return layout(x.title, `
      <p><a href="/">← Quay lại danh sách</a></p>
      <div class="cover"${x.hb ? ` style="background-image:url(/img/${id}/bg)"` : ''}><h1>${esc(x.title)}</h1></div>
      <div class="row" style="margin:14px 0">${av(x.name)}<div><a href="/u/${esc(x.name)}"><b>${esc(x.name)}</b></a><div class="mu">${x.views} lượt xem${stateBadge(x.status)}</div></div></div>
      ${(x.body || x.hp) ? `<div class="box">${x.body ? `<p style="white-space:pre-wrap">${esc(x.body)}</p>` : ''}${x.hp ? `<img class="post-img" src="/img/${id}/pic" alt="Ảnh bài viết">` : ''}</div>` : ''}
      ${renderMedia(x.link, x.video_url)}
      <div class="acts">${u ? `${btn(a + 'like', `♥ ${likes} Tim`)}${btn(a + 'report', 'Báo cáo')}${own || admin ? `<form method="post" action="${a}delete" data-confirm="Xóa vĩnh viễn bài này?"><button>Xóa bài</button></form>` : ''}` : `<a href="/login"><button type="button">♥ ${likes} · Đăng nhập để tương tác</button></a>`}</div>
      ${admin ? `<div class="box"><b>Quản trị</b><div class="acts">${btn(a + 'ok', '✅ Duyệt', 'pri') + btn(a + 'no', 'Từ chối') + `<form method="post" action="${a}ban" data-confirm="Khóa tài khoản người đăng?"><button>Khóa người đăng</button></form>`}</div></div>` : ''}
      ${own || admin ? `<details class="box"><summary style="cursor:pointer;font-weight:700">Chỉnh sửa bài viết</summary>
        <form method="post" action="${a}edit" style="margin-top:12px">
          <p><input name="title" value="${esc(x.title)}" required maxlength="120"></p>
          <p><textarea name="body" rows="4" maxlength="5000">${esc(x.body)}</textarea></p>
          <p><input name="video_url" value="${esc(x.video_url)}" placeholder="Link video (https://)"></p>
          <p><input name="link" value="${esc(x.link)}" placeholder="Link tham khảo (https://)"></p>
          <button class="pri">Lưu thay đổi</button>
        </form></details>` : ''}
      ${own ? `<form class="box" method="post" action="${a}cover" enctype="multipart/form-data">
        <p><b>Đổi ảnh nền</b> <span class="mu">(sẽ duyệt lại)</span></p>
        <p><input type="file" name="bg" accept="image/jpeg,image/png,image/webp" data-compress required></p>
        <button>Lưu ảnh nền</button></form>` : ''}
      <h2>💬 Bình luận (<span id="cm-count">${cm.length}</span>)</h2>
      ${chatHtml}
    `, 200, true);
  } catch (e) {
    if (e?.message === 'IMG') {
      res.statusCode = 400;
      return res.end('Ảnh không hợp lệ hoặc quá lớn (chỉ nhận JPEG đã nén <= 320KB).');
    }
    if (e?.message === 'BIG') {
      res.statusCode = 413;
      return res.end('Dữ liệu gửi lên quá lớn.');
    }
    console.error(e);
    res.statusCode = 500;
    res.end('Lỗi máy chủ, hãy thử lại.');
  }
}
