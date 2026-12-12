'use strict';
/* ================= MenuPro – script.js =================
   1 Helpers · 2 Data/LocalStorage · 3 Auth · 4 Forms · 5 Views · 6 Actions · 7 Boot */

/* ---------- 1. Helpers ---------- */
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const money = n => '₹' + Math.round(n), now = () => new Date().toLocaleString();
const EMO = ['🍽️','🍅','🧀','🍗','🍕','🍛','🥗','🍮','🍰','☕','🍔','🍜','🥤'];
const dlg = $('#dlg');
function toast(m) { const t = document.createElement('div'); t.id = 'toast'; t.textContent = m; document.body.append(t); setTimeout(() => t.remove(), 2200); }

/* ---------- 2. Data + LocalStorage ---------- */
const K = 'menupro_db';
const seed = () => ({
  cats: [['c1','Starters'],['c2','Mains'],['c3','Desserts'],['c4','Drinks']].map(([id, name]) => ({ id, name })),
  tags: ['Vegetarian','Non-Vegetarian','Vegan','Gluten-Free','Dairy-Free','Spicy',"Chef's Special"],
  items: [
    ['Bruschetta','Toasted bread, tomato, basil',180,'c1','🍅',['Vegetarian'],1,34],
    ['Paneer Tikka','Charred cottage cheese, mint dip',260,'c1','🧀',['Vegetarian','Spicy'],1,52],
    ['Chicken Wings','Crispy wings, hot glaze',320,'c1','🍗',['Non-Vegetarian','Spicy'],1,41],
    ['Margherita Pizza','Wood-fired, fresh mozzarella',350,'c2','🍕',['Vegetarian'],1,63],
    ['Butter Chicken','Creamy tomato gravy, naan',420,'c2','🍛',['Non-Vegetarian',"Chef's Special"],1,75],
    ['Buddha Bowl','Quinoa, roasted veggies, tahini',330,'c2','🥗',['Vegan','Gluten-Free','Dairy-Free'],1,22],
    ['Gulab Jamun','Warm syrup dumplings',140,'c3','🍮',['Vegetarian'],1,48],
    ['Lava Cake','Molten chocolate centre',220,'c3','🍰',['Vegetarian'],0,30],
    ['Cold Coffee','Iced, creamy, strong',150,'c4','☕',['Vegetarian'],1,58]
  ].map(([name, desc, price, cat, img, tags, avail, sold], i) => ({ id: 'i' + i, name, desc, price, cat, img, tags, avail: !!avail, sold, disc: name === 'Gulab Jamun' ? 10 : 0, offer: name === 'Gulab Jamun' ? 'Festive offer' : '', special: name === 'Margherita Pizza' })),
  inv: [['Paneer',12,5,'kg'],['Chicken',4,6,'kg'],['Tomatoes',20,8,'kg'],['Cocoa powder',0,2,'kg'],['Milk',15,6,'L'],['Coffee beans',7,3,'kg']].map(([name, qty, min, unit], i) => ({ id: 'n' + i, name, qty, min, unit })),
  versions: [], acts: [{ t: now(), msg: 'Sample data loaded' }],
  sales: [42, 55, 48, 70, 92, 120, 98],
  users: [{ name: 'Demo Admin', email: 'admin@menupro.com', pw: btoa('admin123'), role: 'Admin' }]
});
function load() { try { return JSON.parse(localStorage.getItem(K)) || seed(); } catch (e) { return seed(); } } // corrupt data → reseed
const save = () => { try { localStorage.setItem(K, JSON.stringify(db)); } catch (e) { toast('Storage full – use smaller images'); } };
let db = load(), me = null, view = 'dashboard', m = { q: '', cat: 'all', tag: '' }, charts = {};
const cat = id => db.cats.find(c => c.id === id), item = id => db.items.find(i => i.id === id), inv = id => db.inv.find(i => i.id === id);
const catName = id => cat(id)?.name || '—', final = i => i.price * (1 - (i.disc || 0) / 100);
const stock = i => i.qty <= 0 ? ['out', 'Out of stock'] : i.qty <= i.min ? ['low', 'Low stock'] : ['ok', 'In stock'];
const log = msg => { db.acts.unshift({ t: now(), msg: `${msg} (${me?.name})` }); db.acts = db.acts.slice(0, 25); };
const ver = (name, field, from, to) => db.versions.unshift({ t: now(), item: name, field, from: String(from), to: String(to), user: me?.name });
const need = () => me.role === 'Staff' ? (toast('Staff accounts cannot do this'), false) : true; // role demo

