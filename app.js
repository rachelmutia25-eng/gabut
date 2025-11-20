// public/app.js
const API = '';
let token = localStorage.getItem('token') || null;
let user = JSON.parse(localStorage.getItem('user') || 'null');

const app = document.getElementById('app');

function setAuth(t, u) {
  token = t; user = u;
  if (t) {
    localStorage.setItem('token', t);
    localStorage.setItem('user', JSON.stringify(u));
    document.getElementById('btn-login').style.display='none';
    document.getElementById('btn-logout').style.display='inline-block';
  } else {
    localStorage.removeItem('token'); localStorage.removeItem('user');
    document.getElementById('btn-login').style.display='inline-block';
    document.getElementById('btn-logout').style.display='none';
  }
}

document.getElementById('btn-home').onclick = () => renderHome();
document.getElementById('btn-articles').onclick = () => renderArticles();
document.getElementById('btn-doctors').onclick = () => renderDoctors();
document.getElementById('btn-bookings').onclick = () => renderBookings();
document.getElementById('btn-chat').onclick = () => renderChat();
document.getElementById('btn-login').onclick = () => renderAuth();
document.getElementById('btn-logout').onclick = () => { setAuth(null,null); renderHome(); };

renderHome();

function renderHome(){
  app.innerHTML = `
    <div class="card">
      <h2>Selamat datang di AlaDoc — Pink Edition</h2>
      <p class="meta">Lomba demo — fitur: login, artikel, booking dokter, konsultasi realtime.</p>
      <div style="margin-top:12px" id="intro-ctn"></div>
    </div>
  `;
  document.getElementById('intro-ctn').innerHTML = `
    <div class="grid">
      <div class="card"><h3>Rapi & Cerah</h3><p>Desain tema pink/white, simple untuk presentasi.</p></div>
      <div class="card"><h3>Booking Dokter</h3><p>Cari dokter dan buat janji secara cepat.</p></div>
      <div class="card"><h3>Konsultasi Realtime</h3><p>Chat live via WebSocket (socket.io).</p></div>
    </div>`;
}

async function renderArticles(){
  app.innerHTML = '<div class="card"><h3>Articles</h3><div id="articles-list">Loading...</div></div>';
  const res = await fetch('/api/articles');
  const list = await res.json();
  const el = document.getElementById('articles-list');
  el.innerHTML = list.map(a => `
    <div class="card">
      <h4>${a.title}</h4>
      <p class="meta">${a.summary || ''}</p>
      <button class="btn" onclick="viewArticle(${a.id})">Baca</button>
    </div>
  `).join('');
}

window.viewArticle = async (id) => {
  const r = await fetch('/api/articles/' + id);
  const a = await r.json();
  app.innerHTML = `<div class="card"><button onclick="renderArticles()" class="btn" style="background:#fff;color:var(--pink);border:1px solid var(--pink)">Back</button>
    <h2>${a.title}</h2><p class="meta">Published</p><div style="margin-top:12px">${a.content}</div></div>`;
}

async function renderDoctors(){
  app.innerHTML = '<div class="card"><h3>Doctors</h3><div id="doctors-list">Loading...</div></div>';
  const res = await fetch('/api/doctors');
  const list = await res.json();
  const el = document.getElementById('doctors-list');
  el.innerHTML = list.map(d => `
    <div class="card">
      <h4>${d.name}</h4>
      <p class="meta">${d.specialty} · Fee: Rp ${d.fee}</p>
      <p><button class="btn" onclick="bookDoctor(${d.id})">Book</button></p>
    </div>
  `).join('');
}

window.bookDoctor = (doctorId) => {
  if (!token) return renderAuth();
  app.innerHTML = `<div class="card"><h3>Booking Dokter</h3>
    <form id="booking-form">
      <input type="hidden" name="doctorId" value="${doctorId}">
      <div class="form-row"><input name="date" class="input" type="datetime-local" required></div>
      <div class="form-row"><textarea name="note" class="input" placeholder="Keluhan singkat (opsional)"></textarea></div>
      <button class="btn">Konfirmasi Booking</button>
    </form></div>`;
  document.getElementById('booking-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = { doctorId: fd.get('doctorId'), date: fd.get('date'), note: fd.get('note') };
    const res = await fetch('/api/bookings', {
      method:'POST', headers: { 'Content-Type':'application/json', 'Authorization':'Bearer '+token },
      body: JSON.stringify(payload)
    });
    const j = await res.json();
    if (j.error) return alert('Error: '+j.error);
    alert('Booking berhasil! ID: '+j.booking.id);
    renderBookings();
  };
}

