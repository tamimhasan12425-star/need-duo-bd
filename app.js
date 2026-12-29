import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
const $=s=>document.querySelector(s), app=$('#app');
let sb,user,me,acct,lang='en',run=0,recovering=false;
try{lang=localStorage.lang||'en'}catch{}
const L=(en,bn)=>lang==='bn'?bn:en;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const toast=m=>{const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(t.h);t.h=setTimeout(()=>t.style.display='none',3500)};
const q=async p=>{const {data,error}=await p;if(error)throw error;return data};
const RANKS=['Bronze','Silver','Gold','Platinum','Diamond','Heroic','Master','Grandmaster'],STYLES=['Rusher','Sniper','Support','Balanced'],LANGS=['Bangla','English','Both'];
const online=p=>p.last_seen&&Date.now()-new Date(p.last_seen)<12e4;
const empty=(en,bn)=>`<div class="card">${L(en,bn)}</div>`;
const av=p=>p.avatar?`<img class="av" src="${esc(p.avatar)}" alt="">`:`<span class="av">${esc(p.nick?.[0]||'?')}</span>`;
const time=d=>new Date(d).toLocaleString(lang==='bn'?'bn-BD':'en-GB',{dateStyle:'short',timeStyle:'short'});
const btn=(a,id,label,cls='')=>`<button class="${cls}" data-a="${a}" data-id="${esc(id)}">${label}</button>`;
const card=(p,extra='')=>`<div class="card"><div class="row">${av(p)}<div><b>${esc(p.nick||'Unavailable')}</b><br><small class="${online(p)?'on':''}">${online(p)?'● '+L('Online','অনলাইন'):L('Offline','অফলাইন')}</small></div></div>
${p.br_rank?`<p><span class="badge">BR ${esc(p.br_rank)}</span> <span class="badge">CS ${esc(p.cs_rank)}</span> ${esc(p.mode)} · ${esc(p.style)} ${p.mic?'🎙️':'🔇'}</p>`:''}<div class="row">${p.nick?`<a class="btn alt" href="#player/${p.id}">${L('View Profile','প্রোফাইল দেখুন')}</a>`:''}${extra}</div></div>`;
const people=async ids=>{const d=ids.length?await q(sb.from('profiles').select('*').in('id',ids)):[];return id=>d.find(p=>p.id===id)||{id}};
const myBlocks=async()=>(await q(sb.from('blocks').select('blocked').eq('blocker',user.id))).map(b=>b.blocked);
const myReqs=()=>q(sb.from('requests').select('*').or(`sender.eq.${user.id},receiver.eq.${user.id}`).order('id',{ascending:false}));
const reqBtn=(p,reqs)=>{const r=reqs.find(r=>r.sender===p.id||r.receiver===p.id);
 if(!r)return p.accepting?btn('send',p.id,L('Send Duo Request','ডুও রিকোয়েস্ট পাঠান')):'';
 return r.status==='accepted'?`<a class="btn" href="#chat/${p.id}">${L('Chat','চ্যাট')}</a>`:`<span class="badge">${r.status}</span>`};
const sel=(name,label,opts,val,any)=>`<label>${label}<select name="${name}">${any?`<option value="">${L('Any','যেকোনো')}</option>`:''}${opts.map(o=>`<option ${o===val?'selected':''}>${o}</option>`).join('')}</select></label>`;
const inp=(name,label,val='',attr='')=>`<label>${label}<input name="${name}" value="${esc(val)}" ${attr}></label>`;
const check=(name,label,on)=>`<label><input type="checkbox" name="${name}" ${on?'checked':''}>${label}</label>`;