/* ---------- 3. Demo authentication ---------- */
$$('.tabs button').forEach(b => b.onclick = () => {
  $$('.tabs button').forEach(x => x.classList.toggle('on', x === b));
  $('#loginF').hidden = b.dataset.t !== 'login'; $('#regF').hidden = b.dataset.t !== 'reg'; $('#aerr').textContent = '';
});
$('#loginF').onsubmit = e => {
  e.preventDefault();
  const u = db.users.find(u => u.email === $('#le').value.trim().toLowerCase() && u.pw === btoa($('#lp').value));
  if (!u) return $('#aerr').textContent = 'Invalid email or password.';
  localStorage.setItem('menupro_user', u.email); start();
};
$('#regF').onsubmit = e => {
  e.preventDefault(); const email = $('#re').value.trim().toLowerCase(), name = $('#rn').value.trim();
  if (name.length < 2) return $('#aerr').textContent = 'Enter your full name.';
  if ($('#rp').value.length < 6) return $('#aerr').textContent = 'Password needs at least 6 characters.';
  if (db.users.some(u => u.email === email)) return $('#aerr').textContent = 'Email already registered.';
  db.users.push({ name, email, pw: btoa($('#rp').value), role: $('#rr').value }); save();
  localStorage.setItem('menupro_user', email); start();
};
$('#out').onclick = () => { localStorage.removeItem('menupro_user'); location.reload(); };
function start() {
  me = db.users.find(u => u.email === localStorage.getItem('menupro_user')); if (!me) return;
  $('#auth').hidden = true; $('#app').hidden = false; $('#who').textContent = `${me.name} · ${me.role}`; go('dashboard');
}

