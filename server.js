// server.js
require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const axios = require('axios');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// JWT secret (from .env or fallback)
const JWT_SECRET = process.env.JWT_SECRET || 'devsecret';

// In-memory stores
const users = [
  // sample user (password plain for demo only)
  { id: 1, username: 'alice', password: 'password', role: 'patient', name: 'Alice' }
];
let nextUserId = 2;

const doctors = [
  { id: 1, name: 'Dr. Maya Kartika', specialty: 'General Practitioner', fee: 200000, available: true },
  { id: 2, name: 'Dr. Budi Santoso', specialty: 'Pediatrician', fee: 250000, available: true },
  { id: 3, name: 'Dr. Intan Pertiwi', specialty: 'Dermatologist', fee: 220000, available: true }
];

const articles = [
  { id: 1, title: '5 Tips Menjaga Imunitas', summary: 'Ringkasan cepat...', content: 'Isi lengkap artikel tentang imunitas...' },
  { id: 2, title: 'Cara Mengatasi Flu Ringan', summary: 'Gejala dan tips...', content: 'Isi lengkap...' }
];

const bookings = []; // {id, userId, doctorId, date, note, status}
let nextBookingId = 1;

// Helpers
function generateToken(user) {
  return jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '8h' });
}
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: 'Missing token' });
  const token = auth.split(' ')[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// Routes
app.post('/api/auth/register', (req, res) => {
  const { username, password, name } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'username & password required' });
  if (users.find(u => u.username === username)) return res.status(400).json({ error: 'username taken' });
  const user = { id: nextUserId++, username, password, name: name||username, role: 'patient' };
  users.push(user);
  const token = generateToken(user);
  res.json({ token, user: { id: user.id, username: user.username, name: user.name } });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  const u = users.find(x => x.username === username && x.password === password);
  if (!u) return res.status(401).json({ error: 'Invalid credentials' });
  const token = generateToken(u);
  res.json({ token, user: { id: u.id, username: u.username, name: u.name } });
});

app.get('/api/articles', (req, res) => {
  res.json(articles);
});

app.get('/api/articles/:id', (req, res) => {
  const a = articles.find(x => x.id === Number(req.params.id));
  if (!a) return res.status(404).json({ error: 'Not found' });
  res.json(a);
});

app.get('/api/doctors', (req, res) => {
  res.json(doctors);
});

app.post('/api/bookings', authMiddleware, (req, res) => {
  const { doctorId, date, note } = req.body;
  if (!doctorId || !date) return res.status(400).json({ error: 'doctorId & date required' });
  const doc = doctors.find(d => d.id === Number(doctorId));
  if (!doc) return res.status(400).json({ error: 'Doctor not found' });
  const booking = {
    id: nextBookingId++,
    userId: req.user.id,
    doctorId: doc.id,
    date,
    note: note || '',
    status: 'booked',
    createdAt: new Date().toISOString()
  };
  bookings.push(booking);
  res.json({ success: true, booking });
});

app.get('/api/bookings', authMiddleware, (req, res) => {
  const my = bookings.filter(b => b.userId === req.user.id);
  res.json(my);
});

// AI endpoint (demo). If OPENAI_API_KEY present, will forward to OpenAI (chat completions).
// Otherwise returns a simple rule-based suggestion.
app.post('/api/ai/suggest', authMiddleware, async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) return res.status(400).json({ error: 'prompt required' });

  const OPENAI_KEY = process.env.OPENAI_API_KEY;
  if (!OPENAI_KEY) {
    // Mock simple AI reply
    const reply = `AI-simulated reply: Saya sarankan Anda menjelaskan gejala secara singkat: usia, durasi, demam (ya/tidak), rasa sakit, alergi. Contoh: "Saya demam 2 hari, batuk kering, tidak ada alergi."`;
    return res.json({ reply });
  }

  // Example OpenAI usage (requires OPENAI_API_KEY in .env). This is optional.
  try {
    const response = await axios.post('https://api.openai.com/v1/chat/completions', {
      model: "gpt-4o-mini", // change to available model
      messages: [{ role: "system", content: "You are a helpful medical assistant (informational only)." }, { role: "user", content: prompt }],
      max_tokens: 300
    }, {
      headers: { Authorization: `Bearer ${OPENAI_KEY}` }
    });
    const reply = response.data.choices?.[0]?.message?.
    Acontent || 'No reply';
    res.json({ reply });
  } catch (err) {
    console.error(err?.response?.data || err.message);
    res.status(500).json({ error: 'AI request failed', details: err?.message });
  }
});

// Socket.io for realtime consultation chat
io.on('connection', (socket) => {
  // expect client to emit "join" with {room, user}
  socket.on('join', ({ room, user }) => {
    socket.join(room);
    socket.to(room).emit('system', { message: `${user} joined the consultation.` });
  });

  socket.on('message', (data) => {
    // data: { room, user, text }
    io.to(data.room).emit('message', { user: data.user, text: data.text, time: new Date().toISOString() });
  });

  socket.on('disconnect', () => {});
});

const path = require('path');

app.get('*', function(req, res) {
  res.sendFile(path.join(__dirname, 'index.html'));
});




const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
