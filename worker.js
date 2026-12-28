// Cần: binding D1 tên DB; secrets PEPPER, TURNSTILE_SECRET; biến TURNSTILE_SITE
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

const HEAD = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self' https://challenges.cloudflare.com; style-src 'unsafe-inline'; img-src 'self'; frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000', 'Cache-Control': 'no-store'
};
const go = (to, cookie) => new Response(null, { status: 303, headers: { ...HEAD, Location: to, ...(cookie && { 'Set-Cookie': cookie }) } });

function page(u, title, body, status = 200) {
  const nav = u ? `<a href="/">Trang chủ</a><a href="/new">Đăng bài</a>${u.role === 'admin' ? '<a href="/admin">Duyệt bài</a>' : ''}
<form method="post" action="/logout"><button>Thoát (${esc(u.name)})</button></form>` : '<a href="/login">Đăng nhập</a><a href="/register">Đăng ký</a>';
  return new Response(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>:root{color-scheme:light dark}body{font:16px/1.6 system-ui,sans-serif;max-width:680px;margin:auto;padding:12px;overflow-wrap:anywhere}
nav{display:flex;gap:14px;flex-wrap:wrap;align-items:center;border-bottom:3px solid #0f766e;padding-bottom:10px}
input,textarea,select,button{font:inherit;padding:8px;max-width:100%;box-sizing:border-box}input:not([type=file]),textarea{width:100%}
button{background:#0f766e;color:#fff;border:0;border-radius:6px;cursor:pointer}form{margin:8px 0}
img,iframe{max-width:100%;border-radius:8px}iframe{width:100%;aspect-ratio:16/9;border:0}
.cover{height:180px;background:#0f766e center/cover;border-radius:10px}article{border-bottom:1px solid #8886;padding:10px 0}</style>
<nav>${nav}</nav><h1>${esc(title)}</h1>${body}<script src="/app.js"></script></html>`, { status, headers: { ...HEAD, 'Content-Type': 'text/html;charset=utf-8' } });
}
const fail = (u, msg, s = 400) => page(u, 'Không thực hiện được', `<p>${esc(msg)}</p><p><a href="/">Về trang chủ</a></p>`, s);
const btn = (action, label) => `<form method="post" action="${action}"><button>${label}</button></form>`;

// Thu nhỏ ảnh ngay trên máy người dùng (đồng thời xoá EXIF/GPS)
const APP = `document.querySelectorAll('input[type=file]').forEach(i=>i.onchange=async()=>{
const f=i.files[0];if(!f)return;const b=i.form.querySelector('button');b.disabled=true;
try{const m=await createImageBitmap(f);let w=1280,q=.8,o;
do{const s=Math.min(1,w/m.width),c=document.createElement('canvas');c.width=m.width*s;c.height=m.height*s;
c.getContext('2d').drawImage(m,0,0,c.width,c.height);o=await new Promise(r=>c.toBlob(r,'image/jpeg',q));w*=.85;q-=.05}while(o.size>300000&&w>300);
const d=new DataTransfer();d.items.add(new File([o],'a.jpg',{type:'image/jpeg'}));i.files=d.files}
catch{alert('Ảnh không đọc được');i.value=''}b.disabled=false})`;

async function limit(db, key, max, sec) {
  const k = `${key}:${Math.floor(now() / sec)}`;
  const r = await db.prepare('INSERT INTO hits(k,n,exp) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n').bind(k, now() + sec).first();
  return r.n <= max;
}
async function image(f) {
  if (!f || typeof f === 'string' || !f.size) return null;
  const b = await f.arrayBuffer(), h = new Uint8Array(b);
  if (b.byteLength > 320000 || h[0] !== 255 || h[1] !== 216 || h[2] !== 255) throw new Error('img');
  return b;
}
async function captcha(env, token, ip) {
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token || '', remoteip: ip }) });
  return (await r.json()).success === true;
}

export default {
  async fetch(req, env) {
    try { return await route(req, env); }
    catch (e) {
      if (e.message === 'img') return fail(null, 'Ảnh không hợp lệ hoặc quá lớn.');
      console.error(e); return fail(null, 'Lỗi máy chủ, hãy thử lại.', 500);
    }
  }
};

async function route(req, env) {
  const url = new URL(req.url), p = url.pathname, db = env.DB, post = req.method === 'POST';
  const ip = req.headers.get('CF-Connecting-IP') || '0';
  const q = (sql, ...a) => db.prepare(sql).bind(...a);
  if (p === '/app.js') return new Response(APP, { headers: { 'Content-Type': 'text/javascript' } });

  const tok = (req.headers.get('Cookie') || '').match(/(?:^|; )__Host-s=([a-f0-9]{64})/)?.[1];
  const u = tok ? await q('SELECT u.id,u.name,u.role FROM sessions s JOIN users u ON u.id=s.uid WHERE s.token=? AND s.exp>? AND u.banned=0', await sha(tok), now()).first() : null;

  let f;
  if (post) {
    if (req.headers.get('Origin') !== url.origin) return fail(u, 'Yêu cầu bị từ chối.', 403);
    const len = Number(req.headers.get('Content-Length'));
    if (!(len <= 800000)) return fail(u, 'Dữ liệu quá lớn.', 413);
    if (!await limit(db, 'post:' + ip, 30, 60)) return fail(u, 'Bạn thao tác quá nhanh.', 429);
    f = await req.formData();
  }
  const val = (k, max) => String(f.get(k) || '').trim().slice(0, max);

  if (p === '/register' || p === '/login') {
    const reg = p === '/register';
    if (!post) return page(u, reg ? 'Đăng ký' : 'Đăng nhập', `<form method="post"><p><input name="name" placeholder="Tên (3-20 chữ, số, _)" required pattern="[A-Za-z0-9_]{3,20}">
<p><input name="pw" type="password" placeholder="Mật khẩu (từ 10 ký tự)" required minlength="10" maxlength="100">
${reg ? '<p><label><input type="checkbox" required> Tôi không đăng nội dung riêng tư, nhạy cảm của người khác hay nội dung phạm pháp</label>' : ''}
<div class="cf-turnstile" data-sitekey="${esc(env.TURNSTILE_SITE)}"></div><button>${reg ? 'Tạo tài khoản' : 'Đăng nhập'}</button></form>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>`);
    if (!await limit(db, 'auth:' + ip, 10, 600)) return fail(u, 'Thử quá nhiều lần, chờ 10 phút.', 429);
    if (!await captcha(env, f.get('cf-turnstile-response'), ip)) return fail(u, 'Captcha chưa đúng.');
    const name = val('name', 20).toLowerCase(), pw = String(f.get('pw') || '');
    if (!/^[a-z0-9_]{3,20}$/.test(name) || pw.length < 10 || pw.length > 100) return fail(u, 'Tên hoặc mật khẩu không hợp lệ.');
    let id;
    if (reg) {
      const salt = rand();
      const r = await q('INSERT OR IGNORE INTO users(name,salt,hash) VALUES(?,?,?) RETURNING id', name, salt, await hashPw(pw, salt, env.PEPPER)).first();
      if (!r) return fail(u, 'Tên này đã có người dùng.');
      id = r.id;
    } else {
      if (!await limit(db, 'user:' + name, 10, 600)) return fail(u, 'Thử quá nhiều lần, chờ 10 phút.', 429);
      const r = await q('SELECT * FROM users WHERE name=?', name).first();
      const h = await hashPw(pw, r?.salt || 'x', env.PEPPER);
      if (!r || r.hash !== h || r.banned) return fail(u, 'Sai thông tin hoặc tài khoản bị khoá.');
      id = r.id;
    }
    const t = rand();
    await db.batch([q('DELETE FROM sessions WHERE exp<?', now()), q('DELETE FROM hits WHERE exp<?', now()),
      q('INSERT INTO sessions VALUES(?,?,?)', await sha(t), id, now() + 604800)]);
    return go('/', `__Host-s=${t}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800`);
  }
  if (!u) return go('/login');
  const admin = u.role === 'admin';

  if (p === '/logout' && post) {
    await q('DELETE FROM sessions WHERE token=?', await sha(tok)).run();
    return go('/login', '__Host-s=; Path=/; Secure; HttpOnly; Max-Age=0');
  }
  if (p === '/') {
    const n = Math.max(1, parseInt(url.searchParams.get('page')) || 1);
    const { results } = await q(`SELECT id,title,views,status,(SELECT COUNT(*) FROM likes WHERE pid=posts.id) likes FROM posts WHERE status='ok' OR uid=? ORDER BY id DESC LIMIT 20 OFFSET ?`, u.id, (n - 1) * 20).all();
    return page(u, 'Chủ đề mới', results.map(x => `<article><a href="/p/${x.id}">${esc(x.title)}</a><br>${x.views} lượt xem, ${x.likes} tim${x.status === 'ok' ? '' : x.status === 'no' ? ' (bị từ chối)' : ' (chờ duyệt)'}</article>`).join('') || '<p>Chưa có bài. Hãy đăng bài đầu tiên.</p>') + (results.length === 20 ? `<p><a href="/?page=${n + 1}">Trang sau</a></p>` : ''));
  }
  if (p === '/new') {
    if (!post) return page(u, 'Đăng bài', `<form method="post" enctype="multipart/form-data"><p><input name="title" placeholder="Tên chủ đề" required maxlength="120">
<p><textarea name="body" rows="6" maxlength="5000" placeholder="Nội dung"></textarea><p><input name="link" type="url" placeholder="Link hoặc video YouTube (https://)">
<p>Ảnh trong bài <input type="file" name="pic" accept="image/*"><button>Gửi admin duyệt</button></form>
<p>Ảnh nền chủ đề chỉnh được sau khi gửi bài.`);
    const title = val('title', 120), link = val('link', 500);
    if (!title || (link && !/^https:\/\/\S+$/.test(link))) return fail(u, 'Cần tên chủ đề; link phải bắt đầu bằng https://');
    if (!await limit(db, 'new:' + u.id, 5, 3600)) return fail(u, 'Tối đa 5 bài mỗi giờ.', 429);
    const r = await q('INSERT INTO posts(uid,title,body,link,pic) VALUES(?,?,?,?,?) RETURNING id', u.id, title, val('body', 5000), link, await image(f.get('pic'))).first();
    return go('/p/' + r.id);
  }
  if (p === '/admin' && admin) {
    const a = await q(`SELECT id,title FROM posts WHERE status='wait' ORDER BY id LIMIT 50`).all();
    const b = await q(`SELECT DISTINCT p.id,p.title FROM reports r JOIN posts p ON p.id=r.pid LIMIT 50`).all();
    const list = r => r.results.map(x => `<article><a href="/p/${x.id}">${esc(x.title)}</a></article>`).join('') || '<p>Không có.</p>';
    return page(u, 'Duyệt bài', `<h2>Chờ duyệt</h2>${list(a)}<h2>Bị báo cáo</h2>${list(b)}`);
  }

  const m = p.match(/^\/(p|img)\/(\d+)(?:\/(\w+))?$/);
  if (!m) return fail(u, 'Không tìm thấy trang.', 404);
  const [, kind, id, act] = m;
  const x = await q('SELECT p.id,p.uid,p.title,p.body,p.link,p.status,p.views,p.pic IS NOT NULL hp,p.bg IS NOT NULL hb,u.name FROM posts p JOIN users u ON u.id=p.uid WHERE p.id=?', id).first();
  const own = x?.uid === u.id;
  if (!x || (x.status !== 'ok' && !own && !admin)) return fail(u, 'Bài không tồn tại.', 404);

  if (kind === 'img') {
    const col = act === 'bg' ? 'bg' : 'pic';
    const r = await q(`SELECT ${col} d FROM posts WHERE id=?`, id).first();
    if (!r.d) return fail(u, 'Không có ảnh.', 404);
    return new Response(new Uint8Array(r.d), { headers: { ...HEAD, 'Content-Type': 'image/jpeg' } });
  }
  if (post) {
    if (act === 'like') {
      const d = await q('DELETE FROM likes WHERE pid=? AND uid=?', id, u.id).run();
      if (!d.meta.changes) await q('INSERT OR IGNORE INTO likes VALUES(?,?)', id, u.id).run();
    } else if (act === 'comment') {
      const t = val('text', 1000);
      if (!await limit(db, 'cm:' + u.id, 5, 60)) return fail(u, 'Bình luận chậm lại một chút.', 429);
      if (t && x.status === 'ok') await q('INSERT INTO comments(pid,uid,text) VALUES(?,?,?)', id, u.id, t).run();
    } else if (act === 'delcm') {
      await q('DELETE FROM comments WHERE id=? AND pid=? AND (uid=? OR ?)', val('cid', 12), id, u.id, admin ? 1 : 0).run();
    } else if (act === 'report') {
      await q('INSERT OR IGNORE INTO reports VALUES(?,?)', id, u.id).run();
    } else if (act === 'cover' && own) {
      const b = await image(f.get('bg'));
      // Đổi ảnh nền thì phải duyệt lại, tránh lách kiểm duyệt
      if (b) await q(`UPDATE posts SET bg=?,status='wait' WHERE id=?`, b, id).run();
    } else if ((act === 'ok' || act === 'no') && admin) {
      await db.batch([q('UPDATE posts SET status=? WHERE id=?', act, id), q('DELETE FROM reports WHERE pid=?', id)]);
    } else if (act === 'delete' && (own || admin)) {
      await db.batch(['likes', 'comments', 'reports', 'views'].map(t => q(`DELETE FROM ${t} WHERE pid=?`, id)).concat(q('DELETE FROM posts WHERE id=?', id)));
      return go('/');
    } else if (act === 'ban' && admin && !own) {
      await db.batch([q(`UPDATE users SET banned=1 WHERE id=? AND role!='admin'`, x.uid), q('DELETE FROM sessions WHERE uid=?', x.uid)]);
    } else return fail(u, 'Bạn không có quyền.', 403);
    return go('/p/' + id);
  }

  if (x.status === 'ok') {
    const v = await q('INSERT OR IGNORE INTO views VALUES(?,?)', id, u.id).run();
    if (v.meta.changes) { await q('UPDATE posts SET views=views+1 WHERE id=?', id).run(); x.views++; }
  }
  const likes = (await q('SELECT COUNT(*) n FROM likes WHERE pid=?', id).first()).n;
  const cm = await q('SELECT c.id,c.uid,c.text,u.name FROM comments c JOIN users u ON u.id=c.uid WHERE c.pid=? ORDER BY c.id DESC LIMIT 100', id).all();
  const yt = x.link?.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/)?.[1];
  const a = `/p/${id}/`;
  return page(u, x.title, `<div class="cover"${x.hb ? ` style="background-image:url(/img/${id}/bg)"` : ''}></div>
<p>Đăng bởi ${esc(x.name)}, ${x.views} lượt xem${x.status === 'ok' ? '' : x.status === 'no' ? ' (bị từ chối)' : ' (chờ duyệt)'}
<p style="white-space:pre-wrap">${esc(x.body)}</p>${x.hp ? `<img src="/img/${id}/pic" alt="Ảnh của bài">` : ''}
${yt ? `<iframe src="https://www.youtube-nocookie.com/embed/${yt}" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen title="Video"></iframe>` : x.link ? `<p><a href="${esc(x.link)}" rel="noopener noreferrer nofollow" target="_blank">${esc(x.link)}</a>` : ''}
${btn(a + 'like', `♥ ${likes}`)}${btn(a + 'report', 'Báo cáo bài')}
${own ? `<form method="post" action="${a}cover" enctype="multipart/form-data">Đổi ảnh nền (sẽ duyệt lại) <input type="file" name="bg" accept="image/*" required><button>Lưu ảnh nền</button></form>` : ''}
${own || admin ? btn(a + 'delete', 'Xoá bài') : ''}${admin ? btn(a + 'ok', 'Duyệt') + btn(a + 'no', 'Từ chối / ẩn') + btn(a + 'ban', 'Khoá người đăng') : ''}
<h2>Bình luận</h2>${x.status === 'ok' ? `<form method="post" action="${a}comment"><textarea name="text" required maxlength="1000"></textarea><button>Gửi bình luận</button></form>` : ''}
${cm.results.map(c => `<article><b>${esc(c.name)}</b><br>${esc(c.text)}${c.uid === u.id || admin ? `<form method="post" action="${a}delcm"><input type="hidden" name="cid" value="${c.id}"><button>Xoá</button></form>` : ''}</article>`).join('')}`);
}
