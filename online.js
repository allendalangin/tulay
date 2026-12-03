let client=null, timer=null, pendingInvite=invite, authMode='login';
const demoSave=save;
function enter(){return demoEnter()}
const base=()=>location.origin+location.pathname;
const fail=e=>alert(e.message||String(e));
async function checked(p){let {data,error}=await p;if(error)throw error;return data}
function login(){if(!client){demoLogin();return}nav();app.innerHTML=`<div class="panel" style="max-width:500px;margin:auto"><h1>Tulay</h1><p>Bridging minds, building connections.</p><div class="row"><button onclick="role='student';login()">Student</button><button onclick="role='teacher';login()">Teacher</button></div><h2>${role==='teacher'?'Teacher':'Student'} · ${authMode==='register'?'Register':'Sign in'}</h2><form id="authform">${authMode==='register'?'<label>Display name</label><input id="display" required maxlength="60">':''}<label>Email</label><input id="email" type="email" required autocomplete="email"><label>Password</label><input id="password" type="password" minlength="8" required autocomplete="${authMode==='register'?'new-password':'current-password'}"><p></p><button>${authMode==='register'?'Create account':'Sign in'}</button></form><p></p><button class="alt" onclick="authMode=authMode==='login'?'register':'login';login()">${authMode==='login'?'Create account':'Back to sign in'}</button> <button class="alt" onclick="resetRequest()">Forgot password?</button><p class="muted">Teacher access requires administrator approval.</p></div>`;$('authform').onsubmit=async e=>{e.preventDefault();try{let email=$('email').value,password=$('password').value;if(authMode==='register'){let d=await checked(client.auth.signUp({email,password,options:{data:{display_name:$('display').value},emailRedirectTo:base()+(pendingInvite?'?room='+encodeURIComponent(pendingInvite):'')}}));if(!d.session){alert('Check your email to confirm your account.');return}}else await checked(client.auth.signInWithPassword({email,password}));await loadAccount()}catch(e){fail(e)}}}
async function resetRequest(){let email=$('email').value;if(!email){alert('Enter your registered email first.');return}try{await checked(client.auth.resetPasswordForEmail(email,{redirectTo:base()+'?reset=1'}));alert('If the account exists, check your email for a reset link.')}catch(e){fail(e)}}
function resetPage(){app.innerHTML='<div class="panel"><h2>Set a new password</h2><form id="resetform"><label>New password</label><input id="newpass" type="password" minlength="8" required><p></p><button>Update password</button></form></div>';$('resetform').onsubmit=async e=>{e.preventDefault();try{await checked(client.auth.updateUser({password:$("newpass").value}));history.replaceState({},"",base());await loadAccount()}catch(e){fail(e)}}}
async function loadAccount(){let d=await checked(client.auth.getUser());if(!d.user)return login();me=d.user.id;let p=await checked(client.from('profiles').select('*').eq('id',me).maybeSingle());if(!p){await checked(client.from('profiles').insert({id:me,name:d.user.user_metadata.display_name||'Learner',avatar:{skin,hair,shirt}}))}await refresh();role=user().role;nav();if(pendingInvite){let code=pendingInvite;pendingInvite='';await join(code)}else role==='teacher'?teacher():home()}
async function refresh(){let [ps,rs,ms,ls,pr]=await Promise.all(['profiles','rooms','members','lessons','progress'].map(t=>checked(client.from(t).select('*'))));db={users:{},rooms:{},lessons:[...initial,...ls.map(l=>({...l.data,id:l.id,room:l.room,owner:l.owner}))],messages:{}};for(let p of ps)db.users[p.id]={...p,avatar:{skin,hair,shirt,...p.avatar},rooms:ms.filter(m=>m.uid===p.id).map(m=>m.room),done:{},scores:{}};for(let r of rs)db.rooms[r.id]=r;for(let p of pr)if(db.users[p.uid])db.users[p.uid].done[p.lesson]=p.xp}
save=()=>{if(!client)return demoSave();let u=user();if(u)client.from('profiles').update({avatar:u.avatar,env:u.env}).eq('id',me).then(({error})=>{if(error)fail(error)})};
async function logout(){if(!client)return demoLogout();clearInterval(timer);leaveLive();await client.auth.signOut();me=null;login()}
async function createRoom(type){if(!client)return demoCreate(type);let n=prompt('Room name');if(!n?.trim())return;try{let id=await checked(client.rpc('make_room',{n:n.trim(),t:type}));await refresh();showRoom(id)}catch(e){fail(e)}}
async function join(code){if(!client)return demoJoin(code);try{try{code=new URL(code).searchParams.get('room')||code}catch{}await checked(client.rpc('join_room',{r:code.trim()}));await refresh();showRoom(code.trim())}catch(e){fail(e);role==='teacher'?teacher():rooms()}}
async function showRoom(id){if(!client)return demoRoom(id);try{await loadChat(id);demoRoom(id);let p=$('invitenote');if(p)p.textContent='Share this private invitation with trusted classmates. Sign-in is required.';joinLive(id);startPolling(id)}catch(e){fail(e)}}
async function send(t){if(!client)return demoSend(t);t=String(t||'').trim();if(!t)return;let id=room;try{await checked(client.from('messages').insert({room:id,uid:me,text:t.slice(0,300)}));if($('message'))$('message').value='';await loadChat(id);renderChat(id,true)}catch(e){fail(e)}}
function builder(){demoBuilder();if(!client)return;$('build').onsubmit=async e=>{e.preventDefault();let v=id=>$(id).value;let data={subject:v('subject'),grade:v('grade'),title:v('title'),content:v('content'),question:v('question'),answers:[v('a0'),v('a1'),v('a2')],correct:0,xp:Number(v('reward'))};let i=Math.floor(Math.random()*3);[data.answers[0],data.answers[i]]=[data.answers[i],data.answers[0]];data.correct=i;try{await checked(client.from('lessons').insert({id:crypto.randomUUID(),room:v('classroom'),owner:me,data}));await refresh();teacher()}catch(e){fail(e)}}}
async function answer(id,i){if(!client)return demoAnswer(id,i);let l=db.lessons.find(x=>x.id===id);if(!l.room){$('feedback').textContent=i===l.correct?'Correct! Sample lessons are practice only in online mode.':'Try again.';return}try{let n=await checked(client.rpc('finish_lesson',{l:id,a:i}));await refresh();$('feedback').textContent=n?'Correct! Your XP is saved.':'Try again.'}catch(e){fail(e)}}
async function boot(){let c=window.TULAY_CONFIG;if(!c||!c.url.startsWith('https://')||!window.supabase){demoLogin();return}client=window.supabase.createClient(c.url,c.key);client.auth.onAuthStateChange((event)=>{if(event==='PASSWORD_RECOVERY')setTimeout(resetPage,0)});try{let s=await checked(client.auth.getSession());if(s.session){if(new URLSearchParams(location.search).has('reset'))resetPage();else await loadAccount()}else login()}catch(e){me=null;login();fail(e)}}

