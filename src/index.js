export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // 1. إنشاء الجداول تلقائياً إذا لم تكن موجودة في D1
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS cards (
        slug TEXT PRIMARY KEY,
        name TEXT,
        title TEXT,
        bio TEXT,
        phone TEXT,
        whatsapp TEXT,
        facebook TEXT,
        instagram TEXT,
        tiktok TEXT,
        location TEXT,
        payment TEXT,
        color TEXT,
        logo TEXT,
        cover TEXT,
        bg TEXT
      )
    `).run();

    // 2. عرض صفحة البطاقة العامة للعميل: /c/slug
    if (path.startsWith('/c/')) {
      const slug = decodeURIComponent(path.replace('/c/', '').replace(/\/$/, ''));
      const card = await env.DB.prepare('SELECT * FROM cards WHERE slug = ?').bind(slug).first();
      if (!card) {
        return new Response('<h2 dir="rtl" style="font-family:Tahoma;text-align:center;margin-top:50px">❌ هذه البطاقة غير مسجلة بعد!</h2>', {
          status: 404,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }
      return new Response(renderPublicCard(card), {
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
      });
    }

    // 3. حفظ أو تعديل بطاقة عميل (API)
    if (path === '/api/save' && request.method === 'POST') {
      const data = await request.json();
      if (env.ADMIN_TOKEN && data.token !== env.ADMIN_TOKEN) {
        return new Response(JSON.stringify({ error: 'كلمة مرور الإدارة غير صحيحة!' }), { status: 401 });
      }
      await env.DB.prepare(`
        INSERT OR REPLACE INTO cards (slug, name, title, bio, phone, whatsapp, facebook, instagram, tiktok, location, payment, color, logo, cover, bg)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        data.slug.trim().toLowerCase(),
        data.name || '',
        data.title || '',
        data.bio || '',
        data.phone || '',
        data.whatsapp || '',
        data.facebook || '',
        data.instagram || '',
        data.tiktok || '',
        data.location || '',
        data.payment || '',
        data.color || '#38bdf8',
        data.logo || '',
        data.cover || '',
        data.bg || ''
      ).run();

      return new Response(JSON.stringify({ success: true, url: `${url.origin}/c/${data.slug.trim().toLowerCase()}` }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }

    // 4. الصفحة الرئيسية: لوحة الإدارة لإنشاء وتعديل البطاقات
    return new Response(renderAdminDashboard(Boolean(env.ADMIN_TOKEN)), {
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    });
  }
};

