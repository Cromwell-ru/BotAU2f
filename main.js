const express = require('express');
const axios = require('axios');
const TelegramBot = require('node-telegram-bot-api');
const app = express();
app.use(express.json());

// --- ТВОИ ДАННЫЕ ---
const TG_TOKEN = "ТОКЕН_ОТ_BOTFATHER"; // Токен бота @ShadowORBS_bot
const TG_CHANNEL = "@doxsof"; 

const DS_CLIENT_ID = "ВСТАВЬ_CLIENT_ID";
const DS_CLIENT_SECRET = "ВСТАВЬ_CLIENT_SECRET";
const DS_GUILD_ID = "ВСТАВЬ_ID_СЕРВЕРА";
const DS_REDIRECT_URI = "https://bot-1790412478-8212-cromwell42343234.bothost.tech/api/auth-discord";
// --------------------

const bot = new TelegramBot(TG_TOKEN, { polling: true });
const sessions = new Map();
const validKeys = new Set();

// Telegram
bot.onText(/\/start (.+)/, async (msg, match) => {
  const chatId = msg.chat.id;
  const code = match[1];
  const userId = msg.from.id;

  try {
    const member = await bot.getChatMember(TG_CHANNEL, userId);
    if (['creator', 'administrator', 'member'].includes(member.status)) {
      const key = "KEY_" + Math.random().toString(36).substring(2, 10).toUpperCase();
      validKeys.add(key);
      sessions.set(code, { status: "ok", key: key });
      bot.sendMessage(chatId, `✅ Доступ разрешен! Возвращайся в ShadowORBS.`);
    } else {
      sessions.set(code, { status: "fail" });
      bot.sendMessage(chatId, `❌ Ты не подписан на канал.`, {
        reply_markup: { inline_keyboard: [[{ text: "Подписаться", url: `https://t.me/doxsof` }]] }
      });
    }
  } catch (e) {
    bot.sendMessage(chatId, `⚠️ Ошибка. Добавь бота @ShadowORBS_bot в админы канала!`);
  }
});

// API
app.get('/api/auth-init', (req, res) => {
  const code = Math.random().toString(36).substring(2, 8).toUpperCase();
  sessions.set(code, { status: "waiting" });
  res.json({ code });
});

app.get('/api/auth-check/:code', (req, res) => {
  const s = sessions.get(req.params.code);
  if (!s) return res.json({ status: "not_found" });
  res.json(s);
});

app.post('/api/verify-key', (req, res) => {
  const { key } = req.body;
  if (key && validKeys.has(key)) res.json({ access: true });
  else res.json({ access: false });
});

// Discord
app.get('/api/auth-discord-init', (req, res) => {
  const code = Math.random().toString(36).substring(2, 8).toUpperCase();
  sessions.set(code, { status: "waiting" });
  const dsUrl = `https://discord.com/oauth2/authorize?client_id=${DS_CLIENT_ID}&redirect_uri=${encodeURIComponent(DS_REDIRECT_URI)}&response_type=code&scope=identify guilds&state=${code}`;
  res.json({ code: code, url: dsUrl });
});

app.get('/api/auth-discord', async (req, res) => {
  const { code, state } = req.query;
  if (!code) return res.send("Ошибка");

  try {
    const tokenRes = await axios.post('https://discord.com/api/oauth2/token', new URLSearchParams({
      client_id: DS_CLIENT_ID, client_secret: DS_CLIENT_SECRET, grant_type: 'authorization_code',
      code: code, redirect_uri: DS_REDIRECT_URI
    }), { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });

    const guildsRes = await axios.get('https://discord.com/api/users/@me/guilds', {
      headers: { Authorization: `Bearer ${tokenRes.data.access_token}` }
    });

    const isOnServer = guildsRes.data.some(g => g.id === DS_GUILD_ID);

    if (isOnServer) {
      const key = "KEY_" + Math.random().toString(36).substring(2, 10).toUpperCase();
      validKeys.add(key);
      sessions.set(state, { status: "ok", key: key });
      res.send("<h1 style='color:#34d399;text-align:center;margin-top:50px;'>Успешно!</h1><p style='text-align:center;'>Вернись в ShadowORBS.</p>");
    } else {
      sessions.set(state, { status: "fail" });
      res.send("<h1 style='color:#f87171;text-align:center;margin-top:50px;'>Ошибка!</h1><p style='text-align:center;'>Ты не на сервере.</p>");
    }
  } catch (error) {
    res.send("<h1 style='color:#f87171;text-align:center;margin-top:50px;'>Ошибка API</h1>");
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Server started on port ' + PORT));