/* ---------- 4. Reusable form builder (modal + validation) ---------- */
function fld(x, v) {
  const id = 'f_' + x.k;
  if (x.t === 'textarea') return `<label>${x.l}<textarea id="${id}" rows="2">${esc(v)}</textarea></label>`;
  if (x.t === 'select') return `<label>${x.l}<select id="${id}">${x.opts.map(o => `<option value="${esc(o[0])}" ${o[0] == v ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`;
  if (x.t === 'checks') return `<label>${x.l}</label><div class="checks">${x.opts.map(o => `<label><input type="checkbox" name="${x.k}" value="${esc(o)}" ${(v || []).includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>`;
  if (x.t === 'check') return `<label><input type="checkbox" id="${id}" style="width:auto" ${v ? 'checked' : ''}> ${x.l}</label>`;
  if (x.t === 'image') return `<label>${x.l}<select id="${id}_e">${String(v).startsWith('data:') ? '<option value="keep">📷 Keep uploaded photo</option>' : ''}${EMO.map(e => `<option ${e == v ? 'selected' : ''}>${e}</option>`).join('')}</select></label><label>…or upload a photo<input type="file" id="${id}" accept="image/*"></label>`;
  return `<label>${x.l}<input id="${id}" type="${x.t}" step="any" value="${esc(v)}"></label>`;
}
// Resize uploaded images so they fit in LocalStorage
const readImg = f => new Promise((ok, no) => { const r = new FileReader(); r.onerror = no; r.onload = () => { const i = new Image(); i.onerror = no; i.onload = () => { const c = document.createElement('canvas'), s = Math.min(1, 320 / i.width); c.width = i.width * s; c.height = i.height * s; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .7)); }; i.src = r.result; }; r.readAsDataURL(f); });
async function collect(fields, vals) {
  const o = {};
  for (const x of fields) {
    const el = $('#f_' + x.k);
    if (x.t === 'checks') o[x.k] = $$(`[name=${x.k}]:checked`).map(c => c.value);
    else if (x.t === 'check') o[x.k] = el.checked;
    else if (x.t === 'image') { const s = $('#f_' + x.k + '_e').value; o[x.k] = el.files[0] ? await readImg(el.files[0]) : s === 'keep' ? vals[x.k] : s; }
    else if (x.t === 'number') { const n = parseFloat(el.value); o[x.k] = isNaN(n) && !x.req ? 0 : n; }
    else o[x.k] = el.value.trim();
  }
  return o;
}
function check(fields, o) {
  for (const x of fields) {
    const v = o[x.k];
    if (x.req && (v === '' || (x.t === 'number' && isNaN(v)))) return `${x.l} is required.`;
    if (x.min != null && v < x.min) return `${x.l} must be at least ${x.min}.`;
    if (x.max != null && v > x.max) return `${x.l} must be at most ${x.max}.`;
  }
}
// form(title, fields, existing values, onSave) – onSave may return an error string
function form(title, fields, vals, ok) {
  vals = vals || {};
  $('#frm').innerHTML = `<h3>${title}</h3>` + fields.map(x => fld(x, vals[x.k])).join('') + `<p class="err" id="ferr"></p><div class="row"><button type="button" class="btn ghost" id="fx">Cancel</button><button class="btn">Save</button></div>`;
  $('#fx').onclick = () => dlg.close();
  $('#frm').onsubmit = async e => {
    e.preventDefault();
    try {
      const o = await collect(fields, vals), bad = check(fields, o) || ok(o);
      if (bad) return $('#ferr').textContent = bad;
      dlg.close(); save(); render();
    } catch (x) { $('#ferr').textContent = 'Could not process that (image?). Try a smaller JPG/PNG.'; }
  };
  dlg.showModal();
}
const CF = [{ k: 'name', t: 'text', l: 'Category name', req: 1 }];
const IF = () => [
  { k: 'img', t: 'image', l: 'Food image' }, { k: 'name', t: 'text', l: 'Food name', req: 1 }, { k: 'desc', t: 'textarea', l: 'Description' },
  { k: 'price', t: 'number', l: 'Price (₹)', req: 1, min: 1 }, { k: 'cat', t: 'select', l: 'Category', opts: db.cats.map(c => [c.id, c.name]) },
  { k: 'tags', t: 'checks', l: 'Dietary tags', opts: db.tags }, { k: 'avail', t: 'check', l: 'Available' }];
const PF = [{ k: 'price', t: 'number', l: 'Price (₹)', req: 1, min: 1 }, { k: 'disc', t: 'number', l: 'Discount %', min: 0, max: 90 }, { k: 'offer', t: 'text', l: 'Special offer text (optional)' }];
const NF = [{ k: 'name', t: 'text', l: 'Ingredient', req: 1 }, { k: 'qty', t: 'number', l: 'Stock quantity', req: 1, min: 0 }, { k: 'min', t: 'number', l: 'Low-stock level', req: 1, min: 0 }, { k: 'unit', t: 'text', l: 'Unit (kg, L…)' }];

/* ---------- 5. Views (each returns an HTML string) ---------- */
const pic = i => `<div class="pic">${String(i.img).startsWith('data:') ? `<img src="${i.img}" alt="${esc(i.name)}">` : i.img}</div>`;
const tagsH = i => i.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('');
const priceH = i => `<span class="price">${money(final(i))}</span> ${i.disc ? `<s>${money(i.price)}</s> <span class="tag">-${i.disc}%</span>` : ''}${i.offer ? `<br><span class="tag">🎁 ${esc(i.offer)}</span>` : ''}`;
const empty = t => `<p class="note">${t}</p>`;
const badge = s => `<span class="badge b-${s[0]}">${s[1]}</span>`;

function foodCard(i, admin) {
  const a = admin
    ? `<button class="btn sm" data-a="edit-item" data-id="${i.id}">Edit</button><button class="btn sm ghost" data-a="toggle-item" data-id="${i.id}">${i.avail ? 'Mark out' : 'Mark available'}</button><button class="btn sm ghost" data-a="special" data-id="${i.id}">${i.special ? '★ Unspecial' : '☆ Daily special'}</button><button class="btn sm red" data-a="del-item" data-id="${i.id}">Delete</button>`
    : (i.avail ? `<button class="btn sm" data-a="order" data-id="${i.id}">Order (demo)</button>` : '<span class="badge b-out">Sold out</span>');
  return `<article class="card food">${pic(i)}<div class="in"><h3>${esc(i.name)} ${i.special ? '⭐' : ''}</h3><p>${esc(i.desc)}</p>${tagsH(i)}<div>${priceH(i)}</div>${admin ? `<p>${esc(catName(i.cat))} · ${i.avail ? 'Available' : 'Unavailable'}</p>` : ''}<div class="acts">${a}</div></div></article>`;
}
const popular = n => [...db.items].sort((a, b) => b.sold - a.sold).slice(0, n);
const alerts = () => db.inv.filter(i => i.qty <= i.min);

const V = {
  dashboard: () => `<div class="grid">${[['Total menu items', db.items.length], ['Categories', db.cats.length], ['Available items', db.items.filter(i => i.avail).length], ['Out-of-stock items', db.items.filter(i => !i.avail).length]].map(([l, n]) => `<div class="card stat"><b>${n}</b><span>${l}</span></div>`).join('')}</div>
  <div class="g2"><div class="card"><h3>🔥 Popular items</h3><ul class="l">${popular(5).map(i => `<li>${esc(i.name)}<b>${i.sold} sold</b></li>`).join('')}</ul></div>
  <div class="card"><h3>⚠️ Inventory alerts</h3><ul class="l">${alerts().map(i => `<li>${esc(i.name)} (${i.qty} ${esc(i.unit)})${badge(stock(i))}</li>`).join('') || '<li>All stock levels are healthy.</li>'}</ul></div>
  <div class="card"><h3>🕒 Recent activities</h3><ul class="l">${db.acts.slice(0, 8).map(a => `<li><span>${esc(a.msg)}</span><small>${esc(a.t)}</small></li>`).join('')}</ul></div></div>`,

  categories: () => `<div class="bar"><button class="btn" data-a="add-cat">+ Add category</button></div><div class="card tw"><table><tr><th>Name</th><th>Items</th><th>Actions</th></tr>${db.cats.map(c => `<tr><td>${esc(c.name)}</td><td>${db.items.filter(i => i.cat === c.id).length}</td><td class="acts"><button class="btn sm" data-a="edit-cat" data-id="${c.id}">Edit</button><button class="btn sm red" data-a="del-cat" data-id="${c.id}">Delete</button></td></tr>`).join('')}</table></div>`,

  items: () => `<div class="bar"><button class="btn" data-a="add-item">+ Add food item</button></div><div class="grid">${db.items.map(i => foodCard(i, true)).join('') || empty('No items yet. Add your first dish.')}</div>`,

  menu: () => `<div class="bar noprint"><input id="mq" type="search" placeholder="🔍 Search dishes…" value="${esc(m.q)}"><select id="mt"><option value="">All dietary tags</option>${db.tags.map(t => `<option ${t === m.tag ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><button class="btn ghost" data-a="qr">QR code</button><button class="btn" data-a="print">Export PDF</button></div>
  <div class="chips noprint"><button data-a="chip" data-id="all" class="${m.cat === 'all' ? 'on' : ''}">All</button>${db.cats.map(c => `<button data-a="chip" data-id="${c.id}" class="${m.cat === c.id ? 'on' : ''}">${esc(c.name)}</button>`).join('')}</div>
  <div id="extra"></div><div class="grid" id="mg"></div>`,

  pricing: () => `<div class="card tw"><table><tr><th>Item</th><th>Base</th><th>Discount</th><th>Offer</th><th>Final</th><th></th></tr>${db.items.map(i => `<tr><td>${esc(i.name)}</td><td>${money(i.price)}</td><td>${i.disc}%</td><td>${esc(i.offer) || '—'}</td><td><b>${money(final(i))}</b></td><td><button class="btn sm" data-a="price" data-id="${i.id}">Update</button></td></tr>`).join('')}</table></div>`,

  inventory: () => `<div class="bar"><button class="btn" data-a="add-inv">+ Add ingredient</button></div><div class="card tw"><table><tr><th>Ingredient</th><th>Stock</th><th>Low at</th><th>Status</th><th>Actions</th></tr>${db.inv.map(i => `<tr><td>${esc(i.name)}</td><td>${i.qty} ${esc(i.unit)}</td><td>${i.min}</td><td>${badge(stock(i))}</td><td class="acts"><button class="btn sm ghost" data-a="inv-" data-id="${i.id}">−</button><button class="btn sm ghost" data-a="inv+" data-id="${i.id}">+</button><button class="btn sm" data-a="edit-inv" data-id="${i.id}">Edit</button><button class="btn sm red" data-a="del-inv" data-id="${i.id}">Delete</button></td></tr>`).join('')}</table></div>`,

  tags: () => `<div class="bar"><button class="btn" data-a="add-tag">+ Add tag</button></div><div class="grid">${db.tags.map(t => `<div class="card"><h3>🏷️ ${esc(t)}</h3><p>${db.items.filter(i => i.tags.includes(t)).length} dishes</p><button class="btn sm red" data-a="del-tag" data-id="${esc(t)}">Delete</button></div>`).join('')}</div>`,

  versions: () => `<div class="card tw"><table><tr><th>When</th><th>Item</th><th>Field</th><th>Previous</th><th>Current</th><th>By</th></tr>${db.versions.map(v => `<tr><td>${esc(v.t)}</td><td>${esc(v.item)}</td><td>${esc(v.field)}</td><td>${esc(v.from)}</td><td>${esc(v.to)}</td><td>${esc(v.user)}</td></tr>`).join('') || `<tr><td colspan="6">${empty('No changes yet. Edit a dish or price to create history.')}</td></tr>`}</table></div>`,

  analytics: () => typeof Chart === 'undefined' ? empty('Chart.js could not load. Check your internet connection.') : `<div class="g2"><div class="card"><h3>Popular items</h3><canvas id="c1"></canvas></div><div class="card"><h3>Units sold by category</h3><canvas id="c2"></canvas></div><div class="card"><h3>Sales trend (sample week)</h3><canvas id="c3"></canvas></div></div>`,

  reports: () => `<div class="bar"><button class="btn" data-a="print">🖨️ Print / Save as PDF</button></div><div class="card tw"><h3>Menu report</h3><table><tr><th>Item</th><th>Category</th><th>Price</th><th>Final</th><th>Status</th><th>Tags</th></tr>${db.items.map(i => `<tr><td>${esc(i.name)}</td><td>${esc(catName(i.cat))}</td><td>${money(i.price)}</td><td>${money(final(i))}</td><td>${i.avail ? 'Available' : 'Out'}</td><td>${esc(i.tags.join(', '))}</td></tr>`).join('')}</table></div>
  <div class="card tw" style="margin-top:16px"><h3>Inventory report</h3><table><tr><th>Ingredient</th><th>Qty</th><th>Low at</th><th>Status</th></tr>${db.inv.map(i => `<tr><td>${esc(i.name)}</td><td>${i.qty} ${esc(i.unit)}</td><td>${i.min}</td><td>${stock(i)[1]}</td></tr>`).join('')}</table></div><p class="note">Generated ${esc(now())}</p>`
};
// Digital-menu grid is refreshed separately so the search box keeps focus while typing
function menuGrid() {
  const q = m.q.toLowerCase(), list = db.items.filter(i => (m.cat === 'all' || i.cat === m.cat) && (!m.tag || i.tags.includes(m.tag)) && (i.name + i.desc).toLowerCase().includes(q));
  $('#mg').innerHTML = list.map(i => foodCard(i, false)).join('') || empty('No dishes match. Clear the search or filters.');
  const sp = db.items.filter(i => i.special && i.avail), rec = popular(6).filter(i => i.avail).slice(0, 3);
  $('#extra').innerHTML = q || m.tag || m.cat !== 'all' ? '' : `<div class="card noprint" style="margin-bottom:16px"><b>⭐ Daily specials:</b> ${sp.map(i => esc(i.name)).join(', ') || 'none today'}<br><b>👍 Recommended (most ordered):</b> ${rec.map(i => esc(i.name)).join(', ')}</div>`;
}
function mk(id, cfg) { charts[id]?.destroy(); charts[id] = new Chart($('#' + id), cfg); }
function drawCharts() {
  if (typeof Chart === 'undefined') return;
  const pop = popular(6), cs = db.cats.map(c => db.items.filter(i => i.cat === c.id).reduce((s, i) => s + i.sold, 0));
  mk('c1', { type: 'bar', data: { labels: pop.map(i => i.name), datasets: [{ label: 'Units sold', data: pop.map(i => i.sold), backgroundColor: '#E11D48' }] } });
  mk('c2', { type: 'doughnut', data: { labels: db.cats.map(c => c.name), datasets: [{ data: cs, backgroundColor: ['#E11D48', '#FB7185', '#FDA4AF', '#1F2937'] }] } });
  mk('c3', { type: 'line', data: { labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], datasets: [{ label: 'Orders', data: db.sales, borderColor: '#E11D48', backgroundColor: '#FCE7F3', fill: true, tension: .4 }] } });
}

/* ---------- 6. Actions (event delegation: buttons carry data-a / data-id) ---------- */
const A = {
  'add-cat': () => form('Add category', CF, {}, o => { if (db.cats.some(c => c.name.toLowerCase() === o.name.toLowerCase())) return 'That category already exists.'; db.cats.push({ id: uid(), name: o.name }); log('Added category ' + o.name); }),
  'edit-cat': id => { const c = cat(id); form('Edit category', CF, c, o => { log(`Renamed category ${c.name} → ${o.name}`); c.name = o.name; }); },
  'del-cat': id => { if (!need()) return; if (db.items.some(i => i.cat === id)) return toast('Move or delete its dishes first'); if (confirm('Delete this category?')) { log('Deleted category ' + catName(id)); db.cats = db.cats.filter(c => c.id !== id); done(); } },
  'add-item': () => { if (!db.cats.length) return toast('Add a category first'); form('Add food item', IF(), { avail: true, img: '🍽️', tags: [] }, o => { db.items.push({ id: uid(), ...o, disc: 0, offer: '', special: false, sold: 0 }); log('Added dish ' + o.name); ver(o.name, 'created', '—', money(o.price)); }); },
  'edit-item': id => { const it = item(id); form('Edit food item', IF(), it, o => {
    if (me.role === 'Staff' && o.price !== it.price) return 'Staff cannot change prices.';
    ['name', 'desc', 'price', 'avail'].forEach(k => o[k] !== it[k] && ver(it.name, k, it[k], o[k]));
    if (o.cat !== it.cat) ver(it.name, 'category', catName(it.cat), catName(o.cat));
    if (o.tags.join() !== it.tags.join()) ver(it.name, 'tags', it.tags.join(', ') || 'none', o.tags.join(', ') || 'none');
    Object.assign(it, o); log('Edited dish ' + it.name); }); },
  'del-item': id => { if (!need()) return; const i = item(id); if (confirm(`Delete "${i.name}"?`)) { ver(i.name, 'deleted', money(i.price), '—'); log('Deleted dish ' + i.name); db.items = db.items.filter(x => x.id !== id); done(); } },
  'toggle-item': id => { const i = item(id); ver(i.name, 'availability', i.avail, !i.avail); i.avail = !i.avail; log(`${i.name} marked ${i.avail ? 'available' : 'out of stock'}`); done(); },
  special: id => { const i = item(id); i.special = !i.special; log(`${i.name} ${i.special ? 'added to' : 'removed from'} daily specials`); done(); },
  price: id => { if (!need()) return; const i = item(id); form('Update pricing – ' + esc(i.name), PF, i, o => { ver(i.name, 'price/discount/offer', `${money(i.price)}, ${i.disc}%, ${i.offer || 'none'}`, `${money(o.price)}, ${o.disc}%, ${o.offer || 'none'}`); Object.assign(i, o); log('Updated pricing for ' + i.name); }); },
  'add-inv': () => form('Add ingredient', NF, { unit: 'kg' }, o => { db.inv.push({ id: uid(), ...o }); log('Added ingredient ' + o.name); }),
  'edit-inv': id => { const i = inv(id); form('Edit ingredient', NF, i, o => { Object.assign(i, o); log('Edited ingredient ' + i.name); }); },
  'del-inv': id => { if (!need()) return; const i = inv(id); if (confirm(`Delete ${i.name}?`)) { db.inv = db.inv.filter(x => x.id !== id); log('Deleted ingredient ' + i.name); done(); } },
  'inv+': id => { inv(id).qty++; done(); },
  'inv-': id => { const i = inv(id); i.qty = Math.max(0, i.qty - 1); done(); },
  'add-tag': () => form('Add dietary tag', [{ k: 'name', t: 'text', l: 'Tag name', req: 1 }], {}, o => { if (db.tags.some(t => t.toLowerCase() === o.name.toLowerCase())) return 'Tag already exists.'; db.tags.push(o.name); log('Added tag ' + o.name); }),
  'del-tag': t => { if (!need()) return; if (confirm(`Delete tag "${t}" from all dishes?`)) { db.tags = db.tags.filter(x => x !== t); db.items.forEach(i => i.tags = i.tags.filter(x => x !== t)); log('Deleted tag ' + t); done(); } },
  chip: id => { m.cat = id; render(); },
  order: id => { const i = item(id); i.sold++; db.sales[6]++; log(`Demo order: ${i.name}`); save(); toast(`Ordered ${i.name} 🎉`); menuGrid(); },
  print: () => window.print(),
  qr: () => { $('#frm').innerHTML = `<h3>Scan to open the menu</h3><div id="qr" style="display:grid;place-items:center;margin:14px"></div><p class="note">${esc(location.href.split('#')[0])}</p><div class="row"><button type="button" class="btn" id="fx">Close</button></div>`; $('#fx').onclick = () => dlg.close(); dlg.showModal(); try { new QRCode($('#qr'), { text: location.href.split('#')[0], width: 180, height: 180 }); } catch (e) { $('#qr').textContent = 'QR library failed to load (check internet).'; } }
};
const done = () => { save(); render(); };
$('#view').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { try { A[b.dataset.a](b.dataset.id); } catch (x) { console.error(x); toast('Something went wrong'); } } });
$('#view').addEventListener('input', e => { if (e.target.id === 'mq') { m.q = e.target.value; menuGrid(); } });
$('#view').addEventListener('change', e => { if (e.target.id === 'mt') { m.tag = e.target.value; menuGrid(); } });

/* ---------- 7. Navigation, theme, boot ---------- */
function go(v) { view = v; $('#side').classList.remove('open'); render(); }
function render() {
  $$('#side nav button').forEach(b => { const on = b.dataset.v === view; b.classList.toggle('on', on); if (on) $('#title').textContent = b.textContent.slice(3); });
  $('#view').innerHTML = V[view]();
  if (view === 'menu') menuGrid(); if (view === 'analytics') drawCharts();
}
$('#side nav').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };
$('#burger').onclick = () => $('#side').classList.toggle('open');
const setTheme = t => { document.documentElement.dataset.theme = t; $('#theme').textContent = t === 'dark' ? '☀️' : '🌙'; localStorage.setItem('menupro_theme', t); };
$('#theme').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
setTheme(localStorage.getItem('menupro_theme') || 'light');
if (localStorage.getItem('menupro_user')) start();