/* === APP.JS: ЧАСТЬ 1 ИЗ 8 === */
const SERVER_URL = 'wss://rest-auburn-underground-drawing.trycloudflare.com';
const VAPID_PUBLIC_KEY = 'BH1_2r-FPdGTsvKb2PqOeumRlEt4mbkZCDc3ZhG3O7k0LwQ6ag78tWXlpcOR5mPibH9e3lhfGjfeuTrZndqtUqY';

const ICE_SERVERS = [
  { urls: 'stun:https://google.com' },
  { urls: 'stun:45.147.179.246:3478' },
  {
    urls: 'turn:45.147.179.246:3478?transport=udp',
    username: 'aura_user',
    credential: 'AuraTurn2026!'
  },
  {
    urls: 'turn:45.147.179.246:3478?transport=tcp',
    username: 'aura_user',
    credential: 'AuraTurn2026!'
  }
];

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

const FastQR = (() => {
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 285 : 0); }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b) ? EXP[LOG[a] + LOG[b]] : 0;
  const rsEnc = (data, ec) => {
    let g = Array.of(1);
    for (let i = 0; i < ec; i++) {
      const np = new Array(g.length + 1).fill(0);
      for (let j = 0; j < g.length; j++) { np[j] ^= g[j]; np[j + 1] ^= mul(g[j], EXP[i]); }
      g = np;
    }
    const r = new Array(ec).fill(0);
    for (let i = 0; i < data.length; i++) {
      const f = data[i] ^ r.shift(); r.push(0);
      for (let j = 0; j < ec; j++) r[j] ^= mul(g[j + 1], f);
    }
    return r;
  };
  function draw(canvas, text) {
    if (!canvas) return;
    const bytes = new TextEncoder().encode(text).slice(0, 53);
    const sz = 29, tot = 55, ec = 15, bits = [];
    const push = (v, l) => { for (let i = l - 1; i >= 0; i--) bits.push((v >> i) & 1); };
    push(4, 4); push(bytes.length, 8); bytes.forEach(b => push(b, 8)); push(0, 4);
    while (bits.length % 8) bits.push(0);
    const cw = [];
    for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    let pad = 0;
    while (cw.length < tot) { cw.push(pad % 2 === 0 ? 236 : 17); pad++; }
    const fcw = cw.concat(rsEnc(cw, ec));
    const mat = Array.from({ length: sz }, () => new Int8Array(sz)), res = Array.from({ length: sz }, () => new Uint8Array(sz));
    const set = (r, c, v) => { if (r >= 0 && r < sz && c >= 0 && c < sz) { mat[r][c] = v; res[r][c] = 1; } };
    const fnd = (r, c) => {
      for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
        const on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        set(r + dr, c + dc, on ? 1 : 0);
      }
    };
    fnd(0, 0); fnd(0, sz - 7); fnd(sz - 7, 0);
    for (let i = 8; i < sz - 8; i++) { set(6, i, i % 2 === 0 ? 1 : 0); set(i, 6, i % 2 === 0 ? 1 : 0); }
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++)
      set(22 + dr, 22 + dc, (Math.abs(dr) === 2 || Math.abs(dc) === 2 || (!dr && !dc)) ? 1 : 0);
    for (let i = 0; i < 9; i++) { set(8, i, 0); set(i, 8, 0); }
    for (let i = 0; i < 8; i++) { set(8, sz - 1 - i, 0); set(sz - 1 - i, 8, 0); }
    set(sz - 8, 8, 1);
    const ab = [];
    fcw.forEach(b => { for (let i = 7; i >= 0; i--) ab.push((b >> i) & 1); });
    let bi = 0, up = true;
    for (let col = sz - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let i = 0; i < sz; i++) {
        const r = up ? sz - 1 - i : i;
        for (let dc = 0; dc < 2; dc++) { const c = col - dc; if (!res[r][c]) mat[r][c] = (bi < ab.length ? ab[bi++] : 0) ^ ((r + c) % 2 === 0 ? 1 : 0); }
      }
      up = !up;
    }
    const fmt = Array.of(1,1,1,0,1,1,1,1,1,0,0,0,1,0,0);
    const fc1 = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
    const fc2 = [[sz-1,8],[sz-2,8],[sz-3,8],[sz-4,8],[sz-5,8],[sz-6,8],[sz-7,8],[8,sz-8],[8,sz-7],[8,sz-6],[8,sz-5],[8,sz-4],[8,sz-3],[8,sz-2],[8,sz-1]];
    for (let i = 0; i < 15; i++) { mat[fc1[i][0]][fc1[i][1]] = fmt[i]; mat[fc2[i][0]][fc2[i][1]] = fmt[i]; }
    const sc = 6; canvas.width = canvas.height = (sz + 4) * sc;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = '#000';
    for (let r = 0; r < sz; r++) for (let c = 0; c < sz; c++) if (mat[r][c]) ctx.fillRect((c + 2) * sc, (r + 2) * sc, sc, sc);
  }
  return { draw };
})();
/* === APP.JS: ЧАСТЬ 2 ИЗ 8 === */
const SoundFX = {
  ctx: null,
  unlock() {
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch {}
  },
  play(id) {
    if (id === 'mute') return;
    try {
      if (navigator.vibrate) navigator.vibrate([50, 30, 70]);
      this.unlock();
      const now = this.ctx.currentTime;
      const melodies = {
        crystal: [[587.33, 0, 0.12], [880, 0.09, 0.22]],
        drop: [[523.25, 0, 0.08], [659.25, 0.07, 0.08], [1046.5, 0.14, 0.24]],
        chime: [[659.25, 0, 0.15], [783.99, 0.12, 0.15], [987.77, 0.24, 0.28]],
        pulse: [[440, 0, 0.1], [554.37, 0.1, 0.2]]
      };
      (melodies[id] || melodies.crystal).forEach(([freq, delay, dur]) => {
        const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(freq, now + delay);
        gain.gain.setValueAtTime(0.001, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.18, now + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
        osc.connect(gain); gain.connect(this.ctx.destination);
        osc.start(now + delay); osc.stop(now + delay + dur + 0.02);
      });
    } catch {}
  }
};
document.addEventListener('touchstart', () => SoundFX.unlock(), { once: true });
document.addEventListener('click', () => SoundFX.unlock(), { once: true });

const Vault = {
  db: null,
  async init() {
    return new Promise(res => {
      try {
        const req = indexedDB.open('aura_vault_v4', 1);
        req.onupgradeneeded = e => e.target.result.createObjectStore('kv');
        req.onsuccess = e => { this.db = e.target.result; res(); };
        req.onerror = () => res();
      } catch { res(); }
    });
  },
  async get(k) {
    if (this.db) {
      const val = await new Promise(res => {
        try {
          const tx = this.db.transaction('kv', 'readonly');
          const r = tx.objectStore('kv').get(k);
          r.onsuccess = () => res(r.result);
          r.onerror = () => res(null);
        } catch { res(null); }
      });
      if (val !== null && val !== undefined) return val;
    }
    try { return JSON.parse(localStorage.getItem('aura_' + k) || 'null'); } catch { return null; }
  },
  async set(k, v) {
    try { localStorage.setItem('aura_' + k, JSON.stringify(v)); } catch {}
    if (this.db) {
      try {
        const tx = this.db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(v, k);
      } catch {}
    }
  },
  async clearAll() {
    try { localStorage.clear(); } catch {}
    if (this.db) {
      try {
        const tx = this.db.transaction('kv', 'readwrite');
        tx.objectStore('kv').clear();
      } catch {}
    }
  }
};

/* === APP.JS: ЧАСТЬ 3 ИЗ 8 === */
class AuraEngine {
  constructor() {
    this.ws = null;
    this.queue = [];
    this.authed = false;
    this.pingTimer = null;
    this.reconnTimer = null;
    this.lastPong = Date.now();
    this.manualClose = false;
    this.bindNetworkEvents();
  }

  bindNetworkEvents() {
    window.addEventListener('online', () => this.forceReconnect('Сеть восстановлена...'));
    window.addEventListener('offline', () => this.setNetUI('Нет интернета (ожидание)...', true));
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        if (Date.now() - this.lastPong > 10000 || !this.ws || this.ws.readyState !== 1) {
          this.forceReconnect('Синхронизация...');
        } else {
          this.send({ sys: 'state', away: false });
        }
      } else {
        this.send({ sys: 'state', away: true });
      }
    });
    window.addEventListener('pageshow', e => {
      if (e.persisted) this.forceReconnect('Пробуждение...');
    });
  }

  setNetUI(text, isWarn = false) {
    const el = document.getElementById('netStatus');
    if (!el) return;
    el.textContent = text;
    el.className = isWarn ? 'sub warn' : 'sub on';
  }

  forceReconnect(label = 'Переподключение...') {
    if (!profile || this.manualClose) return;
    this.setNetUI(label, true);
    clearTimeout(this.reconnTimer);
    if (this.ws) {
      try { this.ws.onclose = null; this.ws.close(); } catch {}
      this.ws = null;
    }
    this.authed = false;
    this.connect(profile);
  }

  connect(prof) {
    if (!prof) return;/* === APP.JS: ЧАСТЬ 4 ИЗ 8 === */
    this.ws.onmessage = e => {
      this.lastPong = Date.now();
      let pkt;
      try { pkt = JSON.parse(e.data); } catch { return; }

      if (pkt.sys === 'pong') return;

      if (pkt.sys === 'auth_err') {
        this.manualClose = true;
        document.getElementById('authErr').textContent = pkt.text;
        showScreen('authScreen');
        return;
      }

      if (pkt.sys === 'auth_ok') {
        this.authed = true;
        profile.mode = 'login';
        profile.user = pkt.user;
        profile.name = pkt.name;
        if (pkt.ava) profile.ava = pkt.ava;
        profile.isAdmin = !!pkt.isAdmin;
        saveState();

        this.setNetUI((profile.mood || '✨') + ' ' + (profile.statusNote || 'в сети'), false);
        setAvaHTML(document.getElementById('myAvatar'), profile.name, profile.ava);
        document.getElementById('myTitle').textContent = profile.name + ' (@' + profile.user + ')';

        while (this.queue.length > 0) {
          this.ws.send(this.queue.shift());
        }
        subscribePush(false);
        if (activeId && !chats[activeId]?.isGroup && !chats[activeId]?.isSaved) {
          this.send({ sys: 'check_presence', user: activeId });
        }
        if (this.onReady) this.onReady();
        return;
      }

      if (pkt.sys === 'profile_updated') {
        profile.name = pkt.name;
        profile.ava = pkt.ava;
        saveState();
        setAvaHTML(document.getElementById('myAvatar'), profile.name, profile.ava);
        document.getElementById('myTitle').textContent = profile.name + ' (@' + profile.user + ')';
        renderStories();
        return;
      }

      if (pkt.sys === 'presence') {
        if (chats[pkt.user]) {
          chats[pkt.user].isOnline = !!pkt.online;
          if (pkt.name) chats[pkt.user].name = pkt.name;
          if (pkt.ava) chats[pkt.user].ava = pkt.ava;
          renderStories();
          renderChatList();
        }
        if (activeId === pkt.user) {
          const sub = document.getElementById('peerSub');
          sub.textContent = pkt.online ? '🟢 в сети' : '@' + pkt.user + ' (не в сети)';
          sub.className = pkt.online ? 'sub on' : 'sub';
          if (pkt.name) document.getElementById('peerTitle').textContent = pkt.name;
        }
        return;
      }

      if (pkt.sys === 'admin_stats') {
        adminData = pkt;
        if (document.getElementById('adminStatsBox')) renderAdminPanel();
        return;
      }

      if (pkt.sys === 'call_sig') { handleCallSignal(pkt); return; }
      if (pkt.sys === 'react_msg' || pkt.sys === 'del_msg') { handleMsgAction(pkt); return; }
      if (pkt.msgId) { handleIncomingMessage(pkt); }
    };

    this.ws.onclose = () => {
      this.authed = false;
      clearInterval(this.pingTimer);
      if (!this.manualClose) {
        this.setNetUI('Переподключение...', true);
        this.scheduleReconnect();
      }
    };

    this.ws.onerror = () => { try { this.ws.close(); } catch {} };
  }

  scheduleReconnect() {
    clearTimeout(this.reconnTimer);
    this.reconnTimer = setTimeout(() => {
      if (profile && !this.manualClose) this.connect(profile);
    }, 2000);
  }

  send(pkt) {
    const raw = JSON.stringify(pkt);
    if (this.ws && this.ws.readyState === 1 && (this.authed || pkt.type === 'auth')) {
      this.ws.send(raw);
    } else {
      this.queue.push(raw);
    }
  }
}