const views={
async home(){
 const [s,ann]=await Promise.all([q(sb.rpc('stats')),q(sb.from('announcements').select('*').order('id',{ascending:false}).limit(3))]);
 let lists=empty('Log in to see players and your Duo requests.','প্লেয়ার ও ডুও রিকোয়েস্ট দেখতে লগইন করুন।');
 if(user){const [all,reqs,bl]=await Promise.all([q(sb.from('profiles').select('*').neq('id',user.id).not('last_seen','is',null).order('last_seen',{ascending:false}).limit(12)),myReqs(),myBlocks()]);
  const ps=all.filter(p=>!bl.includes(p.id)),who=await people(reqs.slice(0,3).flatMap(r=>[r.sender,r.receiver]));
  const grid=a=>a.length?`<div class="grid">${a.map(p=>card(p,reqBtn(p,reqs))).join('')}</div>`:empty('No players here yet.','এখনো কোনো প্লেয়ার নেই।');
  lists=`<h2>${L('Online players','অনলাইন প্লেয়ার')}</h2>${grid(ps.filter(online))}<h2>${L('Recently active','সম্প্রতি সক্রিয়')}</h2>${grid(ps.filter(p=>!online(p)))}
  <h2>${L('Your latest Duo requests','আপনার সাম্প্রতিক রিকোয়েস্ট')}</h2>${reqs.slice(0,3).map(r=>`<a class="card row" href="#requests">${esc(who(r.sender).nick)} ➜ ${esc(who(r.receiver).nick)} <span class="badge">${r.status}</span></a>`).join('')||empty('No requests yet.','এখনো রিকোয়েস্ট নেই।')}`}
 return `<section class="hero"><h1>NEED DUO BD</h1><p>Find Your Perfect Duo.<br><small>${L('Free Fire and Free Fire MAX players of Bangladesh','বাংলাদেশের Free Fire ও Free Fire MAX প্লেয়ার')}</small></p><div class="row"><a class="btn" href="#find">${L('Find Duo','ডুও খুঁজুন')}</a><a class="btn alt" href="#edit">${L('Create Profile','প্রোফাইল তৈরি করুন')}</a></div></section>
 ${ann.map(a=>`<div class="card">📢 ${esc(a.body)}</div>`).join('')}
 <div class="row card"><b>${s.total} ${L('players','প্লেয়ার')}</b> · <b>${s.active} ${L('active today','আজ সক্রিয়')}</b> · <b class="on">${s.online} ${L('online','অনলাইন')}</b></div>${lists}
 <h2>${L('How it works','যেভাবে কাজ করে')}</h2><ol><li>${L('Create your gaming profile.','গেমিং প্রোফাইল তৈরি করুন।')}<li>${L('Filter players and send a request.','প্লেয়ার বাছাই করে রিকোয়েস্ট পাঠান।')}<li>${L('Once accepted, chat and play.','গৃহীত হলে চ্যাট করে খেলুন।')}</ol><a href="#rules">${L('Community guidelines','কমিউনিটি নিয়ম')}</a>`},
async login(){return `<form data-f="auth" class="card"><h2>${L('Log in or sign up','লগইন বা সাইন আপ')}</h2>${inp('email','Email','','type="email" required')}${inp('password',L('Password (8+ characters)','পাসওয়ার্ড (৮+ অক্ষর)'),'','type="password" minlength="8" required')}
 ${check('agree',L('For sign up: I am 13 or older and accept the <a href="#rules">guidelines</a>','সাইন আপের জন্য: আমার বয়স ১৩+ এবং <a href="#rules">নিয়ম</a> মানি'))}
 <div class="row"><button value="in">${L('Log in','লগইন')}</button><button value="up" class="alt">${L('Sign up','সাইন আপ')}</button><button value="reset" class="alt" formnovalidate>${L('Forgot password','পাসওয়ার্ড ভুলে গেছি')}</button></div></form>`},
async edit(){const p=me||{},u=(await q(sb.from('player_uid').select('uid').eq('user_id',user.id).maybeSingle()))?.uid;
 return `<form data-f="profile" class="card"><h2>${L('Your profile','আপনার প্রোফাইল')}</h2>${inp('nick',L('Gaming nickname','গেমিং নিকনেম'),p.nick,'required minlength="2" maxlength="24"')}${inp('uid','Free Fire UID',u,'required inputmode="numeric" pattern="[0-9]{6,15}"')}
 <label>${L('Picture (optional, under 1 MB; no real photos needed)','ছবি (ঐচ্ছিক, ১ MB-র কম)')}<input type="file" name="pic" accept="image/jpeg,image/png,image/webp"></label>
 ${sel('gender',L('Gender (optional)','লিঙ্গ (ঐচ্ছিক)'),['','Male','Female','Other'],p.gender)}${sel('br_rank','BR Rank',RANKS,p.br_rank)}${sel('cs_rank','CS Rank',RANKS,p.cs_rank)}${sel('mode',L('Game mode','গেম মোড'),['BR','CS','Both'],p.mode)}${sel('style',L('Playing style','খেলার ধরন'),STYLES,p.style)}${sel('lang',L('Language','ভাষা'),LANGS,p.lang)}${sel('looking',L('Looking for','খুঁজছি'),['Duo','Squad','Both'],p.looking)}
 ${inp('availability',L('Availability (e.g. 8–11 PM)','কখন খেলেন'),p.availability,'maxlength="59"')}<label>${L('Short bio','ছোট পরিচিতি')}<textarea name="bio" maxlength="200">${esc(p.bio)}</textarea></label>${check('mic','Mic On',p.mic)}<button>${L('Save profile','প্রোফাইল সেভ করুন')}</button></form>`},
async find(){return `<h2>${L('Find Duo','ডুও খুঁজুন')}</h2><form data-f="filter" class="card">${sel('rank','Rank',RANKS,'',1)}${sel('mode',L('Game mode','গেম মোড'),['BR','CS'],'',1)}${sel('style',L('Playing style','খেলার ধরন'),STYLES,'',1)}${sel('lang',L('Language','ভাষা'),LANGS,'',1)}${sel('looking',L('Looking for','খুঁজছি'),['Duo','Squad'],'',1)}${check('mic','Mic On')}${check('online',L('Online now','এখন অনলাইন'))}<button>${L('Apply filters','ফিল্টার করুন')}</button></form><div id="results" class="grid"><div class="loader"></div></div>`},
async player(id){const p=await q(sb.from('profiles').select('*').eq('id',id).maybeSingle());if(!p)return empty('This player is unavailable.','প্লেয়ারটি পাওয়া যায়নি।');
 const [u,reqs,bl]=await Promise.all([q(sb.from('player_uid').select('uid').eq('user_id',id).maybeSingle()),myReqs(),myBlocks()]);
 return card(p,id===user.id||bl.includes(id)?'':reqBtn(p,reqs))+`<div class="card">UID: ${esc(u?.uid||L('Hidden','গোপন'))}<br>${esc(p.gender)} ${esc(p.lang)} · ${esc(p.looking)}<br>${esc(p.availability)}<p>${esc(p.bio)}</p></div>${id===user.id?'':`<div class="row">${btn('block',id,L('Block','ব্লক'),'alt')}${btn('report',id,L('Report','রিপোর্ট'),'alt')}</div>`}`},
async requests(){const reqs=await myReqs(),who=await people(reqs.map(r=>r.sender===user.id?r.receiver:r.sender));
 const part=(title,list,fn)=>`<h2>${title}</h2>${list.map(r=>card(who(r.sender===user.id?r.receiver:r.sender),fn(r))).join('')||empty('Nothing here yet.','এখনো কিছু নেই।')}`;
 const st=r=>`<span class="badge">${r.status}</span> <small>${time(r.created_at)}</small>`;
 return part(L('Incoming','আসা রিকোয়েস্ট'),reqs.filter(r=>r.receiver===user.id&&r.status==='pending'),r=>btn('accepted',r.id,L('Accept','গ্রহণ'))+btn('rejected',r.id,L('Reject','বাতিল'),'alt'))+part(L('Sent history','পাঠানো রিকোয়েস্ট'),reqs.filter(r=>r.sender===user.id),st)+part(L('Accepted partners','আমার পার্টনার'),reqs.filter(r=>r.status==='accepted'),r=>`<a class="btn" href="#chat/${r.sender===user.id?r.receiver:r.sender}">${L('Chat','চ্যাট')}</a>`)},
async messages(){const [reqs,un,bl]=await Promise.all([myReqs(),q(sb.from('messages').select('sender').eq('receiver',user.id).is('read_at',null)),myBlocks()]);
 const ids=reqs.filter(r=>r.status==='accepted').map(r=>r.sender===user.id?r.receiver:r.sender).filter(i=>!bl.includes(i)),who=await people(ids);
 return `<h2>${L('Messages','মেসেজ')}</h2>`+(ids.map(i=>card(who(i),`<a class="btn" href="#chat/${i}">${L('Chat','চ্যাট')} <i>${un.filter(m=>m.sender===i).length||''}</i></a>`)).join('')||empty('Accept a Duo request to start chatting.','চ্যাট করতে রিকোয়েস্ট গ্রহণ করুন।'))},
async chat(id){const who=await people([id]);
 const ms=await q(sb.from('messages').select('*').or(`and(sender.eq.${user.id},receiver.eq.${id}),and(sender.eq.${id},receiver.eq.${user.id})`).order('id',{ascending:false}).limit(100));
 await q(sb.from('messages').update({read_at:new Date().toISOString()}).eq('sender',id).eq('receiver',user.id).is('read_at',null));
 return card(who(id),btn('block',id,L('Block','ব্লক'),'alt')+btn('report',id,L('Report','রিপোর্ট'),'alt'))+`<div id="chat">${ms.reverse().map(bubble).join('')||empty('Say hello!','হ্যালো বলুন!')}</div><form data-f="msg" data-id="${id}" class="row"><input name="body" maxlength="500" required autocomplete="off" aria-label="Message"><button>${L('Send','পাঠান')}</button></form>`},
async notifications(){const n=await q(sb.from('notifications').select('*').order('id',{ascending:false}).limit(30)),who=await people(n.map(x=>x.actor));
 await q(sb.from('notifications').update({is_read:true}).eq('user_id',user.id).eq('is_read',false));
 const text={request:L('sent you a Duo request','আপনাকে রিকোয়েস্ট পাঠিয়েছে'),accepted:L('accepted your request','রিকোয়েস্ট গ্রহণ করেছে'),rejected:L('rejected your request','রিকোয়েস্ট বাতিল করেছে')};
 return `<h2>${L('Notifications','নোটিফিকেশন')}</h2>`+(n.map(x=>`<a class="card row" href="#requests">${esc(who(x.actor).nick||'Player')} ${text[x.kind]} <small>${time(x.created_at)}</small></a>`).join('')||empty('No notifications.','কোনো নোটিফিকেশন নেই।'))},
async profile(){return (me?card(me):empty('You have no profile yet.','আপনার প্রোফাইল নেই।'))+[['edit',L('Edit profile','প্রোফাইল এডিট')],['requests',L('My requests and partners','রিকোয়েস্ট ও পার্টনার')],['messages',L('Messages','মেসেজ')],['notifications',L('Notifications','নোটিফিকেশন')],['privacy',L('Privacy settings','প্রাইভেসি')],['blocked',L('Blocked users','ব্লক লিস্ট')],['rules',L('Community guidelines','কমিউনিটি নিয়ম')],...(acct.role==='admin'?[['admin','Admin panel']]:[])].map(([h,t])=>`<a class="card row" href="#${h}">${t}</a>`).join('')+btn('logout','',L('Logout','লগআউট'))},
async privacy(){return `<form data-f="privacy" class="card"><h2>${L('Privacy settings','প্রাইভেসি')}</h2>${check('accepting',L('Accept new Duo requests','নতুন রিকোয়েস্ট নেব'),me.accepting)}${check('show_online',L('Show my online status','অনলাইন স্ট্যাটাস দেখান'),me.show_online)}${check('show_uid',L('Show UID to all members (partners always see it)','সবাইকে UID দেখান (পার্টনার সবসময় দেখবে)'),me.show_uid)}<button>${L('Save','সেভ')}</button></form>`},
async blocked(){const ids=await myBlocks(),who=await people(ids);return `<h2>${L('Blocked users','ব্লক লিস্ট')}</h2>`+(ids.map(i=>`<div class="card row">${esc(who(i).nick||'Player')}${btn('unblock',i,L('Unblock','আনব্লক'))}</div>`).join('')||empty('You have not blocked anyone.','কাউকে ব্লক করেননি।'))},
async rules(){return `<h2>${L('Community guidelines','কমিউনিটি নিয়ম')}</h2><ul class="card">${[L('Members must be 13 or older.','সদস্যের বয়স কমপক্ষে ১৩।'),L('No harassment, hate, sexual content or dating requests.','হয়রানি, ঘৃণা, যৌন বিষয় বা ডেটিং নিষেধ।'),L('Never share phone numbers, addresses, passwords or OTPs.','ফোন নম্বর, ঠিকানা, পাসওয়ার্ড বা OTP দেবেন না।'),L('No account selling, diamond scams or hacks.','আইডি বিক্রি, ডায়মন্ড স্ক্যাম বা হ্যাক নিষেধ।'),L('Block and report anyone who makes you uncomfortable. Tell a trusted adult.','অস্বস্তি হলে ব্লক ও রিপোর্ট করুন, বিশ্বস্ত বড়কে জানান।')].map(x=>`<li>${x}`).join('')}</ul><small>Not affiliated with Garena.</small>`},
async admin(term){if(acct.role!=='admin')return empty('Admins only.','শুধু অ্যাডমিন।');term=decodeURIComponent(term||'');
 let query=sb.from('profiles').select('*').order('created_at',{ascending:false}).limit(50);if(term)query=query.ilike('nick',`%${term}%`);
 const [s,reps,users,accs,ann]=await Promise.all([q(sb.rpc('stats')),q(sb.from('reports').select('*').eq('status','open').order('id').limit(50)),q(query),q(sb.from('accounts').select('*').neq('status','active')),q(sb.from('announcements').select('*').order('id',{ascending:false}))]);
 const who=await people(reps.flatMap(r=>[r.target,r.reporter])),bad=accs.filter(a=>!users.some(u=>u.id===a.id)),badWho=await people(bad.map(a=>a.id));
 const tools=id=>`<div class="row">${btn('active',id,'Restore','alt')}${btn('suspended',id,'Suspend','alt')}${btn('banned',id,'Ban')}${btn('clean',id,'Remove content','alt')}<a href="#player/${id}">Review profile</a></div>`;
 const row=(p,id)=>`<div class="card"><b>${esc(p.nick||id)}</b> <span class="badge">${accs.find(a=>a.id===id)?.status||'active'}</span>${tools(id)}</div>`;
 return `<h2>Admin</h2><div class="card">Registered profiles: ${s.total} · Active 24h: ${s.active} · Online: ${s.online}</div><form data-f="announce" class="card">${inp('body','New announcement','','required maxlength="500"')}<button>Publish</button></form>${ann.map(a=>`<div class="card">${esc(a.body)} ${btn('unannounce',a.id,'Delete','alt')}</div>`).join('')}
 <h3>Open reports</h3>${reps.map(r=>`<div class="card"><b>${esc(who(r.target).nick)}</b>, reported by ${esc(who(r.reporter).nick)}<p>${esc(r.reason)}</p><small>${esc(r.evidence)}</small>${tools(r.target)}${btn('close',r.id,'Close report')}</div>`).join('')||empty('No open reports.','রিপোর্ট নেই।')}
 ${bad.length?`<h3>Restricted accounts</h3>${bad.map(a=>row(badWho(a.id),a.id)).join('')}`:''}<h3>Users</h3><form data-f="search">${inp('term','Search nickname',term)}<button>Search</button></form>${users.map(p=>row(p,p.id)).join('')||empty('No users found.','কেউ নেই।')}`}
};
const bubble=m=>`<div class="card bubble ${m.sender===user.id?'me':''}">${esc(m.body)}<br><small>${time(m.created_at)}</small></div>`;

