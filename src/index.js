export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    await env.DB.prepare("CREATE TABLE IF NOT EXISTS cards (slug TEXT PRIMARY KEY, name TEXT, title TEXT, bio TEXT, phone TEXT, whatsapp TEXT, facebook TEXT, instagram TEXT, tiktok TEXT, location TEXT, payment TEXT, color TEXT, logo TEXT, bg TEXT)").run();

    if (path.startsWith('/c/')) {
      const slug = decodeURIComponent(path.replace('/c/', '').replace(/\/$/, ''));
      const card = await env.DB.prepare('SELECT * FROM cards WHERE slug = ?').bind(slug).first();
      if (!card) {
        return new Response('<h2 dir="rtl" style="font-family:Tahoma;text-align:center;margin-top:50px">❌ هذه البطاقة غير مسجلة!</h2>', {
          status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }
      return new Response(renderPublicCard(card), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    if (path.startsWith('/api/get/')) {
      const slug = decodeURIComponent(path.replace('/api/get/', '').trim().toLowerCase());
      const card = await env.DB.prepare('SELECT * FROM cards WHERE slug = ?').bind(slug).first();
      if (!card) return new Response(JSON.stringify({ error: 'العميل غير موجود' }), { status: 404 });
      return new Response(JSON.stringify(card), { headers: { 'Content-Type': 'application/json' } });
    }

    if (path === '/api/save' && request.method === 'POST') {
      try {
        const data = await request.json();
        if (env.ADMIN_TOKEN && data.token !== env.ADMIN_TOKEN) {
          return new Response(JSON.stringify({ error: 'كلمة مرور الإدارة غير صحيحة!' }), { status: 401 });
        }
        const cleanSlug = data.slug.trim().toLowerCase();
        await env.DB.prepare("INSERT OR REPLACE INTO cards (slug, name, title, bio, phone, whatsapp, facebook, instagram, tiktok, location, payment, color, logo, bg) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(
          cleanSlug, data.name || '', data.title || '', data.bio || '', data.phone || '', data.whatsapp || '', data.facebook || '', data.instagram || '', data.tiktok || '', data.location || '', data.payment || '', data.color || '#38bdf8', data.logo || '', data.bg || ''
        ).run();
        return new Response(JSON.stringify({ success: true, url: url.origin + '/c/' + cleanSlug }), { headers: { 'Content-Type': 'application/json' } });
      } catch (err) {
        return new Response(JSON.stringify({ error: 'خطأ في الحفظ: ' + err.message }), { status: 500 });
      }
    }

    return new Response(renderAdminDashboard(Boolean(env.ADMIN_TOKEN)), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
};

function renderAdminDashboard(hasToken) {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>إدارة بطاقات NFC</title>
  <style>*{box-sizing:border-box;margin:0;padding:0;font-family:Tahoma,sans-serif}body{background:#0f172a;color:#fff;padding:20px;max-width:500px;margin:auto}.box{background:#1e293b;padding:22px;border-radius:20px;border:1px solid #334155}h1{color:#38bdf8;font-size:20px;text-align:center;margin-bottom:15px}label{display:block;font-size:12px;color:#cbd5e1;margin:8px 0 4px}input,textarea{width:100%;padding:10px;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#fff;font-size:13px}.row{display:grid;grid-template-columns:1fr 1fr;gap:8px}.slug-row{display:flex;gap:8px}.btn-load{background:#3b82f6;color:#fff;border:none;border-radius:8px;padding:0 15px;font-weight:bold;cursor:pointer}.btn-save{width:100%;padding:14px;background:#10b981;color:#fff;border:none;border-radius:10px;font-size:15px;font-weight:bold;margin-top:18px;cursor:pointer}.res{margin-top:15px;padding:12px;background:#0f172a;border-radius:8px;text-align:center;display:none;color:#fde047;word-break:break-all}</style></head>
  <body><div class="box"><h1>⚡ إدارة وتعديل بطاقات NFC</h1>
  ${hasToken ? '<label>🔑 كلمة مرور الإدارة:</label><input type="password" id="token">' : ''}
  <label>🔗 اسم الرابط المختصر للعميل (بالإنجليزية):</label>
  <div class="slug-row"><input type="text" id="slug" placeholder="ideal" dir="ltr"><button class="btn-load" onclick="loadCard()">📥 جلب</button></div>
  <div class="row"><div><label>الاسم:</label><input type="text" id="name"></div><div><label>الوظيفة:</label><input type="text" id="title"></div></div>
  <label>نبذة قصيرة:</label><textarea id="bio" rows="2"></textarea>
  <div class="row"><div><label>اللوجو:</label><input type="file" accept="image/*" onchange="toB64(this,'logo')"></div><div><label>الخلفية:</label><input type="file" accept="image/*" onchange="toB64(this,'bg')"></div></div>
  <div class="row"><div><label>الهاتف:</label><input type="text" id="phone" dir="ltr"></div><div><label>واتساب (بدون +):</label><input type="text" id="whatsapp" dir="ltr"></div></div>
  <label>فيسبوك:</label><input type="text" id="facebook" dir="ltr">
  <label>إنستجرام:</label><input type="text" id="instagram" dir="ltr">
  <label>تيك توك:</label><input type="text" id="tiktok" dir="ltr">
  <label>اللوكيشن:</label><input type="text" id="location" dir="ltr">
  <label>رابط الدفع:</label><input type="text" id="payment" dir="ltr">
  <label>اللون:</label><input type="color" id="color" value="#38bdf8" style="height:38px">
  <button class="btn-save" id="saveBtn" onclick="saveCard()">💾 حفظ ونشر</button><div class="res" id="resBox"></div></div>
  <script>
    let imgs={logo:'',bg:''};
    function toB64(el,k){if(!el.files[0])return;let r=new FileReader();r.onload=e=>{let i=new Image();i.onload=()=>{let c=document.createElement('canvas'),m=250,w=i.width,h=i.height;if(w>m){h*=m/w;w=m}c.width=w;c.height=h;c.getContext('2d').drawImage(i,0,0,w,h);imgs[k]=c.toDataURL('image/jpeg',0.55)};i.src=e.target.result};r.readAsDataURL(el.files[0])}
    async function loadCard(){const slug=document.getElementById('slug').value.trim();if(!slug)return alert('اكتب اسم الرابط أولاً!');const r=await fetch('/api/get/'+encodeURIComponent(slug));if(!r.ok)return alert('❌ العميل غير موجود!');const d=await r.json();['name','title','bio','phone','whatsapp','facebook','instagram','tiktok','location','payment'].forEach(k=>document.getElementById(k).value=d[k]||'');document.getElementById('color').value=d.color||'#38bdf8';imgs.logo=d.logo||'';imgs.bg=d.bg||'';alert('✅ تم جلب البيانات للتعديل');}
    async function saveCard(){const slug=document.getElementById('slug').value.trim();if(!slug)return alert('اكتب اسم الرابط!');const btn=document.getElementById('saveBtn');btn.innerText='⏳ جاري الحفظ...';btn.disabled=true;try{const p={token:document.getElementById('token')?document.getElementById('token').value:'',slug,name:document.getElementById('name').value,title:document.getElementById('title').value,bio:document.getElementById('bio').value,phone:document.getElementById('phone').value,whatsapp:document.getElementById('whatsapp').value,facebook:document.getElementById('facebook').value,instagram:document.getElementById('instagram').value,tiktok:document.getElementById('tiktok').value,location:document.getElementById('location').value,payment:document.getElementById('payment').value,color:document.getElementById('color').value,logo:imgs.logo,bg:imgs.bg};const r=await fetch('/api/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});const res=await r.json();const b=document.getElementById('resBox');b.style.display='block';b.innerHTML=res.success?'✅ تم الحفظ! الرابط:<br><a href="'+res.url+'" target="_blank" style="color:#38bdf8">'+res.url+'</a>':'❌ '+(res.error||'خطأ');}catch(e){alert('خطأ: '+e.message);}btn.innerText='💾 حفظ ونشر';btn.disabled=false;}
  </script></body></html>`;
}

function renderPublicCard(c) {
  const bg = c.bg ? `background:linear-gradient(rgba(9,13,22,.75),rgba(9,13,22,.85)),url('${c.bg}') center/cover fixed;` : 'background:#0f172a;';
  const lg = c.logo ? `<img src="${c.logo}" style="width:110px;height:110px;border-radius:50%;object-fit:cover;border:3px solid ${c.color};margin-bottom:10px">` : '';
  let L = '';
  if(c.facebook) L += `<a href="${c.facebook}" class="b" style="background:#1877F2" target="_blank">📘 فيسبوك</a>`;
  if(c.instagram) L += `<a href="${c.instagram}" class="b" style="background:#E1306C" target="_blank">📸 إنستجرام</a>`;
  if(c.tiktok) L += `<a href="${c.tiktok}" class="b" style="background:#000" target="_blank">🎵 تيك توك</a>`;
  if(c.location) L += `<a href="${c.location}" class="b" style="background:#ef4444" target="_blank">📍 موقعنا على الخريطة</a>`;
  if(c.payment) L += `<a href="${c.payment}" class="b" style="background:#f59e0b;color:#000" target="_blank">💳 الدفع الإلكتروني / فيزا</a>`;

  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${c.name}</title>
  <style>*{box-sizing:border-box;margin:0;padding:0;font-family:Tahoma,sans-serif}body{min-height:100vh;${bg}color:#fff;display:flex;justify-content:center;align-items:center;padding:15px}
  .box{width:100%;max-width:400px;background:rgba(30,41,59,.85);backdrop-filter:blur(10px);padding:25px;border-radius:24px;text-align:center}
  .b{display:block;width:100%;padding:14px;margin-top:10px;border-radius:12px;text-decoration:none;color:#fff;font-weight:bold;border:none;font-size:15px;cursor:pointer}</style></head>
  <body><div class="box">${lg}<h2>${c.name}</h2><p style="color:${c.color};margin:5px 0">${c.title}</p><p style="font-size:13px;color:#cbd5e1;margin-bottom:15px">${c.bio}</p>
  <button class="b" style="background:${c.color};color:#000" onclick="vcf()">👤 حفظ جهة الاتصال</button>
  ${c.phone ? `<a href="tel:${c.phone}" class="b" style="background:#334155">📞 اتصال مباشر</a>` : ''}
  ${c.whatsapp ? `<a href="https://wa.me{c.whatsapp}" class="b" style="background:#25D366">💬 واتساب</a>` : ''}${L}</div>
function vcf(){let v="BEGIN:VCARD\nVERSION:3.0\nFN:${c.name}\nTITLE:${c.title}\nTEL:${c.phone}\nEND:VCARD";let a=document.createElement("a");a.href=URL.createObjectURL(new Blob([v],{type:"text/vcard"}));a.download="${c.name}.vcf";a.click()}`;
}