/* === APP.JS: ЧАСТЬ 5 ИЗ 8 === */
let engine = null, profile = null, adminData = null, chats = {};
let activeId = null, activeSpace = 'all', searchQuery = '', replyQuote = '', whisperMode = false, shielded = false, isLoginTab = false;
let mediaRecorder = null, audioChunks = [], isRecording = false, tempAva = '';

const cleanUser = u => (u || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
const nowTime = () => new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

function applyAppearance() {
  if (!profile) return;
  document.documentElement.setAttribute('data-theme', profile.theme || 'indigo');
  document.documentElement.setAttribute('data-wall', profile.wall || 'none');
  document.documentElement.style.setProperty('--msg-size', (profile.fontSize || 15) + 'px');
}

function saveState() {
  if (profile) Vault.set('profile', profile);
  Vault.set('chats', chats);
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function setAvaHTML(el, name, avaData) {
  if (!el) return;
  if (avaData) el.innerHTML = `<img src="${avaData}" alt="ava" />`;
  else el.textContent = (name || '?').slice(0, 1).toUpperCase();
}

function compressImg(file, maxSide, qual, cb) {
  const r = new FileReader();
  r.onload = () => {
    const img = new Image();
    img.onload = () => {
      let w = img.width, h = img.height;
      if (w > maxSide || h > maxSide) {
        if (w > h) { h = Math.round(h * maxSide / w); w = maxSide; }
        else { w = Math.round(w * maxSide / h); h = maxSide; }
      }
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      cb(c.toDataURL('image/jpeg', qual));
    };
    img.src = r.result;
  };
  r.readAsDataURL(file);
}

function ensureChat(id, name, ava, isGroup, code) {
  if (!chats[id]) {
    chats[id] = { id, name: name || id, ava: ava || '', isGroup: !!isGroup, code: code || '', pinned: '', unread: 0, msgs: [] };
  } else {
    if (name && name !== '@' + id) chats[id].name = name;
    if (ava) chats[id].ava = ava;
  }
}

(async function bootstrap() {
  await Vault.init();
  profile = await Vault.get('profile');
  chats = (await Vault.get('chats')) || {
    saved: { id: 'saved', name: 'Избранное', ava: '', isGroup: false, isSaved: true, pinned: '', unread: 0, msgs: [{ msgId: 'w1', who: 'peer', kind: 'text', content: 'Личное облако для заметок, фото и голосовых.', time: '10:00' }] }
  };

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  const params = new URLSearchParams(location.search);
  if (params.get('u')) sessionStorage.setItem('pending_u', cleanUser(params.get('u')));
  if (params.get('g')) sessionStorage.setItem('pending_g', cleanUser(params.get('g')));

  if (profile && profile.user) {
    applyAppearance();
    startApp();
  } else {
    showScreen('authScreen');
  }
})();

document.getElementById('tabReg').onclick = () => {
  isLoginTab = false;
  document.getElementById('tabReg').classList.add('active');
  document.getElementById('tabLogin').classList.remove('active');
  document.getElementById('avaWrap').style.display = 'block';
  document.getElementById('inviteWrap').style.display = 'block';
  document.getElementById('nameLabel').style.display = 'block';
  document.getElementById('authName').style.display = 'block';
};
document.getElementById('tabLogin').onclick = () => {
  isLoginTab = true;
  document.getElementById('tabLogin').classList.add('active');
  document.getElementById('tabReg').classList.remove('active');
  document.getElementById('avaWrap').style.display = 'none';
  document.getElementById('inviteWrap').style.display = 'none';
  document.getElementById('nameLabel').style.display = 'none';
  document.getElementById('authName').style.display = 'none';
};

document.getElementById('regAvaBox').onclick = () => document.getElementById('regAvaInput').click();
document.getElementById('regAvaInput').onchange = e => {
  if (e.target.files[0]) compressImg(e.target.files[0], 112, 0.78, url => {
    tempAva = url;
    document.getElementById('regAvaBox').innerHTML = `<img src="${url}" />`;
  });
};

document.getElementById('btnAuthSubmit').onclick = () => {
  const user = cleanUser(document.getElementById('authUser').value);
  const pass = document.getElementById('authPass').value.trim();
  const name = document.getElementById('authName').value.trim() || user;
  const invite = document.getElementById('authInvite').value.trim();
  const err = document.getElementById('authErr');

  if (user.length < 3) { err.textContent = 'Ник должен быть минимум 3 символа (латиница)'; return; }
  if (pass.length < 3) { err.textContent = 'Пароль минимум 3 символа'; return; }
  err.textContent = '';

  profile = {
    mode: isLoginTab ? 'login' : 'register',
    user, name, pass, invite,
    ava: tempAva || '',
    mood: '✨', statusNote: 'В сети',
    theme: 'indigo', wall: 'aurora', fontSize: 15, sound: 'crystal'
  };
  saveState();
  applyAppearance();
  startApp();
};

function startApp() {
  setAvaHTML(document.getElementById('myAvatar'), profile.name, profile.ava);
  document.getElementById('myTitle').textContent = profile.name + ' (@' + profile.user + ')';
  showScreen('listScreen');
  renderStories();
  renderChatList();

  engine = new AuraEngine();
  engine.onReady = () => {
    const pu = sessionStorage.getItem('pending_u'), pg = sessionStorage.getItem('pending_g');
    sessionStorage.removeItem('pending_u'); sessionStorage.removeItem('pending_g');
    if (location.search) history.replaceState(null, '', location.pathname);
    if (pu && pu !== profile.user) openDialog(pu, '@' + pu, false);
    else if (pg) joinGroup(pg, 'Группа #' + pg);
  };
  engine.connect(profile);
}

function renderStories() {
  const row = document.getElementById('storiesRow');
  row.innerHTML = '';
  const myAva = profile.ava ? `<img src="${profile.ava}" />` : profile.name.slice(0, 1).toUpperCase();
  const meDiv = document.createElement('div'); meDiv.className = 'story-item';
  meDiv.innerHTML = `<div class="story-ring"><div class="story-inner">${myAva}</div><div class="story-badge">${profile.mood || '✨'}</div></div><div class="story-name">Мой статус</div>`;
  meDiv.onclick = openMoodModal;
  row.appendChild(meDiv);

  Object.values(chats).filter(c => !c.isGroup && !c.isSaved).forEach(c => {
    const ava = c.ava ? `<img src="${c.ava}" />` : c.name.slice(0, 1).toUpperCase();
    const item = document.createElement('div'); item.className = 'story-item';
    item.innerHTML = `<div class="story-ring"><div class="story-inner">${ava}</div><div class="story-badge">${c.isOnline ? '🟢' : '⚫'}</div></div><div class="story-name">${c.name.split(' ')[0]}</div>`;
    item.onclick = () => openDialog(c.id, c.name, false);
    row.appendChild(item);
  });
}

function renderChatList() {
  const list = document.getElementById('chatList');
  list.innerHTML = '';
  const q = searchQuery.toLowerCase();
  const items = Object.values(chats).filter(c => {
    if (q && !c.name.toLowerCase().includes(q) && !c.id.includes(q)) return false;
    if (activeSpace === 'personal') return !c.isGroup && !c.isSaved;
    if (activeSpace === 'groups') return c.isGroup;
    if (activeSpace === 'unread') return c.unread > 0;
    if (activeSpace === 'saved') return c.isSaved;
    return true;
  });

  if (!items.length) {
    list.innerHTML = '<div style="text-align:center;color:var(--sub);padding:44px 20px;">Чатов не найдено</div>';
    return;
  }

  items.forEach(c => {
    const last = c.msgs[c.msgs.length - 1];
    const preview = !last ? 'Нет сообщений' : (last.whisper ? '👁‍🗨 Секретное сообщение' : (last.kind === 'text' ? last.content : (last.kind === 'audio' ? '🎤 Голосовое' : '📎 Вложение')));
    const row = document.createElement('div'); row.className = 'chat-item';
    const avaHtml = c.isSaved ? '⭐' : (c.isGroup ? '👥' : (c.ava ? `<img src="${c.ava}" />` : c.name.slice(0, 1).toUpperCase()));
    row.innerHTML = `<div class="avatar">${avaHtml}</div><div class="chat-meta"><div class="chat-row1"><div class="chat-name">${c.name}</div><div class="chat-time">${last ? last.time : ''}</div></div><div class="chat-row1"><div class="chat-last">${preview}</div>${c.unread ? `<span class="badge">${c.unread}</span>` : ''}</div></div>`;
    row.onclick = () => openDialog(c.id, c.name, c.isGroup);
    list.appendChild(row);
  });
}
/* === APP.JS: ЧАСТЬ 6 ИЗ 8 === */
document.getElementById('btnSearchChat').onclick = () => {
  const w = document.getElementById('searchWrap');
  w.style.display = w.style.display === 'none' ? 'block' : 'none';
  if (w.style.display === 'block') document.getElementById('chatSearchInp').focus();
  else { searchQuery = ''; document.getElementById('chatSearchInp').value = ''; renderChatList(); }
};
document.getElementById('chatSearchInp').oninput = e => { searchQuery = e.target.value.trim(); renderChatList(); };

document.getElementById('spacesBar').onclick = e => {
  if (!e.target.classList.contains('space-pill')) return;
  document.querySelectorAll('.space-pill').forEach(p => p.classList.remove('active'));
  e.target.classList.add('active');
  activeSpace = e.target.dataset.sp;
  renderChatList();
};

function openDialog(id, name, isGroup) {
  ensureChat(id, name, '', isGroup, id.replace('grp_', ''));
  activeId = id;
  chats[id].unread = 0;
  saveState();
  renderChatList();

  const c = chats[id];
  const sub = document.getElementById('peerSub');
  if (c.isSaved) {
    document.getElementById('peerAvatar').textContent = '⭐';
    sub.textContent = 'Личные заметки'; sub.className = 'sub';
  } else if (c.isGroup) {
    document.getElementById('peerAvatar').textContent = '👥';
    sub.textContent = 'Код группы: ' + c.code; sub.className = 'sub';
  } else {
    setAvaHTML(document.getElementById('peerAvatar'), c.name, c.ava);
    sub.textContent = c.isOnline ? '🟢 в сети' : '@' + id;
    sub.className = c.isOnline ? 'sub on' : 'sub';
    if (engine) engine.send({ sys: 'check_presence', user: id });
  }

  document.getElementById('peerTitle').textContent = c.name;
  const hideCalls = c.isGroup || c.isSaved;
  document.getElementById('btnCallAudio').style.display = hideCalls ? 'none' : 'flex';
  document.getElementById('btnCallVideo').style.display = hideCalls ? 'none' : 'flex';

  const pb = document.getElementById('pinBar');
  if (c.pinned) { pb.style.display = 'flex'; document.getElementById('pinText').textContent = 'Закреплено: ' + c.pinned; }
  else pb.style.display = 'none';

  const box = document.getElementById('msgs'); box.innerHTML = '';
  c.msgs.forEach(m => appendBubble(m));
  showScreen('dialogScreen');
}

function joinGroup(code, gName) {
  const id = 'grp_' + code;
  ensureChat(id, gName, '', true, code);
  openDialog(id, gName, true);
}

document.getElementById('btnBack').onclick = () => {
  activeId = null; clearReply(); shielded = false;
  document.getElementById('msgs').classList.remove('shielded');
  showScreen('listScreen'); renderChatList();
};
document.getElementById('btnCancelReply').onclick = clearReply;
function clearReply() { replyQuote = ''; document.getElementById('replyBar').style.display = 'none'; }

document.getElementById('btnShield').onclick = () => {
  shielded = !shielded;
  document.getElementById('msgs').classList.toggle('shielded', shielded);
  document.getElementById('btnShield').classList.toggle('accent', shielded);
};

document.getElementById('btnWhisper').onclick = () => {
  whisperMode = !whisperMode;
  document.getElementById('btnWhisper').classList.toggle('accent', whisperMode);
  document.getElementById('txt').placeholder = whisperMode ? '👁‍🗨 Секретный текст...' : 'Сообщение...';
};

const txtInp = document.getElementById('txt');
txtInp.oninput = () => {
  const has = txtInp.value.trim().length > 0;
  document.getElementById('btnSend').style.display = has ? 'flex' : 'none';
  document.getElementById('btnVoice').style.display = has ? 'none' : 'flex';
};
txtInp.onkeydown = e => { if (e.key === 'Enter') sendTextMsg(); };
document.getElementById('btnSend').onclick = sendTextMsg;

function sendTextMsg() {
  const text = txtInp.value.trim();
  if (!text || !activeId) return;
  txtInp.value = ''; txtInp.oninput();
  dispatchMessage('text', text);
}

function dispatchMessage(kind, content, fileName = '') {
  const c = chats[activeId];
  const msg = {
    msgId: 'm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    who: 'me', kind, content, fileName, quote: replyQuote, whisper: whisperMode, time: nowTime()
  };
  clearReply();
  c.msgs.push(msg);
  saveState();
  appendBubble(msg);

  if (!c.isSaved && engine) {
    engine.send({ ...msg, toUser: c.isGroup ? null : c.id, isGroup: c.isGroup, groupCode: c.code, groupName: c.name });
  }
}

function handleIncomingMessage(pkt) {
  const chatId = pkt.isGroup ? ('grp_' + pkt.groupCode) : (pkt.selfSync ? pkt.toUser : pkt.fromUser);
  if (!chatId) return;
  const chatName = pkt.isGroup ? (pkt.groupName || ('Группа #' + pkt.groupCode)) : (pkt.selfSync ? ('@' + pkt.toUser) : (pkt.fromName || '@' + pkt.fromUser));
  ensureChat(chatId, chatName, pkt.selfSync ? '' : pkt.fromAva, !!pkt.isGroup, pkt.groupCode || '');

  const c = chats[chatId];
  if (c.msgs.some(m => m.msgId === pkt.msgId)) return;

  const msg = {
    msgId: pkt.msgId, who: pkt.selfSync ? 'me' : 'peer',
    senderName: (pkt.isGroup && !pkt.selfSync) ? (pkt.fromName || pkt.fromUser) : '',
    kind: pkt.kind, content: pkt.content, fileName: pkt.fileName || '',
    quote: pkt.quote || '', whisper: !!pkt.whisper, time: pkt.time || nowTime()
  };
  c.msgs.push(msg);

  if (activeId === chatId) appendBubble(msg);
  else {
    if (!pkt.selfSync) { c.unread = (c.unread || 0) + 1; SoundFX.play(profile.sound || 'crystal'); }
    renderChatList();
  }
  saveState();
}

function handleMsgAction(pkt) {
  const chatId = pkt.isGroup ? ('grp_' + pkt.groupCode) : (pkt.fromUser === profile.user ? pkt.toUser : pkt.fromUser);
  const c = chats[chatId];
  if (!c) return;
  if (pkt.sys === 'react_msg') { const m = c.msgs.find(x => x.msgId === pkt.msgId); if (m) m.react = pkt.emoji; }
  else if (pkt.sys === 'del_msg') { c.msgs = c.msgs.filter(x => x.msgId !== pkt.msgId); }
  saveState();
  if (activeId === chatId) openDialog(chatId, c.name, c.isGroup); else renderChatList();
}

document.getElementById('btnCam').onclick = () => document.getElementById('camInput').click();
document.getElementById('camInput').onchange = e => handleFileUpload(e.target.files[0]);
document.getElementById('btnFile').onclick = () => document.getElementById('fileInput').click();
document.getElementById('fileInput').onchange = e => handleFileUpload(e.target.files[0]);

function handleFileUpload(file) {
  if (!file || !activeId) return;
  if (file.type.startsWith('image/')) { compressImg(file, 960, 0.78, url => dispatchMessage('image', url, file.name)); return; }
  if (file.size > 4 * 1024 * 1024) { alert('Максимальный размер файла — 4 МБ'); return; }
  const r = new FileReader();
  r.onload = () => {
    const kind = file.type.startsWith('video/') ? 'video' : (file.type.startsWith('audio/') ? 'audio' : 'file');
    dispatchMessage(kind, r.result, file.name);
  };
  r.readAsDataURL(file);
}

document.getElementById('btnVoice').onclick = async () => {
  const btn = document.getElementById('btnVoice');
  if (!isRecording) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream);
      audioChunks = [];
      mediaRecorder.ondataavailable = e => { if (e.data.size > 0) audioChunks.push(e.data); };
      mediaRecorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(audioChunks, { type: 'audio/webm' });
        const r = new FileReader();
        r.onload = () => dispatchMessage('audio', r.result, 'voice.webm');
        r.readAsDataURL(blob);
      };
      mediaRecorder.start(); isRecording = true; btn.classList.add('rec');
    } catch { alert('Нет доступа к микрофону'); }
  } else {
    isRecording = false; btn.classList.remove('rec');
    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
  }
};