async function badges(){if(!user)return;const c=(t,f,v)=>sb.from(t).select('id',{count:'exact',head:true}).eq(f,user.id).is(v[0],v[1]);
 const [m,n]=await Promise.all([c('messages','receiver',['read_at',null]),c('notifications','user_id',['is_read',false])]);
 $('#nb').textContent=n.count||'';const mb=$('#mb');if(mb)mb.textContent=m.count||''}
async function render(){const id=++run;let [page,arg]=location.hash.slice(1).split('/');page=views[page]?page:'home';
 if(!user&&!['home','rules','login'].includes(page))page='login';
 if(user&&page==='login')page='home';
 if(user&&!me&&['find','requests','messages','chat','player','privacy'].includes(page))page='edit';
 if((page==='chat'||page==='player')&&!/^[0-9a-f-]{36}$/.test(arg))page='home';
 $('#nav').innerHTML=[['home','🏠',L('Home','হোম')],['find','🎯',L('Find Duo','ডুও')],['requests','🤝',L('Requests','রিকোয়েস্ট')],['messages','💬',L('Messages','মেসেজ')],['profile','👤',L('Profile','প্রোফাইল')]].map(([h,i,t])=>`<a href="#${h}" class="${h===page?'sel':''}">${i}${h==='messages'?'<i id="mb"></i>':''}<br>${t}</a>`).join('');
 $('#lang').textContent=lang==='en'?'বাংলা':'English';document.documentElement.lang=lang;app.innerHTML='<div class="loader"></div>';
 try{if(user&&acct.status!=='active'){app.innerHTML=empty('Your account is restricted.','আপনার অ্যাকাউন্ট সীমিত।')+btn('logout','','Logout');return}
  const html=await views[page](arg);if(id!==run)return;app.innerHTML=html;
  if(page==='find')await search({});if(page==='chat')scrollTo(0,document.body.scrollHeight);await badges();
 }catch(e){if(id===run)app.innerHTML=`<div class="card">${esc(e.message)}<br><button data-a="retry">${L('Try again','আবার চেষ্টা')}</button></div>`}}