async function renderBookings(){
  if (!token) return renderAuth();
  app.innerHTML = '<div class="card"><h3>My Bookings</h3><div id="mybook">Loading...</div></div>';
  const res = await fetch('/api/bookings', { headers:{ Authorization:'Bearer '+token } });
  const list = await res.json();
  document.getElementById('mybook').innerHTML = list.length ? list.map(b => `
    <div class="card">
      <div class="meta">Booking ID ${b.id} · ${b.status}</div>
      <div>Tanggal: ${new Date(b.date).toLocaleString()}</div>
      <div>Note: ${b.note}</div>
    </div>
  `).join('') : '<p>Tidak ada booking.</p>';
}

function renderAuth(){
  app.innerHTML = `<div class="card"><h3>Login / Register</h3>
    <div style="display:flex;gap:12px;flex-wrap:wrap">
      <div style="flex:1;min-width:260px">
        <h4>Login</h4>
        <form id="form-login">
          <input name="username" class="input" placeholder="username" required>
          <input name="password" type="password" class="input" placeholder="password" required>
          <button class="btn">Login</button>
        </form>
      </div>
      <div style="flex:1;min-width:260px">
        <h4>Register</h4>
        <form id="form-reg">
          <input name="username" class="input" placeholder="username" required>
          <input name="name" class="input" placeholder="nama">
          <input name="password" type="password" class="input" placeholder="password" required>
          <button class="btn">Register</button>
        </form>
      </div>
    </div>
  </div>`;

  document.getElementById('form-login').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const res = await fetch('/api/auth/login', {
      method:'POST', headers: { 'Content-Type':'application/json' },
      body: JSON.stringify({ username: fd.get('username'), password: fd.get('password') })
    });
    const j = await res.json();
    if (j.error) return alert('Login failed: '+j.error);
    setAuth(j.token, j.user);
    alert('Login sukses, selamat ' + j.user.name);
    renderHome();
  };

  document.getElementById('form-reg').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const res = await fetch('/api/auth/register', {
      method:'POST', headers: { 'Content-Type':'application/json' },
      body: JSON.stringify({ username: fd.get('username'), password: fd.get('password'), name: fd.get('name') })
    });
    const j = await res.json();
    if (j.error) return alert('Register failed: '+j.error);
    setAuth(j.token, j.user);
    alert('Register sukses. Selamat ' + j.user.name);
    renderHome();
  };
}

function renderChat(){
  if (!token) return renderAuth();
  app.innerHTML = `<div class="card">
    <h3>Konsultasi Realtime</h3>
    <div class="chat-window card">
      <div id="messages" class="messages"></div>
      <div style="display:flex;gap:8px;padding:10px">
        <input id="msg-input" class="input" placeholder="Tulis pesan...">
        <button id="send-btn" class="btn">Kirim</button>
      </div>
    </div>
    <div style="margin-top:10px">
      <small class="meta">Room id will be your user id for demo</small>
    </div>
  </div>`;

  const socket = io();
  const room = 'room-user-' + user.id;
  socket.emit('join', { room, user: user.name || user.username });

  const messages = document.getElementById('messages');
  function appendMsg(u, text, isMe=false){
    const d = document.createElement('div');
    d.className = 'msg' + (isMe? ' me':'');
    d.innerHTML = `<div><strong>${u}</strong> <div class="small">${new Date().toLocaleTimeString()}</div></div><div>${text}</div>`;
    messages.appendChild(d);
    messages.scrollTop = messages.scrollHeight;
  }

  socket.on('system', (d)=> appendMsg('System', d.message));
  socket.on('message', (m)=> appendMsg(m.user, m.text, m.user === user.name));

  document.getElementById('send-btn').onclick = async () => {
    const txt = document.getElementById('msg-input').value.trim();
    if (!txt) return;
    // send to socket
    socket.emit('message', { room, user: user.name || user.username, text: txt });
    appendMsg(user.name || user.username, txt, true);
    document.getElementById('msg-input').value = '';

    // also call AI suggestion endpoint for "pakai ai" demo
    try {
      const res = await fetch('/api/ai/suggest', {
        method:'POST',
        headers: { 'Content-Type':'application/json', 'Authorization':'Bearer '+token },
        body: JSON.stringify({ prompt: txt })
      });
      const j = await res.json();
      if (j.reply) {
        appendMsg('AI Assistant', j.reply, false);
      }
    } catch(e){
      console.warn('AI call failed', e);
    }
  };
}