function createVoicePlayer(src) {
  const wrap = document.createElement('div'); wrap.className = 'voice-box';
  const aud = new Audio(src);
  const btn = document.createElement('button'); btn.className = 'v-play'; btn.textContent = '▶';
  const wave = document.createElement('div'); wave.className = 'v-wave';
  [8, 14, 20, 12, 18, 22, 10, 16, 20, 14, 9, 17, 21, 13].forEach(h => {
    const b = document.createElement('div'); b.className = 'v-bar'; b.style.height = h + 'px'; wave.appendChild(b);
  });
  const spd = document.createElement('button'); spd.className = 'v-spd'; spd.textContent = '1x';
  let rates = [1, 1.5, 2], ri = 0;
  btn.onclick = e => { e.stopPropagation(); if (aud.paused) { aud.play(); btn.textContent = '⏸'; } else { aud.pause(); btn.textContent = '▶'; } };
  aud.onended = () => { btn.textContent = '▶'; };
  spd.onclick = e => { e.stopPropagation(); ri = (ri + 1) % rates.length; aud.playbackRate = rates[ri]; spd.textContent = rates[ri] + 'x'; };
  wrap.appendChild(btn); wrap.appendChild(wave); wrap.appendChild(spd);
  return wrap;
}

function appendBubble(m) {
  const box = document.getElementById('msgs'), div = document.createElement('div'); div.className = 'm ' + m.who;
  if (m.senderName) { const sn = document.createElement('div'); sn.className = 'sender'; sn.textContent = m.senderName; div.appendChild(sn); }
  if (m.quote) { const qb = document.createElement('div'); qb.className = 'quote-box'; qb.textContent = m.quote; div.appendChild(qb); }
  if (m.kind === 'text') { const t = document.createElement('div'); t.textContent = m.content; if (m.whisper) t.className = 'whisper-blur'; div.appendChild(t); }
  else if (m.kind === 'image') { const img = document.createElement('img'); img.src = m.content; div.appendChild(img); }
  else if (m.kind === 'video') { const vid = document.createElement('video'); vid.src = m.content; vid.controls = true; vid.playsInline = true; div.appendChild(vid); }
  else if (m.kind === 'audio') { div.appendChild(createVoicePlayer(m.content)); }

    this.manualClose = false;
    clearTimeout(this.reconnTimer);
    clearInterval(this.pingTimer);

    try {
      this.ws = new WebSocket(SERVER_URL);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      this.lastPong = Date.now();
      this.ws.send(JSON.stringify({
        type: 'auth',
        mode: prof.mode || 'login',
        user: prof.user,
        name: prof.name,
        pass: prof.pass || '',
        ava: prof.ava || '',
        invite: prof.invite || '',
        away: document.hidden
      }));

      this.pingTimer = setInterval(() => {
        if (!this.ws || this.ws.readyState !== 1) return;
        if (Date.now() - this.lastPong > 18000) {
          this.forceReconnect('Смена сети (LTE/Wi-Fi)...');
          return;
        }
        try { this.ws.send(JSON.stringify({ sys: 'ping', t: Date.now() })); } catch {}
      }, 7000);
    };

  else { const a = document.createElement('a'); a.href = m.content; a.download = m.fileName || 'file'; a.textContent = '📄 ' + (m.fileName || 'файл'); a.style.color = '#38bdf8'; div.appendChild(a); }
  if (m.react) { const rp = document.createElement('div'); rp.className = 'react-pill'; rp.textContent = m.react; div.appendChild(rp); }
  const meta = document.createElement('div'); meta.className = 'meta';
  meta.textContent = (m.whisper ? '👁‍🗨 ' : '') + m.time + (m.who === 'me' ? ' ✔✔' : '');
  div.appendChild(meta);
  div.onclick = e => { if (e.target.tagName !== 'BUTTON' && e.target.tagName !== 'VIDEO' && e.target.tagName !== 'A') openMsgMenu(m); };
  box.appendChild(div); box.scrollTop = box.scrollHeight;
}