async function search(f){let x=sb.from('profiles').select('*').neq('id',user.id).eq('accepting',true);
 if(f.rank)x=x.or(`br_rank.eq.${f.rank},cs_rank.eq.${f.rank}`);
 if(f.mode)x=x.in('mode',[f.mode,'Both']);if(f.looking)x=x.in('looking',[f.looking,'Both']);
 for(const k of ['style','lang'])if(f[k])x=x.eq(k,f[k]);if(f.mic)x=x.eq('mic',true);
 if(f.online)x=x.gte('last_seen',new Date(Date.now()-12e4).toISOString());
 const [ps,reqs,bl]=await Promise.all([q(x.order('last_seen',{ascending:false,nullsFirst:false}).limit(60)),myReqs(),myBlocks()]);
 const box=$('#results');if(box)box.innerHTML=ps.filter(p=>!bl.includes(p.id)).map(p=>card(p,reqBtn(p,reqs))).join('')||empty('No matching players. Try fewer filters.','কাউকে পাওয়া যায়নি। ফিল্টার কমান।')}

const forms={
async auth(f,d,mode){const creds={email:d.email,password:d.password},back=location.origin+location.pathname;
 if(mode==='reset'){if(!d.email)throw Error(L('Enter your email first','আগে ইমেইল দিন'));await q(sb.auth.resetPasswordForEmail(d.email,{redirectTo:back}));return toast(L('Check your email','ইমেইল দেখুন'))}
 if(mode==='up'){if(!d.agree)throw Error(L('Please confirm your age and the guidelines','বয়স ও নিয়ম নিশ্চিত করুন'));const r=await q(sb.auth.signUp({...creds,options:{emailRedirectTo:back}}));if(!r.session)toast(L('Check your email to confirm','নিশ্চিত করতে ইমেইল দেখুন'))}
 else await q(sb.auth.signInWithPassword(creds))},
async profile(f,d){const {uid,pic,...p}=d;p.mic=!!p.mic;p.gender=p.gender||null;
 if(pic.size){if(pic.size>1048576)throw Error('Image must be under 1 MB');await q(sb.storage.from('avatars').upload(user.id,pic,{upsert:true,contentType:pic.type}));p.avatar=sb.storage.from('avatars').getPublicUrl(user.id).data.publicUrl+'?v='+Date.now()}
 await q(me?sb.from('profiles').update(p).eq('id',user.id):sb.from('profiles').insert({...p,id:user.id}));
 me=await q(sb.from('profiles').select('*').eq('id',user.id).single());
 await q(sb.from('player_uid').upsert({user_id:user.id,uid}));await q(sb.rpc('ping'));toast(L('Profile saved','সেভ হয়েছে'));location.hash='profile'},
async privacy(f,d){const p={accepting:!!d.accepting,show_online:!!d.show_online,show_uid:!!d.show_uid};await q(sb.from('profiles').update(p).eq('id',user.id));Object.assign(me,p);await q(sb.rpc('ping'));toast(L('Saved','সেভ হয়েছে'))},
filter:(f,d)=>search(d),
async msg(f,d){const id=f.dataset.id;await q(sb.from('messages').insert({sender:user.id,receiver:id,body:d.body.trim()}));f.reset();await render()},
async announce(f,d){await q(sb.from('announcements').insert({body:d.body}));await render()},
search(f,d){location.hash='admin/'+encodeURIComponent(d.term)}
};
const actions={
  async send(id){if(!me){toast(L('Create your profile first','আগে প্রোফাইল তৈরি করুন'));location.hash='edit';return}await q(sb.from('requests').insert({sender:user.id,receiver:id}))},
 accepted:id=>q(sb.from('requests').update({status:'accepted'}).eq('id',id)),
 rejected:id=>q(sb.from('requests').update({status:'rejected'}).eq('id',id)),
 async block(id){if(!confirm(L('Block this player?','ব্লক করবেন?')))return;await q(sb.from('blocks').insert({blocker:user.id,blocked:id}));location.hash='blocked'},
 unblock:id=>q(sb.from('blocks').delete().eq('blocker',user.id).eq('blocked',id)),
 async report(id){const reason=prompt(L('What happened? (5–300 characters)','কী হয়েছে? (৫–৩০০ অক্ষর)'));if(!reason)return;await q(sb.from('reports').insert({reporter:user.id,target:id,reason}));toast(L('Report sent','রিপোর্ট পাঠানো হয়েছে'))},
 async logout(){await q(sb.auth.signOut())},
 retry(){},
 close:id=>q(sb.from('reports').update({status:'closed'}).eq('id',id)),
 unannounce:id=>q(sb.from('announcements').delete().eq('id',id)),
 async clean(id){if(!confirm('Remove nickname, bio and picture?'))return;await q(sb.storage.from('avatars').remove([id]));await q(sb.rpc('admin_clean',{target:id}))}
};
for(const s of ['active','suspended','banned'])actions[s]=async id=>{if(confirm(`Set account to ${s}?`))await q(sb.rpc('admin_set_status',{target:id,new_status:s}))};

