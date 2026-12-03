let client=null, timer=null, pendingInvite=invite, authMode='login', authNotice='', accountLoading=null, booted=false;
const demoSave=save;
function enter(){return demoEnter()}
const base=()=>location.origin+location.pathname;
const fail=e=>alert(e.message||String(e));
async function checked(p){let {data,error}=await p;if(error)throw error;return data}
function login(){if(!client){demoLogin();return}nav();app.innerHTML=`<div class="panel" style="max-width:500px;margin:auto"><h1>Tulay</h1><p>Bridging minds, building connections.</p><div class="row"><button type="button" onclick="selectAuthRole('student')" aria-pressed="${role==='student'}" class="${role==='student'?'':'alt'}">Student</button><button type="button" onclick="selectAuthRole('teacher')" aria-pressed="${role==='teacher'}" class="${role==='teacher'?'':'alt'}">Teacher</button></div><h2>${role==='teacher'?'Teacher':'Student'} · ${authMode==='register'?'Register':'Sign in'}</h2>${authNotice?`<p class="hint" role="status">${esc(authNotice)}</p>`:''}<form id="authform">${authMode==='register'?'<label>Display name</label><input id="display" required maxlength="60">':''}<label>Email</label><input id="email" type="email" required autocomplete="email"><label>Password</label><input id="password" type="password" minlength="8" required autocomplete="${authMode==='register'?'new-password':'current-password'}"><p></p><button>${authMode==='register'?'Create account':'Sign in'}</button></form><p></p><button class="alt" onclick="authMode=authMode==='login'?'register':'login';login()">${authMode==='login'?'Create account':'Back to sign in'}</button> <button class="alt" onclick="resetRequest()">Forgot password?</button><p class="muted">Teacher access requires administrator approval.</p></div>`;$('authform').onsubmit=async e=>{e.preventDefault();try{let email=$('email').value,password=$('password').value;if(authMode==='register'){let d=await checked(client.auth.signUp({email,password,options:{data:{display_name:$('display').value},emailRedirectTo:base()+(pendingInvite?'?room='+encodeURIComponent(pendingInvite):'')}}));if(!d.session){authMode='login';authNotice='Almost there! We sent a confirmation link to '+email+'. Open it on this device and you will come back here signed in. (Check spam too.)';login();return}}else await checked(client.auth.signInWithPassword({email,password}));await loadAccount()}catch(e){fail(e)}}}
function selectAuthRole(next){role=next;login()}
async function resetRequest(){let email=$('email').value;if(!email){alert('Enter your registered email first.');return}try{await checked(client.auth.resetPasswordForEmail(email,{redirectTo:base()+'?reset=1'}));alert('If the account exists, check your email for a reset link.')}catch(e){fail(e)}}
function resetPage(){app.innerHTML='<div class="panel"><h2>Set a new password</h2><form id="resetform"><label>New password</label><input id="newpass" type="password" minlength="8" required><p></p><button>Update password</button></form></div>';$('resetform').onsubmit=async e=>{e.preventDefault();try{await checked(client.auth.updateUser({password:$("newpass").value}));history.replaceState({},"",base());await loadAccount()}catch(e){fail(e)}}}
async function loadAccount(){if(accountLoading)return accountLoading;accountLoading=_loadAccount().finally(()=>{accountLoading=null});return accountLoading}
async function _loadAccount(){authNotice='';let d=await checked(client.auth.getUser());if(!d.user)return login();me=d.user.id;let p=await checked(client.from('profiles').select('*').eq('id',me).maybeSingle());if(!p){await checked(client.from('profiles').insert({id:me,name:d.user.user_metadata.display_name||'Learner',avatar:{skin,hair,shirt}}))}await refresh();role=user().role;nav();if(pendingInvite){let code=pendingInvite;pendingInvite='';await join(code)}else role==='teacher'?teacher():home()}
async function refresh(){let [ps,rs,ms,ls,pr]=await Promise.all(['profiles','rooms','members','lessons','progress'].map(t=>checked(client.from(t).select('*'))));db={users:{},rooms:{},lessons:[...initial,...ls.map(l=>({...l.data,id:l.id,room:l.room,owner:l.owner}))],messages:{}};for(let p of ps)db.users[p.id]={...p,avatar:{skin,hair,shirt,...p.avatar},rooms:ms.filter(m=>m.uid===p.id).map(m=>m.room),done:{},scores:{}};for(let r of rs)db.rooms[r.id]=r;for(let p of pr)if(db.users[p.uid])db.users[p.uid].done[p.lesson]=p.xp}
save=()=>{if(!client)return demoSave();let u=user();if(u)client.from('profiles').update({avatar:u.avatar,env:u.env}).eq('id',me).then(({error})=>{if(error)fail(error)})};
async function logout(){if(!client)return demoLogout();clearInterval(timer);leaveLive();await client.auth.signOut();me=null;login()}
async function createRoom(type){if(!client)return demoCreate(type);let n=prompt('Room name');if(!n?.trim())return;try{let id=await checked(client.rpc('make_room',{n:n.trim(),t:type}));await refresh();showRoom(id)}catch(e){fail(e)}}
async function join(code){if(!client)return demoJoin(code);try{try{code=new URL(code).searchParams.get('room')||code}catch{}await checked(client.rpc('join_room',{r:code.trim()}));await refresh();showRoom(code.trim())}catch(e){fail(e);role==='teacher'?teacher():rooms()}}
async function showRoom(id){if(!client)return demoRoom(id);try{chatRoom='';await loadChat(id);demoRoom(id);let p=$('invitenote');if(p)p.textContent='Share this private invitation with trusted classmates. Sign-in is required.';joinLive(id);startPolling(id)}catch(e){fail(e)}}
async function send(t){if(!client)return demoSend(t);t=String(t||'').trim();if(!t)return;let id=room;try{await checked(client.from('messages').insert({room:id,uid:me,text:t.slice(0,300)}));if($('message'))$('message').value='';await loadChat(id);renderChat(id,true)}catch(e){fail(e)}}
function builder(){demoBuilder();if(!client)return;$('build').onsubmit=async e=>{e.preventDefault();let v=id=>$(id).value;let data={subject:v('subject'),grade:v('grade'),title:v('title'),content:v('content'),question:v('question'),answers:[v('a0'),v('a1'),v('a2')],correct:0,xp:Number(v('reward'))};let i=Math.floor(Math.random()*3);[data.answers[0],data.answers[i]]=[data.answers[i],data.answers[0]];data.correct=i;try{await checked(client.from('lessons').insert({id:crypto.randomUUID(),room:v('classroom'),owner:me,data}));await refresh();teacher()}catch(e){fail(e)}}}
async function answer(id,i){if(!client)return demoAnswer(id,i);let l=db.lessons.find(x=>x.id===id);if(!l.room){$('feedback').textContent=i===l.correct?'Correct! Sample lessons are practice only in online mode.':'Try again.';return}try{let n=await checked(client.rpc('finish_lesson',{l:id,a:i}));await refresh();$('feedback').textContent=n?'Correct! Your XP is saved.':'Try again.'}catch(e){fail(e)}}
// ---------- start-up + email links (confirm sign-up, reset password) ----------
function authParams(){const h=new URLSearchParams(location.hash.replace(/^#/,'')),q=new URLSearchParams(location.search);const get=k=>q.get(k)||h.get(k);return {q,h,get}}
function cleanAuthUrl(){const q=new URLSearchParams(location.search),keep=new URLSearchParams();for(const k of ['room','reset'])if(q.has(k))keep.set(k,q.get(k));const qs=keep.toString();history.replaceState({},'',base()+(qs?'?'+qs:''))}
async function handleAuthRedirect(){
  const {q,get}=authParams();
  const err=get('error_description')||get('error');
  if(err){
    const code=get('error_code')||'';
    authNotice=code==='otp_expired'||/expired|invalid/i.test(err)
      ?'That email link has expired or was already used. If you already confirmed, just sign in. Otherwise use "Create account" again to get a new link.'
      :'Email link problem: '+err.replace(/\+/g,' ');
    return;
  }
  const tokenHash=q.get('token_hash'),type=q.get('type');
  if(tokenHash&&type){
    const {error}=await client.auth.verifyOtp({token_hash:tokenHash,type});
    if(error)authNotice='This link could not be used ('+error.message+'). If your email is confirmed, please sign in.';
    return;
  }
  const code=q.get('code');
  if(code){
    const {data}=await client.auth.getSession();
    if(!data.session){
      const {error}=await client.auth.exchangeCodeForSession(code);
      if(error)authNotice='Your email is confirmed. Please sign in with your email and password.';
    }
  }
}
async function boot(){let c=window.TULAY_CONFIG;if(!c||!c.url.startsWith('https://')||!window.supabase){demoLogin();return}
  client=window.supabase.createClient(c.url,c.key,{auth:{detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}});
  let recovering=new URLSearchParams(location.search).has('reset'),hadToken=/access_token=/.test(location.hash);
  client.auth.onAuthStateChange((event,session)=>{
    if(event==='PASSWORD_RECOVERY'){recovering=true;setTimeout(resetPage,0);return}
    if(event==='SIGNED_IN'&&session&&booted&&!me&&!recovering)setTimeout(()=>{if(!me)loadAccount().catch(fail)},0);
  });
  try{await client.auth.getSession()}catch{}
  try{await handleAuthRedirect()}catch(e){authNotice=e.message||String(e)}
  cleanAuthUrl();
  try{let s=await checked(client.auth.getSession());if(s.session){if(recovering)resetPage();else await loadAccount()}else{if(hadToken&&!authNotice)authNotice='We could not finish signing you in from that link. If your email is confirmed, please sign in.';login()}}catch(e){me=null;login();fail(e)}finally{booted=true}}

// ---------- Live rooms, village + public rooms over Supabase Realtime ----------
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

// chat (private rooms)
function setChat(id, rows) {
  rows = rows.slice().sort((a, b) => a.id - b.id).slice(-200);
  // Rows newer than what we already had pop up as speech bubbles (not the history loaded on entry).
  const last = chatRows.length ? chatRows[chatRows.length - 1].id : -Infinity;
  const fresh = chatRoom === id ? rows.filter(m => m.id > last) : [];
  chatRows = rows; chatRoom = id;
  db.messages[id] = rows.map(m => ({ name: nameOf(m.uid), text: m.text }));
  for (const m of fresh) popBubble(m.uid, m.text);
}
async function loadChat(id) {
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
    if (live && live.chatReady && tick % 8) return;
    try { await loadChat(id); renderChat(id); } catch {}
  }, 2500);
}

// presence + movement + talking
function setLiveStatus(text) { const el = $('livestatus'); if (el) el.textContent = text; }
function updateHereNow() {
  const el = $('herenow'); if (!el) return;
  const names = Object.values(others).map(o => esc(o.name)), n = names.length + 1;
  const list = names.slice(0, 12).join(', ') + (names.length > 12 ? ' and ' + (names.length - 12) + ' more' : '');
  el.innerHTML = names.length
    ? `<strong>${n} people here</strong> · You, ${list}`
    : (live && live.kind !== 'room' ? '<strong>1 person here</strong> · Only you are ' + (live.kind === 'village' ? 'in the village' : 'in this room') + ' right now.' : 'Only you are here right now.');
}
const topicOf = (id, kind) => kind === 'village' ? 'village' : kind === 'public' ? 'public:' + String(id).toLowerCase().replace(/[^a-z]/g, '') : 'room:' + id;
const liveHere = L => L.kind === 'village' ? screen === 'world' : L.kind === 'public' ? screen === 'public' && zone === L.id : screen === 'room' && room === L.id;
function stillHere(L) {
  if (live === L && liveHere(L) && $('map')) return true;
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
  if (chatRoom === L.id) { setChat(L.id, chatRows); renderChat(L.id); }
}
function moveOther(L, p) {
  if (!stillHere(L) || !p || typeof p.uid !== 'string' || p.uid === me) return;
  const o = others[p.uid]; if (!o) return;
  o.x = clampX(p.x); o.y = clampY(p.y);
  repaintRoom();
}
function hearSay(L, p) {
  if (!stillHere(L) || !p || typeof p.uid !== 'string' || p.uid === me || typeof p.text !== 'string') return;
  const o = others[p.uid], t = p.text.replace(/\s+/g, ' ').trim().slice(0, 120); if (!o || !t) return;
  showSay(p.uid, o.name, t);
}
onSay = text => {
  const L = live; if (!L || !L.ready || L.kind === 'room' || !liveHere(L)) return;
  Promise.resolve(L.ch.send({ type: 'broadcast', event: 'say', payload: { uid: me, text } })).catch(() => {});
};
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
  trackSoon(1000);
}
onAvatarMove = (x, y) => {
  const L = live; if (!L || !liveHere(L)) return;
  L.pending = { x: Math.round(clampX(x)), y: Math.round(clampY(y)) };
  const wait = 100 - (Date.now() - L.lastSent);
  if (wait <= 0) sendMove(); else if (!L.sendT) L.sendT = setTimeout(sendMove, wait);
};