/* === APP.JS: ЧАСТЬ 7 ИЗ 8 (ЗВОНКИ С TURN-СЕРВЕРОМ И МЕНЮ СООБЩЕНИЙ) === */
let callPC = null, localStream = null, callPeer = null, callVideoMode = false, iceQueue = [], callTimerInt = null, callSec = 0, micMuted = false, camOff = false, facingMode = 'user';

function createCallPC() {
  if (callPC) callPC.close();
  iceQueue = [];
  callPC = new RTCPeerConnection({ iceServers: ICE_SERVERS, iceCandidatePoolSize: 4 });

  callPC.onicecandidate = e => {
    if (e.candidate && callPeer && engine) engine.send({ sys: 'call_sig', sub: 'ice', toUser: callPeer, cand: e.candidate });
  };
  callPC.ontrack = e => {
    const rem = document.getElementById('remoteVid');
    if (rem.srcObject !== e.streams[0]) rem.srcObject = e.streams[0];
  };
  callPC.onconnectionstatechange = () => {
    if (!callPC) return;
    if (callPC.connectionState === 'connected') startCallTimer();
    else if (['failed', 'disconnected', 'closed'].includes(callPC.connectionState)) endCall(false);
  };
}

function startCallTimer() {
  if (callTimerInt) return;
  callSec = 0;
  callTimerInt = setInterval(() => {
    callSec++;
    const m = String(Math.floor(callSec / 60)).padStart(2, '0');
    const s = String(callSec % 60).padStart(2, '0');
    document.getElementById('callState').textContent = m + ':' + s;
  }, 1000);
}

