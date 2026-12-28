// Cần: D1 binding DB; secrets PEPPER, TURNSTILE_SECRET; var TURNSTILE_SITE
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const rand = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const now = () => Math.floor(Date.now() / 1000);

async function hashPw(pw, salt, pepper) {
  const hk = await crypto.subtle.importKey('raw', enc.encode(pepper), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const pre = await crypto.subtle.sign('HMAC', hk, enc.encode(pw));
  const k = await crypto.subtle.importKey('raw', pre, 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 25000 }, k, 256));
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
const go = (to, cookie) => new Response(null, { status: 303, headers: { ...HEAD, Location: to, ...(cookie && { 'Set-Cookie': cookie }) } });

const CSS = `:root{color-scheme:light;--bg:#f2f4f9;--card:#fff;--tx:#151826;--mu:#656b82;--ln:#e2e6f0;--a:#4f46e5;--a2:#ec4899;--ok:#16a34a;--bad:#dc2626}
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
input:not([type=checkbox]):not([type=hidden]),textarea,select{width:100%;font:inherit;color:var(--tx);background:var(--bg);border:1px solid var(--ln);border-radius:14px;padding:11px 14px}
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

function page(u, title, body, status = 200, bare = false, unread = 0) {
  const badge = unread > 0 ? `<span class="notif-badge">${unread > 99 ? '99+' : unread}</span>` : '';
  const nav = u
    ? `<a href="/">Trang chủ</a><a href="/notifs">Thông báo${badge}</a><a href="/u/${encodeURIComponent(u.name)}">Hồ sơ</a><a class="hot" href="/new">+ Đăng bài</a>${u.role === 'admin' ? '<a href="/admin">Duyệt</a>' : ''}<form method="post" action="/logout" style="display:inline"><button>Thoát</button></form>`
    : `<a href="/">Trang chủ</a><a href="/login">Đăng nhập</a><a class="hot" href="/register">Đăng ký</a>`;
  return new Response(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · 3Miền Talk</title><script src="/app.js"></script>
<style>${CSS}</style><header><div class="bar"><a class="logo" href="/"><span>3M</span>3Miền Talk</a><nav>${nav}<button id="mode" type="button" aria-label="Đổi sáng/tối">🌓</button></nav></div></header>
<main>${bare ? '' : `<h1>${esc(title)}</h1>`}${body}</main></html>`, { status, headers: { ...HEAD, 'Content-Type': 'text/html;charset=utf-8' } });
}
const fail = (u, msg, s = 400, unread = 0) => page(u, 'Không thực hiện được', `<div class="box"><p>${esc(msg)}</p><p><a href="/">← Về trang chủ</a></p></div>`, s, false, unread);
const stateBadge = s => s === 'ok' ? '' : s === 'no' ? '<span class="badge">Bị từ chối</span>' : '<span class="badge">Chờ duyệt</span>';
const av = name => `<span class="av" aria-hidden="true">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
const btn = (action, label, cls = '') => `<form method="post" action="${action}"><button class="${cls}">${label}</button></form>`;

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
try{const fd=new URLSearchParams({text});const r=await fetch(cf.action,{method:'POST',headers:{'X-Requested-With':'fetch','Content-Type':'application/x-www-form-urlencoded'},body:fd});
if(!r.ok)throw new Error(await r.text());const j=await r.json();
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

async function limit(db, key, max, sec) {
  const k = `${key}:${Math.floor(now() / sec)}`;
  const r = await db.prepare('INSERT INTO hits(k,n,exp) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n').bind(k, now() + sec).first();
  return (r?.n ?? 1) <= max;
}
async function image(f) {
  if (!f || typeof f === 'string' || !f.size) return null;
  const b = await f.arrayBuffer(), h = new Uint8Array(b);
  if (b.byteLength > 320000 || h[0] !== 255 || h[1] !== 216 || h[2] !== 255) throw new Error('img');
  return b;
}
async function captcha(env, token, ip) {
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token || '', remoteip: ip })
  });
  return (await r.json()).success === true;
}

export default {
  async fetch(req, env) {
    try { return await route(req, env); }
    catch (e) {
      if (e.message === 'img') return fail(null, 'Ảnh không hợp lệ hoặc quá lớn (chỉ nhận JPEG đã nén).');
      console.error(e);
      return fail(null, 'Lỗi máy chủ, hãy thử lại.', 500);
    }
  }
};

async function route(req, env) {
  const url = new URL(req.url), p = url.pathname, db = env.DB, post = req.method === 'POST';
  const ip = req.headers.get('CF-Connecting-IP') || '0';
  const q = (sql, ...a) => db.prepare(sql).bind(...a);
  if (p === '/app.js') return new Response(CLIENT_JS, { headers: { ...HEAD, 'Content-Type': 'text/javascript;charset=utf-8' } });

  const tok = (req.headers.get('Cookie') || '').match(/(?:^|; )__Host-s=([a-f0-9]{64})/)?.[1];
  const u = tok ? await q('SELECT u.id,u.name,u.role FROM sessions s JOIN users u ON u.id=s.uid WHERE s.token=? AND s.exp>? AND u.banned=0', await sha(tok), now()).first() : null;
  const unread = u ? ((await q('SELECT COUNT(*) n FROM notifications WHERE uid=? AND read=0', u.id).first())?.n || 0) : 0;
  const render = (t, b, s = 200, bare = false) => page(u, t, b, s, bare, unread);
  const err = (msg, s = 400) => fail(u, msg, s, unread);

  let f;
  if (post) {
    if (req.headers.get('Origin') !== url.origin) return err('Yêu cầu bị từ chối.', 403);
    const len = Number(req.headers.get('Content-Length') || 0);
    if (len > 800000) return err('Dữ liệu quá lớn.', 413);
    if (!await limit(db, 'post:' + ip, 40, 60)) return err('Bạn thao tác quá nhanh.', 429);
    f = await req.formData();
  }
  const val = (k, max) => String(f.get(k) || '').trim().slice(0, max);

  if (p === '/register' || p === '/login') {
    const reg = p === '/register';
    if (!post) return render(reg ? 'Đăng ký' : 'Đăng nhập', `<form class="box" method="post">
      <p><input name="name" placeholder="Tên (3-20 chữ, số, _)" required pattern="[A-Za-z0-9_]{3,20}"></p>
      <p><input name="pw" type="password" placeholder="Mật khẩu (từ 10 ký tự)" required minlength="10" maxlength="100"></p>
      ${reg ? '<p><label><input type="checkbox" required> Tôi cam kết tuân thủ quy tắc cộng đồng và không đăng nội dung vi phạm pháp luật</label></p>' : ''}
      <div class="cf-turnstile" data-sitekey="${esc(env.TURNSTILE_SITE)}"></div>
      <p><button class="pri" style="width:100%">${reg ? 'Tạo tài khoản' : 'Đăng nhập'}</button></p>
    </form><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>`);
    if (!await limit(db, 'auth:' + ip, 10, 600)) return err('Thử quá nhiều lần, chờ 10 phút.', 429);
    if (!await captcha(env, f.get('cf-turnstile-response'), ip)) return err('Captcha chưa đúng.');
    const name = val('name', 20).toLowerCase(), pw = String(f.get('pw') || '');
    if (!/^[a-z0-9_]{3,20}$/.test(name) || pw.length < 10 || pw.length > 100) return err('Tên hoặc mật khẩu không hợp lệ.');
    let id;
    if (reg) {
      const salt = rand();
      const r = await q('INSERT OR IGNORE INTO users(name,salt,hash) VALUES(?,?,?) RETURNING id', name, salt, await hashPw(pw, salt, env.PEPPER)).first();
      if (!r) return err('Tên này đã có người dùng.');
      id = r.id;
    } else {
      if (!await limit(db, 'user:' + name, 10, 600)) return err('Thử quá nhiều lần, chờ 10 phút.', 429);
      const r = await q('SELECT * FROM users WHERE name=?', name).first();
      const h = await hashPw(pw, r?.salt || 'x', env.PEPPER);
      if (!r || r.hash !== h || r.banned) return err('Sai thông tin hoặc tài khoản bị khóa.');
      id = r.id;
    }
    const t = rand();
    await db.batch([q('DELETE FROM sessions WHERE exp<?', now()), q('DELETE FROM hits WHERE exp<?', now()), q('INSERT INTO sessions VALUES(?,?,?)', await sha(t), id, now() + 604800)]);
    return go('/', `__Host-s=${t}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800`);
  }

  if (p === '/logout' && post) {
    if (tok) await q('DELETE FROM sessions WHERE token=?', await sha(tok)).run();
    return go('/', '__Host-s=; Path=/; Secure; HttpOnly; Max-Age=0');
  }

  if (p === '/') {
    const n = Math.max(1, parseInt(url.searchParams.get('page')) || 1);
    const find = (url.searchParams.get('q') || '').slice(0, 60);
    const sort = { likes: 'likes', views: 'views' }[url.searchParams.get('sort')] || 'id';
    const visClause = u ? "(status='ok' OR uid=?)" : "status='ok'";
    const bindArgs = u ? [u.id, `%${find}%`, (n - 1) * 20] : [`%${find}%`, (n - 1) * 20];
    const { results } = await q(`SELECT id,title,views,status,video_url,bg IS NOT NULL hb,pic IS NOT NULL hp,
      (SELECT name FROM users WHERE id=posts.uid) name,
      (SELECT COUNT(*) FROM likes WHERE pid=posts.id) likes,
      (SELECT COUNT(*) FROM comments WHERE pid=posts.id) cms
      FROM posts WHERE ${visClause} AND title LIKE ? ORDER BY ${sort} DESC,id DESC LIMIT 20 OFFSET ?`, ...bindArgs).all();
    const hero = u
      ? `<div class="hero"><b>Chào ${esc(u.name)} 👋</b>Mở chủ đề mới, chia sẻ link/video chất lượng cao hoặc thảo luận ngay.</div>`
      : `<div class="hero"><b>3Miền Talk — Mở cho mọi người</b>Đọc bài công khai tự do. <a href="/login" style="color:#fff;text-decoration:underline">Đăng nhập</a> để đăng bài, thả tim và bình luận.</div>`;
    const top = `${hero}<form class="search-row" method="get" action="/"><input name="q" placeholder="🔍 Tìm chủ đề..." value="${esc(find)}"><button class="pri">Tìm</button></form>
      <div class="tabs">${[['id', 'Mới nhất'], ['likes', 'Nhiều tim'], ['views', 'Xem nhiều']].map(([k, l]) => `<a class="${k === sort ? 'on' : ''}" href="/?sort=${k}&q=${encodeURIComponent(find)}">${l}</a>`).join('')}</div>`;
    const card = x => `<a class="card" href="/p/${x.id}">
      <div class="thumb"${x.hb || x.hp ? ` style="background-image:url(/img/${x.id}/${x.hb ? 'bg' : 'pic'})"` : ''}></div>
      <div class="info"><div class="row">${av(x.name)}<div><b>${esc(x.title)}</b><div class="mu">${esc(x.name)}${stateBadge(x.status)}${x.video_url ? '<span class="badge">▶ Video</span>' : ''}</div></div></div>
      <div class="meta-line"><span>♥ ${x.likes}</span><span>💬 ${x.cms}</span><span>👁 ${x.views}</span></div></div></a>`;
    return render('Trang chủ', top + (results.map(card).join('') || '<div class="box">Chưa có bài viết phù hợp.</div>') + (results.length === 20 ? `<p><a href="/?q=${encodeURIComponent(find)}&sort=${sort}&page=${n + 1}">Xem thêm →</a></p>` : ''));
  }

  if (p === '/notifs') {
    if (!u) return go('/login');
    if (post) {
      await q('UPDATE notifications SET read=1 WHERE uid=?', u.id).run();
      return go('/notifs');
    }
    const { results } = await q(`SELECT n.id,n.actor,n.pid,n.text,n.read,n.created_at,p.title
      FROM notifications n JOIN posts p ON p.id=n.pid WHERE n.uid=? ORDER BY n.id DESC LIMIT 50`, u.id).all();
    const items = results.map(n => {
      const dt = new Date(n.created_at * 1000).toLocaleString('vi-VN');
      return `<a class="notif-item${n.read ? '' : ' unread'}" href="/p/${n.pid}">
        <div><b>${esc(n.actor)}</b> đã bình luận trong <b>${esc(n.title)}</b></div>
        <div class="mu" style="margin:4px 0">"${esc(n.text)}"</div>
        <div class="mu" style="font-size:12px">${dt}${n.read ? '' : ' · Mới'}</div>
      </a>`;
    }).join('') || '<div class="box mu">Bạn chưa có thông báo nào.</div>';
    const markBtn = unread > 0 ? `<form method="post" action="/notifs" style="margin-bottom:14px"><button class="pri">Đánh dấu tất cả đã đọc</button></form>` : '';
    return render('Thông báo', markBtn + items);
  }

  const um = p.match(/^\/u\/([a-zA-Z0-9_]{3,20})$/);
  const admin = u?.role === 'admin';
  if (um) {
    const target = await q('SELECT id,name,role,created_at FROM users WHERE name=? AND banned=0', um[1].toLowerCase()).first();
    if (!target) return render('Không tìm thấy', '<div class="box">Người dùng không tồn tại hoặc đã bị khóa.</div>', 404);
    const isSelf = !!(u && u.id === target.id);
    const vis = (isSelf || admin) ? '1=1' : "status='ok'";
    const { results: posts } = await q(`SELECT id,title,views,status,video_url,bg IS NOT NULL hb,pic IS NOT NULL hp,
      (SELECT COUNT(*) FROM likes WHERE pid=posts.id) likes,
      (SELECT COUNT(*) FROM comments WHERE pid=posts.id) cms
      FROM posts WHERE uid=? AND ${vis} ORDER BY id DESC LIMIT 50`, target.id).all();
    const totalLikes = (await q('SELECT COUNT(*) n FROM likes l JOIN posts p ON p.id=l.pid WHERE p.uid=?', target.id).first())?.n || 0;
    const totalCms = (await q('SELECT COUNT(*) n FROM comments WHERE uid=?', target.id).first())?.n || 0;
    const joined = new Date(target.created_at * 1000).toLocaleDateString('vi-VN');
    const head = `<div class="profile-head">${av(target.name)}<div>
      <b style="font-size:20px">${esc(target.name)}</b>${target.role === 'admin' ? '<span class="badge">Admin</span>' : ''}
      <div class="stat-row"><span>${posts.length} bài viết</span><span>♥ ${totalLikes} tim nhận</span><span>💬 ${totalCms} bình luận</span></div>
      <div class="mu" style="margin-top:4px">Tham gia từ ${joined}</div>
    </div></div>`;
    const card = x => `<a class="card" href="/p/${x.id}">
      <div class="thumb"${x.hb || x.hp ? ` style="background-image:url(/img/${x.id}/${x.hb ? 'bg' : 'pic'})"` : ''}></div>
      <div class="info"><b>${esc(x.title)}${stateBadge(x.status)}${x.video_url ? '<span class="badge">▶ Video</span>' : ''}</b>
      <div class="meta-line"><span>♥ ${x.likes}</span><span>💬 ${x.cms}</span><span>👁 ${x.views}</span></div></div></a>`;
    return render(`Hồ sơ ${target.name}`, head + '<h2>Lịch sử bài đã đăng</h2>' + (posts.map(card).join('') || '<div class="box mu">Chưa có bài viết nào.</div>'), 200, true);
  }

  if (!u && (p === '/new' || p === '/admin' || (post && /^\/p\/\d+\/\w+$/.test(p)))) {
    return go('/login');
  }

  if (p === '/new') {
    if (!post) return render('Đăng bài', `<form class="box" method="post" enctype="multipart/form-data">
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
    if (!title || link === null || videoUrl === null) return err('Cần tên chủ đề; link và video phải là URL https:// hợp lệ.');
    if (!await limit(db, 'new:' + u.id, 6, 3600)) return err('Tối đa 6 bài mỗi giờ.', 429);
    const r = await q('INSERT INTO posts(uid,title,body,link,video_url,pic) VALUES(?,?,?,?,?,?) RETURNING id', u.id, title, val('body', 5000), link, videoUrl, await image(f.get('pic'))).first();
    return go('/p/' + r.id);
  }

  if (p === '/admin') {
    if (!admin) return err('Bạn không có quyền quản trị.', 403);
    const a = await q(`SELECT id,title FROM posts WHERE status='wait' ORDER BY id LIMIT 50`).all();
    const b = await q(`SELECT DISTINCT p.id,p.title FROM reports r JOIN posts p ON p.id=r.pid LIMIT 50`).all();
    const list = r => r.results.map(x => `<div class="box"><a href="/p/${x.id}"><b>${esc(x.title)}</b></a></div>`).join('') || '<div class="box mu">Không có mục nào.</div>';
    return render('Bảng duyệt bài', `<h2>Chờ duyệt (${a.results.length})</h2>${list(a)}<h2>Bị báo cáo (${b.results.length})</h2>${list(b)}`);
  }

  const m = p.match(/^\/(p|img)\/(\d+)(?:\/(\w+))?$/);
  if (!m) return err('Không tìm thấy trang.', 404);
  const [, kind, id, act] = m;
  const x = await q('SELECT p.id,p.uid,p.title,p.body,p.link,p.video_url,p.status,p.views,p.pic IS NOT NULL hp,p.bg IS NOT NULL hb,u.name FROM posts p JOIN users u ON u.id=p.uid WHERE p.id=?', id).first();
  const own = !!(u && x && x.uid === u.id);
  if (!x || (x.status !== 'ok' && !own && !admin)) return err('Bài không tồn tại hoặc đang chờ duyệt.', 404);

  if (kind === 'img') {
    const col = act === 'bg' ? 'bg' : 'pic';
    const r = await q(`SELECT ${col} d FROM posts WHERE id=?`, id).first();
    if (!r?.d) return err('Không có ảnh.', 404);
    return new Response(new Uint8Array(r.d), { headers: { ...HEAD, 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' } });
  }

  if (post) {
    const isFetch = req.headers.get('X-Requested-With') === 'fetch';
    if (act === 'like') {
      const d = await q('DELETE FROM likes WHERE pid=? AND uid=?', id, u.id).run();
      if (!d.meta.changes) await q('INSERT OR IGNORE INTO likes VALUES(?,?)', id, u.id).run();
    } else if (act === 'comment') {
      const t = val('text', 1000);
      if (!t || x.status !== 'ok') return err('Không thể bình luận.', 400);
      if (!await limit(db, 'cm:' + u.id, 12, 60)) return err('Bình luận chậm lại một chút.', 429);
      const ins = await q('INSERT INTO comments(pid,uid,text) VALUES(?,?,?) RETURNING id', id, u.id, t).first();
      if (x.uid !== u.id) {
        await q('INSERT INTO notifications(uid,actor,pid,text) VALUES(?,?,?,?)', x.uid, u.name, id, t.slice(0, 120)).run();
      }
      if (isFetch) return new Response(JSON.stringify({ id: ins.id }), { status: 200, headers: { ...HEAD, 'Content-Type': 'application/json' } });
    } else if (act === 'delcm') {
      await q('DELETE FROM comments WHERE id=? AND pid=? AND (uid=? OR ?)', val('cid', 12), id, u.id, admin ? 1 : 0).run();
    } else if (act === 'report') {
      await q('INSERT OR IGNORE INTO reports VALUES(?,?)', id, u.id).run();
    } else if (act === 'edit' && (own || admin)) {
      const title = val('title', 120);
      const link = safeHttpsUrl(val('link', 500));
      const videoUrl = safeHttpsUrl(val('video_url', 500));
      if (!title || link === null || videoUrl === null) return err('Dữ liệu sửa không hợp lệ.');
      const nextStatus = admin ? x.status : 'wait';
      await q('UPDATE posts SET title=?,body=?,link=?,video_url=?,status=?,updated_at=? WHERE id=?', title, val('body', 5000), link, videoUrl, nextStatus, now(), id).run();
    } else if (act === 'cover' && own) {
      const b = await image(f.get('bg'));
      if (b) await q(`UPDATE posts SET bg=?,status='wait',updated_at=? WHERE id=?`, b, now(), id).run();
    } else if ((act === 'ok' || act === 'no') && admin) {
      await db.batch([q('UPDATE posts SET status=? WHERE id=?', act, id), q('DELETE FROM reports WHERE pid=?', id)]);
    } else if (act === 'delete' && (own || admin)) {
      await db.batch(['likes', 'comments', 'reports', 'views', 'notifications'].map(t => q(`DELETE FROM ${t} WHERE pid=?`, id)).concat(q('DELETE FROM posts WHERE id=?', id)));
      return go('/');
    } else if (act === 'ban' && admin && !own) {
      await db.batch([q(`UPDATE users SET banned=1 WHERE id=? AND role!='admin'`, x.uid), q('DELETE FROM sessions WHERE uid=?', x.uid)]);
    } else return err('Bạn không có quyền.', 403);
    return go('/p/' + id);
  }

  if (x.status === 'ok' && u) {
    const v = await q('INSERT OR IGNORE INTO views VALUES(?,?)', id, u.id).run();
    if (v.meta.changes) { await q('UPDATE posts SET views=views+1 WHERE id=?', id).run(); x.views++; }
  }
  const likes = (await q('SELECT COUNT(*) n FROM likes WHERE pid=?', id).first()).n;
  const cm = await q('SELECT c.id,c.uid,c.text,u.name FROM comments c JOIN users u ON u.id=c.uid WHERE c.pid=? ORDER BY c.id ASC LIMIT 200', id).all();
  const a = `/p/${id}/`;

  const chatHtml = `<div class="chat-wrap">
    <div class="chat-list" id="chat-list">${cm.results.map(c => {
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

  return render(x.title, `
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
    <h2>💬 Bình luận (<span id="cm-count">${cm.results.length}</span>)</h2>
    ${chatHtml}
  `, 200, true);
}