// واجهة لوحة التحكم الرئيسية
function renderAdminDashboard(hasToken) {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>لوحة إدارة بطاقات NFC الذكية</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0;font-family:'Segoe UI',Tahoma,sans-serif}
    body{background:#0f172a;color:#f8fafc;padding:20px;max-width:520px;margin:auto}
    .box{background:#1e293b;padding:24px;border-radius:20px;border:1px solid #334155;box-shadow:0 15px 35px rgba(0,0,0,0.4)}
    h1{color:#38bdf8;font-size:22px;text-align:center;margin-bottom:6px}
    p.sub{color:#94a3b8;font-size:13px;text-align:center;margin-bottom:20px}
    label{display:block;font-size:13px;color:#cbd5e1;margin:10px 0 4px}
    input,textarea{width:100%;padding:11px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#fff;font-size:14px}
    .row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    button{width:100%;padding:15px;background:#10b981;color:#fff;border:none;border-radius:12px;font-size:16px;font-weight:bold;margin-top:20px;cursor:pointer}
    .res{margin-top:15px;padding:12px;background:#0f172a;border-radius:10px;text-align:center;display:none;color:#fde047;word-break:break-all}
  </style>
</head>
<body>
  <div class="box">
    <h1>⚡ نظام إدارة بطاقات NFC</h1>
    <p class="sub">أنشئ أو عدّل صفحة أي عميل واحصل على رابط دائم فوري</p>
    ${hasToken ? '<label>🔑 كلمة مرور الإدارة (ADMIN_TOKEN):</label><input type="password" id="token" placeholder="أدخل كلمة المرور">' : ''}
    <label>🔗 اسم الرابط المختصر للعميل (بالإنجليزية بدون مسافات):</label>
    <input type="text" id="slug" placeholder="مثال: ahmed" dir="ltr">
    <div class="row">
      <div><label>الاسم بالكامل:</label><input type="text" id="name" placeholder="أحمد محمد"></div>
      <div><label>الوظيفة / النشاط:</label><input type="text" id="title" placeholder="المدير التنفيذي"></div>
    </div>
    <label>نبذة قصيرة:</label><textarea id="bio" rows="2" placeholder="وصف النشاط..."></textarea>
    <div class="row">
      <div><label>صورة اللوجو:</label><input type="file" accept="image/*" onchange="toB64(this,'logo')"></div>
      <div><label>صورة الخلفية:</label><input type="file" accept="image/*" onchange="toB64(this,'bg')"></div>
    </div>
    <div class="row">
      <div><label>رقم الهاتف:</label><input type="text" id="phone" placeholder="+201000000000" dir="ltr"></div>
      <div><label>واتساب (بدون +):</label><input type="text" id="whatsapp" placeholder="201000000000" dir="ltr"></div>
    </div>
    <label>رابط فيسبوك:</label><input type="text" id="facebook" dir="ltr">
    <label>رابط إنستجرام:</label><input type="text" id="instagram" dir="ltr">
    <label>رابط تيك توك:</label><input type="text" id="tiktok" dir="ltr">
    <label>رابط اللوكيشن (Google Maps):</label><input type="text" id="location" dir="ltr">
    <label>رابط الدفع (فيزا / إنستاباي):</label><input type="text" id="payment" dir="ltr">
    <label>لون التصميم:</label><input type="color" id="color" value="#38bdf8" style="height:40px">
    <button onclick="saveCard()">💾 حفظ ونشر بطاقة العميل</button>
    <div class="res" id="resBox"></div>
  </div>
  <script>
    let imgs = {logo:'', bg:''};
    function toB64(el, k){
      if(!el.files[0]) return;
      let r = new FileReader();
      r.onload = e => {
        let img = new Image();
        img.onload = () => {
          let c = document.createElement('canvas'), max = 500, w = img.width, h = img.height;
          if(w > max){ h *= max/w; w = max; }
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          imgs[k] = c.toDataURL('image/jpeg', 0.75);
        };
        img.src = e.target.result;
      };
      r.readAsDataURL(el.files[0]);
    }
    async function saveCard(){
      const slug = document.getElementById('slug').value.trim();
      if(!slug) return alert('يرجى كتابة اسم الرابط المختصر بالإنجليزية!');
      const payload = {
        token: document.getElementById('token') ? document.getElementById('token').value : '',
        slug, name: document.getElementById('name').value, title: document.getElementById('title').value,
        bio: document.getElementById('bio').value, phone: document.getElementById('phone').value,
        whatsapp: document.getElementById('whatsapp').value, facebook: document.getElementById('facebook').value,
        instagram: document.getElementById('instagram').value, tiktok: document.getElementById('tiktok').value,
        location: document.getElementById('location').value, payment: document.getElementById('payment').value,
        color: document.getElementById('color').value, logo: imgs.logo, bg: imgs.bg
      };
      const r = await fetch('/api/save', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload) });
      const res = await r.json();
      const box = document.getElementById('resBox');
      box.style.display = 'block';
      if(res.success){
        box.innerHTML = '✅ تم الحفظ! رابط الكارت الدائم:<br><a href="'+res.url+'" target="_blank" style="color:#38bdf8">'+res.url+'</a>';
      } else {
        box.innerHTML = '❌ ' + (res.error || 'حدث خطأ');
      }
    }
  </script>
</body>
</html>`;
}

// واجهة صفحة العميل العامة: /c/slug
function renderPublicCard(c) {
  const bgStyle = c.bg ? `background:linear-gradient(rgba(9,13,22,.75),rgba(9,13,22,.85)),url('${c.bg}') center/cover fixed;` : `background:linear-gradient(135deg,#090d16,#1e293b);`;
  const logoHtml = c.logo ? `<img src="${c.logo}" style="width:110px;height:110px;border-radius:50%;object-fit:cover;border:4px solid ${c.color};background:#fff;margin-bottom:10px">` : '';
  let links = '';
  if(c.facebook) links += `<a href="${c.facebook}" class="btn" style="background:#1877F2" target="_blank">📘 فيسبوك</a>`;
  if(c.instagram) links += `<a href="${c.instagram}" class="btn" style="background:#E1306C" target="_blank">📸 إنستجرام</a>`;
  if(c.tiktok) links += `<a href="${c.tiktok}" class="btn" style="background:#000;border:1px solid #333" target="_blank">🎵 تيك توك</a>`;
  if(c.location) links += `<a href="${c.location}" class="btn" style="background:#ef4444" target="_blank">📍 موقعنا على الخريطة</a>`;
  if(c.payment) links += `<a href="${c.payment}" class="btn" style="background:#f59e0b;color:#000" target="_blank">💳 الدفع الإلكتروني / فيزا</a>`;

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>${c.name}</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0;font-family:'Segoe UI',Tahoma,sans-serif}
    body{min-height:100vh;${bgStyle}color:#fff;display:flex;justify-content:center;align-items:center;padding:15px}
    .card{width:100%;max-width:410px;background:rgba(30,41,59,.82);backdrop-filter:blur(14px);padding:28px 20px;border-radius:26px;text-align:center;border:1px solid rgba(255,255,255,.12);box-shadow:0 20px 45px rgba(0,0,0,.5)}
    .btn{display:block;width:100%;padding:14px;margin-top:11px;border-radius:14px;text-decoration:none;color:#fff;font-weight:bold;font-size:15px;border:none;cursor:pointer}
  </style>
</head>
<body>
  <div class="card">
    ${logoHtml}
    <h2>${c.name}</h2>