function renderActiveCallControls() {
  const bar = document.getElementById('callControls');
  bar.innerHTML = `
    <button class="cbtn ${micMuted ? 'off' : ''}" id="btnMuteMic">${micMuted ? '🔇' : '🎙'}</button>
    ${callVideoMode ? `<button class="cbtn ${camOff ? 'off' : ''}" id="btnToggleCam">${camOff ? '🚫' : '📹'}</button>` : ''}
    ${callVideoMode ? `<button class="cbtn" id="btnFlipCam">🔄</button>` : ''}
    <button class="cbtn end" id="btnHangupCall">📵</button>
  `;
  document.getElementById('btnHangupCall').onclick = () => endCall(true);
  document.getElementById('btnMuteMic').onclick = () => {
    micMuted = !micMuted;
    if (localStream) localStream.getAudioTracks().forEach(t => t.enabled = !micMuted);
    renderActiveCallControls();
  };
  if (document.getElementById('btnToggleCam')) {
    document.getElementById('btnToggleCam').onclick = () => {
      camOff = !camOff;
      if (localStream) localStream.getVideoTracks().forEach(t => t.enabled = !camOff);
      renderActiveCallControls();
    };
  }
  if (document.getElementById('btnFlipCam')) {
    document.getElementById('btnFlipCam').onclick = async () => {
      if (!localStream || !callPC) return;
      facingMode = facingMode === 'user' ? 'environment' : 'user';
      try {
        const newStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode }, audio: false });
        const newTrack = newStream.getVideoTracks()[0];
        const sender = callPC.getSenders().find(s => s.track && s.track.kind === 'video');
        if (sender) await sender.replaceTrack(newTrack);
        localStream.getVideoTracks().forEach(t => t.stop());
        localStream.removeTrack(localStream.getVideoTracks()[0]);
        localStream.addTrack(newTrack);
        document.getElementById('localVid').srcObject = localStream;
      } catch {}
    };
  }
}
/* === ПРОДОЛЖЕНИЕ ЧАСТИ 7: СИГНАЛЫ ЗВОНКОВ И МЕНЮ СООБЩЕНИЙ === */
async function startCall(video) {
  if (!activeId || chats[activeId]?.isGroup || chats[activeId]?.isSaved) return;
  callPeer = activeId; callVideoMode = video; micMuted = false; camOff = false; facingMode = 'user';
  const c = chats[callPeer];
  setAvaHTML(document.getElementById('callAva'), c.name, c.ava);
  document.getElementById('callName').textContent = c.name;
  document.getElementById('callState').textContent = 'Вызов...';
  document.getElementById('localVid').style.display = video ? 'block' : 'none';
  document.getElementById('callOverlay').style.display = 'flex';
  renderActiveCallControls();

  try {
    localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: video ? { facingMode: 'user' } : false });
    document.getElementById('localVid').srcObject = localStream;
    createCallPC();
    localStream.getTracks().forEach(t => callPC.addTrack(t, localStream));
    const offer = await callPC.createOffer();
    await callPC.setLocalDescription(offer);
    engine.send({ sys: 'call_sig', sub: 'offer', toUser: callPeer, video, sdp: offer });
  } catch (e) { alert('Не удалось включить камеру/микрофон: ' + e.message); endCall(true); }
}

async function handleCallSignal(pkt) {
  if (pkt.sub === 'offer') {
    callPeer = pkt.fromUser; callVideoMode = !!pkt.video; micMuted = false; camOff = false;
    setAvaHTML(document.getElementById('callAva'), pkt.fromName || pkt.fromUser, pkt.fromAva);
    document.getElementById('callName').textContent = (pkt.fromName || '@' + pkt.fromUser) + (pkt.video ? ' • Видео' : ' • Аудио');
    document.getElementById('callState').textContent = 'Входящий звонок...';
    document.getElementById('localVid').style.display = pkt.video ? 'block' : 'none';
    document.getElementById('callOverlay').style.display = 'flex';
    SoundFX.play('chime');

    document.getElementById('callControls').innerHTML = `<button class="cbtn ans" id="btnAnsCall">📞</button><button class="cbtn end" id="btnDeclineCall">📵</button>`;
    document.getElementById('btnDeclineCall').onclick = () => endCall(true);
    document.getElementById('btnAnsCall').onclick = async () => {
      try {
        localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: callVideoMode ? { facingMode: 'user' } : false });
        document.getElementById('localVid').srcObject = localStream;
        createCallPC();
        localStream.getTracks().forEach(t => callPC.addTrack(t, localStream));
        await callPC.setRemoteDescription(new RTCSessionDescription(pkt.sdp));
        for (const cand of iceQueue) await callPC.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        iceQueue = [];
        const ans = await callPC.createAnswer();
        await callPC.setLocalDescription(ans);
        engine.send({ sys: 'call_sig', sub: 'answer', toUser: callPeer, sdp: ans });
        renderActiveCallControls();
      } catch (e) { alert('Ошибка камеры/микрофона: ' + e.message); endCall(true); }
    };
  } else if (pkt.sub === 'answer' && callPC) {
    await callPC.setRemoteDescription(new RTCSessionDescription(pkt.sdp));
    for (const cand of iceQueue) await callPC.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
    iceQueue = [];
  } else if (pkt.sub === 'ice' && callPC) {
    if (callPC.remoteDescription) await callPC.addIceCandidate(new RTCIceCandidate(pkt.cand)).catch(() => {});
    else iceQueue.push(pkt.cand);
  } else if (pkt.sub === 'hangup') {
    endCall(false);
  }
}

