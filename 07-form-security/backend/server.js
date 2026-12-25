const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 5000;

const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DATA_FILE = path.join(__dirname, 'tickets.json');

// Ensure uploads directory and data file exist
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
}

// Middleware
app.use(express.json());

// FIX 4: a limit for each visitor.
function limit(max, minutes, error) {
  const seen = new Map();
  setInterval(() => seen.clear(), minutes * 60 * 1000).unref();
  return (req, res, next) => {
    const count = (seen.get(req.ip) || 0) + 1;
    seen.set(req.ip, count);
    if (count > max) return res.status(429).json({ error });
    next();
  };
}
const messageLimit = limit(5, 10, 'Too many messages. Please try again in 10 minutes.');
const loginLimit = limit(10, 15, 'Too many tries. Please wait 15 minutes.');

// FIX 1: the team signs in, and the server checks it on every request.
const TEAM_PASSWORD = process.env.TEAM_PASSWORD;
if (!TEAM_PASSWORD) throw new Error('Set TEAM_PASSWORD before you start the server.');
const sessions = new Map(); // session id -> time when it ends
const EIGHT_HOURS = 8 * 60 * 60 * 1000;
const digest = (text) => crypto.createHash('sha256').update(String(text)).digest();
const sessionId = (req) => /(?:^|; )session=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];

function requireTeam(req, res, next) {
  if (sessions.get(sessionId(req)) > Date.now()) return next();
  res.status(401).json({ error: 'Please sign in.' });
}

app.post('/api/login', loginLimit, (req, res) => {
  if (!crypto.timingSafeEqual(digest(req.body?.password), digest(TEAM_PASSWORD))) {
    return res.status(401).json({ error: 'Wrong password.' });
  }
  const id = crypto.randomBytes(32).toString('hex');
  sessions.set(id, Date.now() + EIGHT_HOURS);
  res.cookie('session', id, { httpOnly: true, sameSite: 'strict', maxAge: EIGHT_HOURS, secure: process.env.NODE_ENV === 'production' });
  res.json({ ok: true });
});

app.post('/api/logout', (req, res) => {
  sessions.delete(sessionId(req));
  res.clearCookie('session').json({ ok: true });
});

// FIX 2: we look at the first bytes of the file. The name and the type can lie.
function realType(bytes) {
  const hex = bytes.subarray(0, 12).toString('hex');
  if (hex.startsWith('89504e470d0a1a0a')) return 'image/png';
  if (hex.startsWith('ffd8ff')) return 'image/jpeg';
  if (hex.startsWith('25504446')) return 'application/pdf';
  return null;
}

// Files open only for the team, and never as a page.
app.get('/uploads/:filename', requireTeam, (req, res) => {
  const ticket = readTickets().find((t) => t.attachment?.filename === req.params.filename);
  if (!ticket) return res.status(404).json({ error: 'File not found.' });
  const { filename, mimetype, originalName } = ticket.attachment;
  res.set({
    'Content-Type': mimetype,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "sandbox; default-src 'none'",
  });
  if (!mimetype.startsWith('image/')) res.attachment(originalName).type(mimetype);
  res.sendFile(filename, { root: UPLOADS_DIR });
});

// Helper functions to read/write tickets
// FIX 3: a broken file stops the request. It never becomes an empty inbox.
const readTickets = () => JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));

// Write a new file first, then swap it in one step.
const writeTickets = (tickets) => {
  fs.writeFileSync(`${DATA_FILE}.new`, JSON.stringify(tickets, null, 2));
  fs.renameSync(`${DATA_FILE}.new`, DATA_FILE);
};

// Keep the upload in memory until every check has passed (10 MB max)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});

// Routes
// 1. Get all support tickets (newest first)
app.get('/api/tickets', requireTeam, (req, res) => {
  const tickets = readTickets();
  tickets.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(tickets);
});

// 2. Submit a new support ticket with an optional single file
app.post('/api/tickets', messageLimit, upload.single('attachment'), (req, res) => {
  const { name, email, message } = req.body;
  const isText = (value, max) => typeof value === 'string' && value.trim() && value.length <= max;

  if (!isText(name, 100) || !isText(email, 200) || !isText(message, 5000)) {
    return res.status(400).json({ error: 'Name, email, and message are required.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ error: 'Please check your email address.' });
  }

  const tickets = readTickets();
  let attachment = null;
  if (req.file) {
    const mimetype = realType(req.file.buffer);
    if (!mimetype) return res.status(400).json({ error: 'Please send a PNG, JPG or PDF file.' });
    const filename = crypto.randomUUID(); // no name and no ending from the visitor
    // FIX 5: this version of Multer reads names as Latin-1. Turn them back into UTF-8.
    const originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), req.file.buffer);
    attachment = { filename, originalName, mimetype, size: req.file.size, url: `/uploads/${filename}` };
  }

  const newTicket = {
    id: crypto.randomUUID(),
    name: name.trim(),
    email: email.trim(),
    message: message.trim(),
    status: 'open',
    createdAt: new Date().toISOString(),
    attachment,
  };
  tickets.push(newTicket);
  writeTickets(tickets);

  res.status(201).json({ ok: true, name: newTicket.name, email: newTicket.email });
});

// 3. Toggle ticket status (open / resolved)
app.patch('/api/tickets/:id', requireTeam, (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!['open', 'resolved'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }

  const tickets = readTickets();
  const ticketIndex = tickets.findIndex((t) => t.id === id);

  if (ticketIndex === -1) {
    return res.status(404).json({ error: 'Ticket not found.' });
  }

  tickets[ticketIndex].status = status;
  writeTickets(tickets);

  res.json(tickets[ticketIndex]);
});

// Error handler (catches Multer file size errors, etc.)
app.use((err, req, res, next) => {
  console.error(err.message);
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File must be smaller than 10 MB.' });
    }
    return res.status(400).json({ error: err.message });
  }
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, () => {
  console.log(`Support backend running at http://localhost:${PORT}`);
});