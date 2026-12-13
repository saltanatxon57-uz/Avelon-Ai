require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const AVELON_API_KEY = (process.env.AVELON_API_KEY || process.env.Avelon_API_KEY || '').trim();
const CREATOR_NAME = (process.env.CREATOR_NAME || 'Azizbek Ziyadullayev').trim();
const ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || 'avelon2026').trim();

const DATA_DIR = process.env.VERCEL ? '/tmp' : __dirname;
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const MEMORY_FILE = path.join(DATA_DIR, 'memory.json');

app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function readJson(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function saveJson(file, data) {
  try {
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
  } catch {}
}

function getUserKey(user) {
  if (!user || user.isGuest) return 'guest';
  return String(user.phone || user.email || `${user.firstName}_${user.lastName}`).trim();
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.post('/api/register', (req, res) => {
  const { firstName, lastName, phone, email } = req.body || {};
  if (!firstName || !lastName || !phone) {
    return res.status(400).json({ error: "Ism, familiya va telefon raqamni kiriting." });
  }
  const users = readJson(USERS_FILE, []);
  const user = {
    id: 'usr_' + Date.now(),
    firstName: String(firstName).trim(),
    lastName: String(lastName).trim(),
    phone: String(phone).trim(),
    email: email ? String(email).trim() : '',
    registeredAt: new Date().toISOString()
  };
  users.push(user);
  saveJson(USERS_FILE, users);
  res.json({ ok: true, user });
});

app.get('/api/admin/users', (req, res) => {
  const pass = String(req.query.password || '');
  if (pass !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Parol noto'g'ri!" });
  }
  const users = readJson(USERS_FILE, []);
  res.json({ total: users.length, users: [...users].reverse() });
});

app.get('/admin', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="uz"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Avelon AI — Admin Panel</title>
<script src="https://cdn.tailwindcss.com/3.4.17"></script></head>
<body class="bg-[#131314] text-[#e3e3e3] min-h-screen p-6 font-sans">
  <div class="max-w-4xl mx-auto space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-semibold">Avelon AI — Admin Panel</h1>
      <a href="/" class="text-sm text-[#a8c7fa] hover:underline">← Saytga qaytish</a>
    </div>
    <div id="loginBox" class="bg-[#1e1f20] p-6 rounded-2xl max-w-sm space-y-4">
      <div class="text-sm">Kirish uchun admin parolini kiriting:</div>
      <input id="passInput" type="password" placeholder="Parol..." class="w-full rounded-xl bg-[#131314] border border-white/15 px-3.5 py-2.5 text-sm outline-none"/>
      <div id="err" class="text-xs text-rose-400 hidden"></div>
      <button id="loginBtn" class="w-full py-2.5 rounded-full bg-[#a8c7fa] text-[#062e6f] font-medium text-sm">Kirish</button>
    </div>
    <div id="panel" class="hidden space-y-4">
      <div class="bg-[#1e1f20] p-4 rounded-2xl flex items-center justify-between">
        <span>Jami ro'yxatdan o'tganlar: <strong id="totalCount">0</strong></span>
        <button id="refreshBtn" class="px-4 py-1.5 rounded-full bg-[#282a2c] text-xs">Yangilash</button>
      </div>
      <div class="bg-[#1e1f20] rounded-2xl overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="border-b border-white/10 text-xs text-[#c4c7c5]">
            <tr><th class="p-3.5">#</th><th class="p-3.5">Ism Familiya</th><th class="p-3.5">Telefon</th><th class="p-3.5">Gmail</th><th class="p-3.5">Sana</th></tr>
          </thead>
          <tbody id="tbody" class="divide-y divide-white/5"></tbody>
        </table>
      </div>
    </div>
  </div>
  <script>
    let savedPass = '';
    async function loadUsers(pass) {
      const r = await fetch('/api/admin/users?password=' + encodeURIComponent(pass));
      const d = await r.json();
      if (!r.ok) { document.getElementById('err').textContent = d.error; document.getElementById('err').classList.remove('hidden'); return; }
      savedPass = pass;
      document.getElementById('loginBox').classList.add('hidden');
      document.getElementById('panel').classList.remove('hidden');
      document.getElementById('totalCount').textContent = d.total;
      document.getElementById('tbody').innerHTML = d.users.map((u, i) =>
        '<tr><td class="p-3.5">'+(i+1)+'</td><td class="p-3.5 font-medium">'+(u.firstName||'')+' '+(u.lastName||'')+'</td><td class="p-3.5">'+(u.phone||'-')+'</td><td class="p-3.5">'+(u.email||'-')+'</td><td class="p-3.5 text-xs text-[#c4c7c5]">'+new Date(u.registeredAt).toLocaleString('uz-UZ')+'</td></tr>'
      ).join('') || '<tr><td colspan="5" class="p-6 text-center text-[#c4c7c5]">Hozircha foydalanuvchi yo‘q</td></tr>';
    }
    document.getElementById('loginBtn').onclick = () => loadUsers(document.getElementById('passInput').value);
    document.getElementById('refreshBtn').onclick = () => loadUsers(savedPass);
  </script>
</body></html>`);
});

app.post('/api/chat', async (req, res) => {
  if (!AVELON_API_KEY) {
    return res.status(500).json({ error: 'Serverda AVELON_API_KEY sozlanmagan (.env faylni tekshiring).' });
  }
  const { messages, user, needTitle } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "Xabarlar bo'sh." });
  }

  const userKey = getUserKey(user);
  const allMemories = readJson(MEMORY_FILE, {});
  const userMemories = Array.isArray(allMemories[userKey]) ? allMemories[userKey] : [];

  const isCreator = user && !user.isGuest &&
    `${user.firstName} ${user.lastName}`.toLowerCase() === CREATOR_NAME.toLowerCase();

  const userInfo = user && !user.isGuest
    ? `Hozir sening qarshingda ${user.firstName} ${user.lastName} ismli foydalanuvchi turibdi.` +
      (isCreator ? ` Bu sening yaratuvching (${CREATOR_NAME})!` : ` Bu oddiy foydalanuvchi, uni yaratuvching bilan adashtirma.`)
    : `Hozir foydalanuvchi vaqtincha mehmon rejimida gaplashyapti.`;

  const memoryBlock = userMemories.length
    ? `\n\nUshbu foydalanuvchi haqidagi doimiy xotirang:\n- ${userMemories.join('\n- ')}`
    : '';

  const titleRule = needTitle
    ? `\n\nSARLAVHA QOIDASI: Bu suhbatning birinchi xabari. Javobingning eng oxiriga alohida qatorda [SARLAVHA: 2-4 so'zli qisqa mavzu nomi] tegini qo'sh.`
    : '';

  const nowUz = new Date().toLocaleString('uz-UZ', {
    timeZone: 'Asia/Tashkent',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', weekday: 'long'
  });

  const systemText =
    "Sen Avelon AI — aqlli, samimiy va bilimli sun'iy intellekt yordamchisisisan. Har qanday savolga aniq, tushunarli va o'zbek tilida javob berasan. " +
    `Hozirgi aniq sana va O'zbekiston vaqti: ${nowUz}. Yangiliklar, sport natijalari, ob-havo, kurslar yoki yaqinda bo'lgan voqealar so'ralsa, Google Qidiruvdan foydalanib eng yangi aniq ma'lumotni topib javob ber. ` +
    `Seni yaratgan muallif: ${CREATOR_NAME} (faqat kim yaratgani so'ralsa ayt). ` +
    "MUHIM: Agar foydalanuvchi bilan oldin gaplashgan bo'lsang (yoki bu yangi suhbat bo'lsa), har safar o'zingni qaytadan tanishtirib o'tirma — qisqa salomlashib to'g'ridan-to'g'ri savolga javob ber. " +
    userInfo +
    memoryBlock +
    "\n\nXOTIRA QOIDASI: Agar foydalanuvchi 'buni eslab qol', 'menga xo'jayin de' kabi doimiy ma'lumot bersa, javob oxiriga [ESLAB_QOL: qisqa fakt] tegini qo'sh." +
    titleRule;

  const contents = messages.map(m => {
    const parts = [];
    if (m.image && m.image.data && m.image.mimeType) {
      parts.push({ inlineData: { mimeType: m.image.mimeType, data: m.image.data } });
    }
    if (m.text) parts.push({ text: String(m.text) });
    if (parts.length === 0) parts.push({ text: 'Ushbu rasmni tahlil qilib tushuntirib ber.' });
    return { role: m.role === 'user' ? 'user' : 'model', parts };
  });

  const models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];
  let lastErr = 'Xatolik yuz berdi.';

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(AVELON_API_KEY)}`;
    try {
      const apiRes = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          tools: [{ google_search: {} }],
          systemInstruction: { parts: [{ text: systemText }] }
        })
      });
      const data = await apiRes.json();
      if (!apiRes.ok) {
        lastErr = data?.error?.message || `HTTP ${apiRes.status}`;
        if ((apiRes.status === 429 || apiRes.status === 503) && i < models.length - 1) {
          await new Promise(r => setTimeout(r, 800));
          continue;
        }
        return res.status(apiRes.status).json({ error: lastErr });
      }

      const rawParts = data?.candidates?.[0]?.content?.parts || [];
      let text = rawParts.map(p => p.text || '').join('');
      let title = null;

      const titleMatch = text.match(/\[SARLAVHA:\s*([^\]]+)\]/);
      if (titleMatch) {
        title = titleMatch[1].trim();
        text = text.replace(/\[SARLAVHA:\s*[^\]]+\]/g, '').trim();
      }

      const memMatches = [...text.matchAll(/\[ESLAB_QOL:\s*([^\]]+)\]/g)];
      if (memMatches.length > 0) {
        const currentAll = readJson(MEMORY_FILE, {});
        const list = Array.isArray(currentAll[userKey]) ? currentAll[userKey] : [];
        memMatches.forEach(m => {
          const fact = m[1].trim();
          if (fact && !list.includes(fact)) list.push(fact);
        });
        currentAll[userKey] = list;
        saveJson(MEMORY_FILE, currentAll);
        text = text.replace(/\[ESLAB_QOL:\s*[^\]]+\]/g, '').trim();
      }

      return res.json({ text, title });
    } catch (err) {
      lastErr = err.message;
    }
  }
  res.status(500).json({ error: lastErr });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Avelon AI server ishga tushdi: http://localhost:${PORT}`);
  });
}

module.exports = app;