function endCall(sendSig) {
  clearInterval(callTimerInt); callTimerInt = null;
  if (sendSig && callPeer && engine) engine.send({ sys: 'call_sig', sub: 'hangup', toUser: callPeer });
  if (localStream) { localStream.getTracks().forEach(t => t.stop()); localStream = null; }
  if (callPC) { callPC.close(); callPC = null; }
  document.getElementById('remoteVid').srcObject = null;
  document.getElementById('localVid').srcObject = null;
  callPeer = null; iceQueue = [];
  document.getElementById('callOverlay').style.display = 'none';
}

document.getElementById('btnCallAudio').onclick = () => startCall(false);
document.getElementById('btnCallVideo').onclick = () => startCall(true);

const modal = document.getElementById('modal'), mBox = document.getElementById('modalContent');
modal.onclick = e => { if (e.target === modal) modal.style.display = 'none'; };

function openMsgMenu(m) {
  const c = chats[activeId];
  modal.classList.remove('center');
  mBox.innerHTML = `<div class="sub" style="margin-bottom:8px;">Действия с сообщением</div>
    <div style="display:flex;justify-content:space-around;font-size:26px;margin-bottom:10px;cursor:pointer;" id="reactRow"><span>❤️</span><span>👍</span><span>🔥</span><span>😂</span><span>😮</span></div>
    <button class="act-btn" id="actReply">↩️ Ответить</button>
    <button class="act-btn" id="actSave">⭐ Сохранить в Избранное</button>
    ${m.kind === 'text' ? '<button class="act-btn" id="actPin">📌 Закрепить вверху</button>' : ''}
    ${m.kind === 'text' ? '<button class="act-btn" id="actCopy">📋 Копировать текст</button>' : ''}
    <button class="act-btn danger" id="actDelMe">🗑 Удалить у меня</button>
    <button class="act-btn danger" id="actDelAll">💥 Удалить у всех</button>`;
  modal.style.display = 'flex';

  document.getElementById('reactRow').onclick = e => {
    if (e.target.tagName !== 'SPAN') return;
    m.react = e.target.textContent; saveState(); modal.style.display = 'none'; openDialog(activeId, c.name, c.isGroup);
    if (!c.isSaved && engine) engine.send({ sys: 'react_msg', msgId: m.msgId, emoji: m.react, toUser: c.isGroup ? null : c.id, isGroup: c.isGroup, groupCode: c.code });
  };
  document.getElementById('actReply').onclick = () => {
    replyQuote = m.kind === 'text' ? m.content.slice(0, 60) : '📎 Вложение';
    document.getElementById('replyPreview').textContent = 'Ответ: ' + replyQuote;
    document.getElementById('replyBar').style.display = 'flex'; modal.style.display = 'none'; txtInp.focus();
  };
  document.getElementById('actSave').onclick = () => {
    chats.saved.msgs.push({ ...m, msgId: 'sv_' + Date.now(), who: 'me' }); saveState(); modal.style.display = 'none'; alert('Сохранено в Избранное');
  };
  if (document.getElementById('actPin')) document.getElementById('actPin').onclick = () => { c.pinned = m.content; saveState(); modal.style.display = 'none'; openDialog(activeId, c.name, c.isGroup); };
  if (document.getElementById('actCopy')) document.getElementById('actCopy').onclick = async () => { try { await navigator.clipboard.writeText(m.content); } catch {} modal.style.display = 'none'; };
  document.getElementById('actDelMe').onclick = () => { c.msgs = c.msgs.filter(x => x.msgId !== m.msgId); saveState(); modal.style.display = 'none'; openDialog(activeId, c.name, c.isGroup); };
  document.getElementById('actDelAll').onclick = () => {
    c.msgs = c.msgs.filter(x => x.msgId !== m.msgId); saveState(); modal.style.display = 'none'; openDialog(activeId, c.name, c.isGroup);
    if (!c.isSaved && engine) engine.send({ sys: 'del_msg', msgId: m.msgId, toUser: c.isGroup ? null : c.id, isGroup: c.isGroup, groupCode: c.code });
  };
}
/* === ОСТАТОК APP.JS: КУСОК 1 ИЗ 4 === */
async function startCall(video) {
  if (!activeId || chats[activeId]?.isGroup || chats[activeId]?.isSaved) return;
  callPeer = activeId; callVideoMode = video; micMuted = false; camOff = false; facingMode = 'user';
  const c = chats[callPeer];
  setAvaHTML(document.getElementById('callAva'), c.name, c.ava);
  document.getElementById('callName').textContent = c.name;
  document.getElementById('callState').textContent = 'Вызов...';
  document.getElementById('localVid').style.display = video ? 'block' : 'none';
  document.getElementById('callOverlay').style.display = 'flex';
  renderActiveCallControls();

  try {
    localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: video ? { facingMode: 'user' } : false });
    document.getElementById('localVid').srcObject = localStream;
    createCallPC();
    localStream.getTracks().forEach(t => callPC.addTrack(t, localStream));
    const offer = await callPC.createOffer();
    await callPC.setLocalDescription(offer);
    engine.send({ sys: 'call_sig', sub: 'offer', toUser: callPeer, video, sdp: offer });
  } catch (e) { alert('Не удалось включить камеру/микрофон: ' + e.message); endCall(true); }
}