/* ------------------------------------------------------------------
   Live rooms: chat + shared avatars over Supabase Realtime.
   No extra server is needed; everything runs through your Supabase project.

   - Channel 'room:<id>' (private): Presence tells everyone who is in the
     room ({uid, name, avatar, x, y}); Broadcast 'move' sends positions
     while you walk (max ~10 updates per second).
   - Channel 'chat:<id>' (private): Postgres Changes pushes new rows from
     public.messages the moment they are inserted.
   - Polling is kept as a fallback: every 2.5 s while realtime is down,
     every ~20 s as a safety net while it is up.
   Who may join a channel is checked by the realtime.messages policies in
   supabase/schema.sql (only members of that room).
------------------------------------------------------------------- */
let live = null, chatRows = [], chatRoom = '';
const liveNames = {};
const nameOf = uid => db.users[uid]?.name || liveNames[uid] || 'Member';
const cleanName = n => String(n ?? 'Member').slice(0, 40) || 'Member';
function cleanAvatar(a) {
  const out = {};
  if (a && typeof a === 'object')
    for (const k of ['skin', 'hair', 'shirt', 'style', 'outfit', 'headwear', 'glasses', 'extra'])
      if (typeof a[k] === 'string') out[k] = a[k].slice(0, 30);
  return out;
}

// ---------- chat ----------
function setChat(id, rows) {
  rows = rows.slice().sort((a, b) => a.id - b.id).slice(-200);
  chatRows = rows; chatRoom = id;
  db.messages[id] = rows.map(m => ({ name: nameOf(m.uid), text: m.text }));
}
async function loadChat(id) {
  // newest 200, shown oldest -> newest
  const rows = await checked(client.from('messages').select('*').eq('room', id).order('id', { ascending: false }).limit(200));
  setChat(id, rows);
}
function addMessage(id, m) {
  if (chatRoom !== id || !m || chatRows.some(r => r.id === m.id)) return;
  setChat(id, [...chatRows, m]);
  renderChat(id);
}
function startPolling(id) {
  clearInterval(timer);
  let tick = 0;
  timer = setInterval(async () => {
    if (screen !== 'room' || room !== id || !$('chat')) { clearInterval(timer); return; }
    tick++;
    if (live && live.chatReady && tick % 8) return; // realtime is working: only a light safety check
    try { await loadChat(id); renderChat(id); } catch {}
  }, 2500);
}