async function joinLive(id, kind = 'room') {
  if (!client || !me) return;
  if (live && live.id === id && live.kind === kind) { trackSoon(0); updateHereNow(); return; }
  leaveLive();
  const L = { id, kind, ready: false, chatReady: false, lastSent: 0, sendT: null, trackT: null, pending: null };
  live = L;
  try { const s = await client.auth.getSession(); const tok = s.data?.session?.access_token; if (tok) await client.realtime.setAuth(tok); } catch {}
  if (live !== L) return;
  setLiveStatus(kind === 'village' ? 'Connecting to the village…' : kind === 'public' ? 'Connecting to the ' + id + ' room…' : 'Connecting to the live room…');
  updateHereNow();

  L.ch = client.channel(topicOf(id, kind), { config: { private: true, presence: { key: me }, broadcast: { self: false } } });
  L.ch
    .on('presence', { event: 'sync' }, () => syncPresence(L))
    .on('broadcast', { event: 'move' }, ({ payload }) => moveOther(L, payload))
    .on('broadcast', { event: 'say' }, ({ payload }) => hearSay(L, payload))
    .subscribe(status => {
      if (live !== L) return;
      if (status === 'SUBSCRIBED') { L.ready = true; setLiveStatus(''); trackNow(); }
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        L.ready = false;
        setLiveStatus(kind !== 'room'
          ? 'Other explorers are unavailable right now (live connection failed). You can still explore on your own.'
          : 'Live avatars are unavailable right now. Chat still refreshes every few seconds.');
      } else if (status === 'CLOSED') L.ready = false;
    });

  if (kind !== 'room') return;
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
for (const n of ['home', 'rooms', 'teacher', 'world', 'personal', 'customize', 'progress', 'settings', 'lesson', 'openZone', 'zoneLessons', 'publicRoom', 'builder', 'login', 'resetPage']) {
  const f = window[n];
  if (typeof f === 'function') window[n] = function (...a) { leaveLive(); return f.apply(this, a); };
}
window.addEventListener('pagehide', leaveLive);
{
  const openWorld = window.world;
  window.world = function (...a) { const r = openWorld.apply(this, a); if (client && me) joinLive('village', 'village'); return r; };
  const openPublic = window.publicRoom;
  window.publicRoom = function (...a) { const r = openPublic.apply(this, a); if (client && me) joinLive(zone, 'public'); return r; };
}