async function handleCallSignal(pkt) {
  if (pkt.sub === 'offer') {
    callPeer = pkt.fromUser; callVideoMode = !!pkt.video; micMuted = false; camOff = false;
    setAvaHTML(document.getElementById('callAva'), pkt.fromName || pkt.fromUser, pkt.fromAva);
    document.getElementById('callName').textContent = (pkt.fromName || '@' + pkt.fromUser) + (pkt.video ? ' • Видео' : ' • Аудио');
    document.getElementById('callState').textContent = 'Входящий звонок...';/* === ОСТАТОК APP.JS: КУСОК 2 ИЗ 4 === */
function endCall(sendSig) {
  clearInterval(callTimerInt); callTimerInt = null;
  if (sendSig && callPeer && engine) engine.send({ sys: 'call_sig', sub: 'hangup', toUser: callPeer });
  if (localStream) { localStream.getTracks().forEach(t => t.stop()); localStream = null; }
  if (callPC) { callPC.close(); callPC = null; }
  document.getElementById('remoteVid').srcObject = null;
  document.getElementById('localVid').srcObject = null;
  callPeer = null; iceQueue = [];
  document.getElementById('callOverlay').style.display = 'none';
}

document.getElementById('btnCallAudio').onclick = () => startCall(false);
document.getElementById('btnCallVideo').onclick = () => startCall(true);

const modal = document.getElementById('modal'), mBox = document.getElementById('modalContent');
modal.onclick = e => { if (e.target === modal) modal.style.display = 'none'; };

function openMsgMenu(m) {
  const c = chats[activeId];
  modal.classList.remove('center');
  mBox.innerHTML = `<div class="sub" style="margin-bottom:8px;">Действия с сообщением</div>
    <div style="display:flex;justify-content:space-around;font-size:26px;margin-bottom:10px;cursor:pointer;" id="reactRow"><span>❤️</span><span>👍</span><span>🔥</span><span>😂</span><span>😮</span></div>
    <button class="act-btn" id="actReply">↩️ Ответить</button>
    <button class="act-btn" id="actSave">⭐ Сохранить в Избранное</button>
    ${m.kind === 'text' ? '<button class="act-btn" id="actPin">📌 Закрепить вверху</button>' : ''}
    ${m.kind === 'text' ? '<button class="act-btn" id="actCopy">📋 Копировать текст</button>' : ''}
    <button class="act-btn danger" id="actDelMe">🗑 Удалить у меня</button>
    <button class="act-btn danger" id="actDelAll">💥 Удалить у всех</button>`;
  modal.style.display = 'flex';

  document.getElementById('reactRow').onclick = e => {
    if (e.target.tagName !== 'SPAN') return;
    m.react = e.target.textContent; saveState(); modal.style.display = 'none'; openDialog(activeId, c.name, c.isGroup);
    if (!c.isSaved && engine) engine.send({ sys: 'react_msg', msgId: m.msgId, emoji: m.react, toUser: c.isGroup ? null : c.id, isGroup: c.isGroup, groupCode: c.code });
  };
  document.getElementById('actReply').onclick = () => {
    replyQuote = m.kind === 'text' ? m.content.slice(0, 60) : '📎 Вложение';
    document.getElementById('replyPreview').textContent = 'Ответ: ' + replyQuote;
    document.getElementById('replyBar').style.display = 'flex'; modal.style.display = 'none'; txtInp.focus();
  };
  document.getElementById('actSave').onclick = () => {
    chats.saved.msgs.push({ ...m, msgId: 'sv_' + Date.now(), who: 'me' }); saveState(); modal.style.display = 'none'; alert('Сохранено в Избранное');
  };
  if (document.getElementById('actPin')) document.getElementById('actPin').onclick = () => { c.pinned = m.content; saveState(); modal.style.display = 'none'; openDialog(activeId, c.name, c.isGroup); };
  if (document.getElementById('actCopy')) document.getElementById('actCopy').onclick = async () => { try { await navigator.clipboard.writeText(m.content); } catch {} modal.style.display = 'none'; };
  document.getElementById('actDelMe').onclick = () => { c.msgs = c.msgs.filter(x => x.msgId !== m.msgId); saveState(); modal.style.display = 'none'; openDialog(activeId, c.name, c.isGroup); };
  document.getElementById('actDelAll').onclick = () => {
    c.msgs = c.msgs.filter(x => x.msgId !== m.msgId); saveState(); modal.style.display = 'none'; openDialog(activeId, c.name, c.isGroup);
    if (!c.isSaved && engine) engine.send({ sys: 'del_msg', msgId: m.msgId, toUser: c.isGroup ? null : c.id, isGroup: c.isGroup, groupCode: c.code });
  };
}

function openMoodModal() {
  modal.classList.add('center');
  mBox.innerHTML = `<h3 style="margin:0 0 8px;">Статус «В эфире»</h3>
    <div style="display:flex;justify-content:space-around;font-size:26px;margin:12px 0;cursor:pointer;" id="moodPick">
      <span>✨</span><span>🚀</span><span>☕</span><span>🎧</span><span>🚗</span><span>🔕</span>
    </div>
    <input type="text" id="moodTextInp" value="${profile.statusNote || ''}" placeholder="Короткая заметка..." />
    <button id="saveMoodBtn" class="btn">Сохранить</button>`;
  modal.style.display = 'flex';
  let pickedMood = profile.mood || '✨';
  document.getElementById('moodPick').onclick = e => { if (e.target.tagName === 'SPAN') pickedMood = e.target.textContent; };
  document.getElementById('saveMoodBtn').onclick = () => {
    profile.mood = pickedMood; profile.statusNote = document.getElementById('moodTextInp').value.trim();/* === ОСТАТОК APP.JS: КУСОК 3 ИЗ 4 === */
function openSettingsScreen() {
  tempAva = profile.ava || '';
  const avaHtml = tempAva ? `<img src="${tempAva}" />` : profile.name.slice(0, 1).toUpperCase();
  const link = location.origin + location.pathname + '?u=' + profile.user;
  if (engine && profile.isAdmin) engine.send({ sys: 'get_stats' });

  const body = document.getElementById('settingsBody');
  body.innerHTML = `
    <div id="adminSection"></div>
    <div class="set-section">
      <div class="set-title">Личный профиль (@${profile.user})</div>
      <div class="ava-center">
        <div class="ava-pick" id="setAvaBox">${avaHtml}</div>
        <input type="file" id="setAvaInp" accept="image/*" style="display:none" />
        <div class="sub" style="margin-top:4px;">Нажмите на фото, чтобы изменить</div>
      </div>
      <div class="label">Отображаемое имя:</div>
      <input type="text" id="setNameInp" value="${profile.name}" />
      <div class="label">Новый пароль (если хотите сменить):</div>
      <input type="password" id="setPassInp" placeholder="Новый пароль (от 3 символов)" />
    </div>

    <div class="set-section">
      <div class="set-title">Оформление и интерфейс</div>
      <div class="label">Цветовая тема:</div>
      <div class="theme-grid" id="setThemeGrid">
        <div class="theme-chip ${profile.theme==='indigo'?'active':''}" data-t="indigo">🌌 Космос</div>
        <div class="theme-chip ${profile.theme==='oled'?'active':''}" data-t="oled">🌑 OLED Чёрная</div>
        <div class="theme-chip ${profile.theme==='light'?'active':''}" data-t="light">☀️ Дневная</div>
        <div class="theme-chip ${profile.theme==='emerald'?'active':''}" data-t="emerald">🌲 Изумруд</div>
      </div>
      <div class="label">Фон (обои) диалогов:</div>
      <div class="theme-grid" id="setWallGrid">
        <div class="theme-chip ${profile.wall==='none'?'active':''}" data-w="none">Без узора</div>
        <div class="theme-chip ${profile.wall==='aurora'?'active':''}" data-w="aurora">✨ Сияние</div>
        <div class="theme-chip ${profile.wall==='dots'?'active':''}" data-w="dots">⠿ Точки</div>
        <div class="theme-chip ${profile.wall==='grid'?'active':''}" data-w="grid">⊞ Сетка</div>
      </div>
      <div class="label">Размер текста сообщений:</div>
      <div class="theme-grid" id="setFontGrid">
        <div class="theme-chip ${profile.fontSize===13?'active':''}" data-f="13">Мелкий (13px)</div>
        <div class="theme-chip ${profile.fontSize===15?'active':''}" data-f="15">Обычный (15px)</div>
        <div class="theme-chip ${profile.fontSize===17?'active':''}" data-f="17">Крупный (17px)</div>
        <div class="theme-chip ${profile.fontSize===19?'active':''}" data-f="19">Максимум (19px)</div>
      </div>
    </div>

    <div class="set-section">
      <div class="set-title">Звук и Push-уведомления</div>
      <div class="theme-grid" id="setSoundGrid">
        <div class="theme-chip ${profile.sound==='crystal'?'active':''}" data-s="crystal">🔔 Кристалл</div>
        <div class="theme-chip ${profile.sound==='drop'?'active':''}" data-s="drop">💧 Капля</div>
        <div class="theme-chip ${profile.sound==='chime'?'active':''}" data-s="chime">✨ Аккорд</div>
        <div class="theme-chip ${profile.sound==='pulse'?'active':''}" data-s="pulse">🎵 Пульс</div>
      </div>
      <button id="btnTestPush" class="btn sec">🔔 Включить / Проверить Push</button>
    </div>

    <div class="set-section">
      <div class="set-title">Пригласить собеседника</div>
      <canvas id="myQrC"></canvas>
      <button id="btnCopyMyLink" class="btn sec">📋 Скопировать ссылку на мой профиль</button>
    </div>

    <div class="set-section">
      <div class="set-title">Сеть и аккаунт</div>
      <button id="btnForceReconn" class="btn sec">🔄 Переподключить сеть (LTE / Wi-Fi)</button>
      <button id="btnLogout" class="btn danger">🚪 Выйти из аккаунта</button>
    </div>
  `;
/* === ОСТАТОК APP.JS: КУСОК 4 ИЗ 4 (ФИНАЛ) === */
  showScreen('settingsScreen');
  FastQR.draw(document.getElementById('myQrC'), link);
  if (adminData) renderAdminPanel();

  document.getElementById('setAvaBox').onclick = () => document.getElementById('setAvaInp').click();
  document.getElementById('setAvaInp').onchange = e => {
    if (e.target.files[0]) compressImg(e.target.files[0], 112, 0.78, url => {
      tempAva = url; document.getElementById('setAvaBox').innerHTML = `<img src="${url}" />`;
    });
  };
  document.getElementById('setThemeGrid').onclick = e => {
    if (!e.target.dataset.t) return;
    profile.theme = e.target.dataset.t; applyAppearance();
    document.querySelectorAll('#setThemeGrid .theme-chip').forEach(c => c.classList.remove('active')); e.target.classList.add('active');
  };
  document.getElementById('setWallGrid').onclick = e => {
    if (!e.target.dataset.w) return;
    profile.wall = e.target.dataset.w; applyAppearance();
    document.querySelectorAll('#setWallGrid .theme-chip').forEach(c => c.classList.remove('active')); e.target.classList.add('active');
  };
  document.getElementById('setFontGrid').onclick = e => {
    if (!e.target.dataset.f) return;
    profile.fontSize = Number(e.target.dataset.f); applyAppearance();
    document.querySelectorAll('#setFontGrid .theme-chip').forEach(c => c.classList.remove('active')); e.target.classList.add('active');
  };
  document.getElementById('setSoundGrid').onclick = e => {
    if (!e.target.dataset.s) return;
    profile.sound = e.target.dataset.s; SoundFX.play(profile.sound);
    document.querySelectorAll('#setSoundGrid .theme-chip').forEach(c => c.classList.remove('active')); e.target.classList.add('active');
  };
  document.getElementById('btnTestPush').onclick = () => subscribePush(true);
  document.getElementById('btnCopyMyLink').onclick = async () => { try { await navigator.clipboard.writeText(link); alert('Ссылка скопирована!'); } catch { alert(link); } };
  document.getElementById('btnForceReconn').onclick = () => { if (engine) engine.forceReconnect('Обновление сети...'); showScreen('listScreen'); };
  document.getElementById('btnLogout').onclick = async () => { if (!confirm('Выйти из аккаунта?')) return; if (engine) engine.manualClose = true; await Vault.clearAll(); location.reload(); };
}

function renderAdminPanel() {
  const sec = document.getElementById('adminSection');
  if (!sec || !adminData) return;
  sec.innerHTML = `
    <div class="set-section" style="border-color:var(--accent);">
      <div class="set-title">👑 Панель администратора</div>
      <div id="adminStatsBox" style="font-size:13px;line-height:1.5;">
        Онлайн сейчас: <b>${adminData.onlineCount}</b> из <b>${adminData.totalUsers}</b><br>
        <span style="color:var(--sub);">В сети: ${adminData.onlineList.length ? adminData.onlineList.map(u => '@' + u).join(', ') : 'никого'}</span>
      </div>
      <div class="label">Инвайт-код для регистрации новых участников:</div>
      <div style="display:flex;gap:8px;">
        <input type="text" id="adminInvInp" value="${adminData.inviteCode}" />
        <button id="btnSetInv" class="btn" style="margin:0;width:auto;padding:0 16px;">Сменить</button>
      </div>
    </div>`;
  document.getElementById('btnSetInv').onclick = () => {
    const nc = document.getElementById('adminInvInp').value.trim().toUpperCase();
    if (nc.length < 3) return alert('Код минимум 3 символа');
    engine.send({ sys: 'set_invite', newCode: nc });
    alert('Новый инвайт-код установлен: ' + nc);
  };
}

function saveAllSettings() {
  const newName = document.getElementById('setNameInp').value.trim();
  const newPass = document.getElementById('setPassInp').value.trim();
  if (!newName) return alert('Имя не может быть пустым');
  if (newPass && newPass.length < 3) return alert('Новый пароль минимум 3 символа');

  profile.name = newName; profile.ava = tempAva;
  if (newPass) profile.pass = newPass;
  saveState();
  setAvaHTML(document.getElementById('myAvatar'), profile.name, profile.ava);
  document.getElementById('myTitle').textContent = profile.name + ' (@' + profile.user + ')';
  renderStories();
  if (engine) engine.send({ sys: 'update_profile', name: profile.name, ava: profile.ava, newPass: newPass || '' });
  showScreen('listScreen');
}

document.getElementById('btnOpenProfile').onclick = openSettingsScreen;
document.getElementById('btnSettings').onclick = openSettingsScreen;
document.getElementById('btnCloseSettings').onclick = () => showScreen('listScreen');
document.getElementById('btnSaveSettingsTop').onclick = saveAllSettings;

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

async function subscribePush(showTest) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    if (showTest) alert('На iPhone сначала добавьте сайт на экран «Домой» через кнопку Поделиться.');
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') {
    if (showTest) alert('Вы запретили уведомления в настройках браузера/телефона.');
    return;
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
      });
    }
    if (engine) engine.send({ sys: 'push_sub', sub: sub.toJSON() });
    if (showTest) reg.showNotification('AURA', { body: 'Уведомления и звонки в фоне подключены!', icon: 'icon.png' });
  } catch (err) {
    if (showTest) alert('Ошибка подписки Push: ' + err.message);
  }
}

    saveState(); modal.style.display = 'none'; renderStories();
    document.getElementById('netStatus').textContent = (profile.mood || '') + ' ' + (profile.statusNote || 'в сети');
  };
}