// ---------- presence + movement ----------
function setLiveStatus(text) { const el = $('livestatus'); if (el) el.textContent = text; }
function updateHereNow() {
  const el = $('herenow'); if (!el) return;
  const names = Object.values(others).map(o => esc(o.name));
  el.innerHTML = names.length ? 'Here now: <strong>You</strong>, ' + names.join(', ') : 'Only you are here right now.';
}
function stillHere(L) {
  if (live === L && screen === 'room' && room === L.id && $('map')) return true;
  if (live === L) leaveLive();
  return false;
}
function syncPresence(L) {
  if (!stillHere(L)) return;
  const state = L.ch.presenceState(), next = {};
  for (const [key, metas] of Object.entries(state)) {
    if (key === me || !metas.length) continue;
    const m = metas[metas.length - 1], prev = others[key];
    liveNames[key] = cleanName(m.name);
    next[key] = {
      name: cleanName(m.name),
      avatar: cleanAvatar(m.avatar),
      x: prev ? prev.x : clampX(m.x),
      y: prev ? prev.y : clampY(m.y),
    };
  }
  others = next;
  updateHereNow();
  repaintRoom();
  if (chatRoom === L.id) { setChat(L.id, chatRows); renderChat(L.id); } // refresh names of new classmates
}
function moveOther(L, p) {
  if (!stillHere(L) || !p || typeof p.uid !== 'string' || p.uid === me) return;
  const o = others[p.uid]; if (!o) return; // wait until presence says who they are
  o.x = clampX(p.x); o.y = clampY(p.y);
  repaintRoom();
}
function trackNow() {
  const L = live; if (!L || !L.ready) return;
  const u = user();
  L.ch.track({ uid: me, name: cleanName(u?.name), avatar: cleanAvatar(u?.avatar), x: Math.round(pos.x), y: Math.round(pos.y) }).catch(() => {});
}
function trackSoon(ms) {
  const L = live; if (!L || L.trackT) return;
  L.trackT = setTimeout(() => { L.trackT = null; if (live === L) trackNow(); }, ms);
}
function sendMove() {
  const L = live; if (!L) return;
  L.sendT = null;
  if (!L.ready || !L.pending || !stillHere(L)) return;
  L.lastSent = Date.now();
  Promise.resolve(L.ch.send({ type: 'broadcast', event: 'move', payload: { uid: me, ...L.pending } })).catch(() => {});
  L.pending = null;
  trackSoon(1000); // keep presence roughly current for people who join later
}
// game.js calls this whenever your avatar moves inside a room.
onAvatarMove = (x, y) => {
  const L = live; if (!L || screen !== 'room' || room !== L.id) return;
  L.pending = { x: Math.round(clampX(x)), y: Math.round(clampY(y)) };
  const wait = 100 - (Date.now() - L.lastSent);
  if (wait <= 0) sendMove(); else if (!L.sendT) L.sendT = setTimeout(sendMove, wait);
};

async function joinLive(id) {
  if (!client || !me) return;
  if (live && live.id === id) { trackSoon(0); updateHereNow(); return; }
  leaveLive();
  const L = { id, ready: false, chatReady: false, lastSent: 0, sendT: null, trackT: null, pending: null };
  live = L;
  // Make sure Realtime uses the signed-in user's token (needed for private channels).
  try { const s = await client.auth.getSession(); const tok = s.data?.session?.access_token; if (tok) await client.realtime.setAuth(tok); } catch {}
  if (live !== L) return;
  setLiveStatus('Connecting to the live room…');

  L.ch = client.channel('room:' + id, { config: { private: true, presence: { key: me }, broadcast: { self: false } } });
  L.ch
    .on('presence', { event: 'sync' }, () => syncPresence(L))
    .on('broadcast', { event: 'move' }, ({ payload }) => moveOther(L, payload))
    .subscribe(status => {
      if (live !== L) return;
      if (status === 'SUBSCRIBED') { L.ready = true; setLiveStatus(''); trackNow(); }
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        L.ready = false;
        setLiveStatus('Live avatars are unavailable right now. Chat still refreshes every few seconds.');
      } else if (status === 'CLOSED') L.ready = false;
    });

  L.chat = client.channel('chat:' + id, { config: { private: true } });
  L.chat
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'room=eq.' + id }, ({ new: m }) => {
      if (live === L) addMessage(id, m);
    })
    .subscribe(status => { if (live === L) L.chatReady = status === 'SUBSCRIBED'; });
}
function leaveLive() {
  const L = live; if (!L) return;
  live = null;
  clearTimeout(L.sendT); clearTimeout(L.trackT);
  for (const ch of [L.ch, L.chat]) if (ch) Promise.resolve(client.removeChannel(ch)).catch(() => {});
  others = {};
}

// Leave the live room whenever another screen opens.
for (const n of ['home', 'rooms', 'teacher', 'world', 'personal', 'customize', 'progress', 'settings', 'lesson', 'openZone', 'builder', 'login', 'resetPage']) {
  const f = window[n];
  if (typeof f === 'function') window[n] = function (...a) { leaveLive(); return f.apply(this, a); };
}
window.addEventListener('pagehide', leaveLive);