document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,b=e.submitter||f.querySelector('button'),d=Object.fromEntries(new FormData(f));b.disabled=true;
 try{await forms[f.dataset.f](f,d,b.value)}catch(x){toast(x.message)}b.disabled=false});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b)return;b.disabled=true;
 try{await actions[b.dataset.a](b.dataset.id);if(b.dataset.a!=='logout')await render()}catch(x){toast(x.code==='23505'?L('Already exists','আগেই আছে'):x.message);b.disabled=false}});
$('#lang').onclick=()=>{lang=lang==='en'?'bn':'en';try{localStorage.lang=lang}catch{}render()};

let channel;
async function session(s){user=s?.user||null;me=acct=null;if(channel){sb.removeChannel(channel);channel=null}$('#nb').textContent='';
 try{if(user){[acct,me]=await Promise.all([q(sb.from('accounts').select('*').eq('id',user.id).single()),q(sb.from('profiles').select('*').eq('id',user.id).maybeSingle())]);await sb.rpc('ping');
  channel=sb.channel('live').on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:`receiver=eq.${user.id}`},({new:m})=>{const c=$('#chat');if(c&&location.hash==='#chat/'+m.sender){c.insertAdjacentHTML('beforeend',bubble(m));scrollTo(0,document.body.scrollHeight);sb.from('messages').update({read_at:new Date().toISOString()}).eq('id',m.id).then()}else{toast(L('New message','নতুন মেসেজ'));badges()}})
  .on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:`user_id=eq.${user.id}`},()=>{toast(L('New notification','নতুন নোটিফিকেশন'));badges()}).subscribe()}
 }catch(e){toast(e.message);user=null}
 await render();
 if(recovering){recovering=false;const p=prompt('New password (8+ characters)');if(p){const {error}=await sb.auth.updateUser({password:p});toast(error?error.message:'Password updated')}}}
if(SUPABASE_URL.includes('YOUR-PROJECT'))app.innerHTML='<div class="card">Setup needed: add your Supabase URL and anon key to config.js (see README).</div>';
else if(!window.supabase)app.innerHTML='<div class="card">Could not load. Check your internet and reload.</div>';
else{sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);let current;
 sb.auth.onAuthStateChange((ev,s)=>{if(ev==='PASSWORD_RECOVERY')recovering=true;const id=s?.user.id||null;if(id!==current||ev==='PASSWORD_RECOVERY'){current=id;setTimeout(session,0,s)}});
 addEventListener('hashchange',render);setInterval(()=>user&&!document.hidden&&sb.rpc('ping').then(),60000)}