document.getElementById('btnNewChat').onclick = () => {
  modal.classList.add('center');
  mBox.innerHTML = `<h3 style="margin:0 0 10px;">Новый личный чат</h3>
    <input type="text" id="newChatUserInp" placeholder="Введите @ник собеседника" autocapitalize="none" />
    <button id="startNewChatBtn" class="btn">Открыть диалог</button>`;
  modal.style.display = 'flex';
  document.getElementById('startNewChatBtn').onclick = () => {
    const u = cleanUser(document.getElementById('newChatUserInp').value);
    if (u.length < 3 || u === profile.user) return alert('Введите корректный @ник');
    modal.style.display = 'none'; openDialog(u, '@' + u, false);
  };
};

document.getElementById('btnNewGroup').onclick = () => {
  modal.classList.add('center');
  mBox.innerHTML = `<h3 style="margin:0 0 10px;">Групповой чат</h3>
    <input type="text" id="grpCodeInp" placeholder="Код группы (например: family)" autocapitalize="none" />
    <input type="text" id="grpNameInp" placeholder="Название группы" style="margin-top:8px;" />
    <button id="joinGrpBtn" class="btn">Войти / Создать группу</button>`;
  modal.style.display = 'flex';
  document.getElementById('joinGrpBtn').onclick = () => {
    const code = cleanUser(document.getElementById('grpCodeInp').value);
    const name = document.getElementById('grpNameInp').value.trim() || ('Группа #' + code);
    if (code.length < 2) return alert('Введите код группы');
    modal.style.display = 'none'; joinGroup(code, name);
  };
};


    document.getElementById('localVid').style.display = pkt.video ? 'block' : 'none';
    document.getElementById('callOverlay').style.display = 'flex';
    SoundFX.play('chime');

    document.getElementById('callControls').innerHTML = `<button class="cbtn ans" id="btnAnsCall">📞</button><button class="cbtn end" id="btnDeclineCall">📵</button>`;
    document.getElementById('btnDeclineCall').onclick = () => endCall(true);
    document.getElementById('btnAnsCall').onclick = async () => {
      try {
        localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: callVideoMode ? { facingMode: 'user' } : false });
        document.getElementById('localVid').srcObject = localStream;
        createCallPC();
        localStream.getTracks().forEach(t => callPC.addTrack(t, localStream));
        await callPC.setRemoteDescription(new RTCSessionDescription(pkt.sdp));
        for (const cand of iceQueue) await callPC.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        iceQueue = [];
        const ans = await callPC.createAnswer();
        await callPC.setLocalDescription(ans);
        engine.send({ sys: 'call_sig', sub: 'answer', toUser: callPeer, sdp: ans });
        renderActiveCallControls();
      } catch (e) { alert('Ошибка камеры/микрофона: ' + e.message); endCall(true); }
    };
  } else if (pkt.sub === 'answer' && callPC) {
    await callPC.setRemoteDescription(new RTCSessionDescription(pkt.sdp));
    for (const cand of iceQueue) await callPC.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
    iceQueue = [];
  } else if (pkt.sub === 'ice' && callPC) {
    if (callPC.remoteDescription) await callPC.addIceCandidate(new RTCIceCandidate(pkt.cand)).catch(() => {});
    else iceQueue.push(pkt.cand);
  } else if (pkt.sub === 'hangup') {
    endCall(false);
  }
}
