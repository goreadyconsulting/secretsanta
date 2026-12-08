/** Secret Santa — bind this script to the private database spreadsheet. */
const SCHEMA = {Settings:['Key','Value','Instructions'],Participants:['Participant ID','Display name','Credential status','Profile JSON','Profile saved at','Gift status','Gift choice JSON','Revealed at','PIN verifier','Participation'],Assignments:['Santa ID','Recipient ID','Assigned at'],PINs:['Login ID','Private PIN'],Messages:['Santa ID','Recipient ID','Sender role','Message JSON','Sent at']};
const DEFAULT_SETTINGS = [['Event name','Secret Santa','Change to your preferred name'],['Gift budget (INR)','500','Maximum per gift'],['Exchange date','','Enter YYYY-MM-DD as text'],['Phase','OPEN','Managed by the script; do not change manually']];
function onOpen(){SpreadsheetApp.getUi().createMenu('🎄 Secret Santa').addItem('1. Initialise database / activate PINs','initialise_').addItem('2. Event progress','progress_').addItem('3. Run final draw','draw_').addToUi();}
function fail_(message){throw new Error(message);}
function lock_(fn){const l=LockService.getScriptLock();if(!l.tryLock(15000))fail_('Busy. Please try again.');try{return fn();}finally{try{SpreadsheetApp.flush();}finally{l.releaseLock();}}}
function db_(){const id=PropertiesService.getScriptProperties().getProperty('DB_ID');if(!id)fail_('The organiser has not initialised the database.');return SpreadsheetApp.openById(id);}
function sheet_(n){const s=db_().getSheetByName(n);if(!s)fail_('Database is incomplete.');return s;}
function rows_(n){const s=sheet_(n);return s.getLastRow()>1?s.getRange(2,1,s.getLastRow()-1,SCHEMA[n].length).getDisplayValues():[];}
function initialise_(){const ss=SpreadsheetApp.getActiveSpreadsheet();if(!ss)fail_('Open the database spreadsheet.');lock_(()=>{for(const n in SCHEMA){let s=ss.getSheetByName(n)||ss.insertSheet(n);if(s.getLastRow()===0)s.getRange(1,1,1,SCHEMA[n].length).setValues([SCHEMA[n]]);if(s.getRange(1,1,1,SCHEMA[n].length).getDisplayValues()[0].join('|')!==SCHEMA[n].join('|'))fail_('Unexpected headers in '+n);s.setFrozenRows(1);s.getRange(1,1,1,SCHEMA[n].length).setFontWeight('bold').setBackground('#e9eaeb');if(n==='Settings'&&s.getLastRow()===1)s.getRange(2,1,4,3).setValues(DEFAULT_SETTINGS);if(n==='Settings')s.getRange('B2:B5').setNumberFormat('@');if(n==='Participants'){s.getRange('A:J').setNumberFormat('@');}if(n==='Assignments')s.getRange('A:C').setNumberFormat('@');if(n==='PINs')s.getRange('A:B').setNumberFormat('@');if(n==='Messages')s.getRange('A:E').setNumberFormat('@');}PropertiesService.getScriptProperties().setProperty('DB_ID',ss.getId());activatePins_();});SpreadsheetApp.getUi().alert('Database initialised. Unique PINs are generated and active in the private PINs tab. Share each participant their own PIN privately.');}
function settings_(){const m=Object.fromEntries(rows_('Settings').map(r=>[r[0],r[1]]));const phase=m.Phase;if(!['OPEN','DRAWN'].includes(phase))fail_('Invalid event phase. Contact the organiser.');return {name:m['Event name']||'Secret Santa',budget:'500',date:m['Exchange date']||'',phase};}
function people_(){return rows_('Participants').map((r,i)=>({row:i+2,id:r[0],name:r[1],hash:r[2],profile:r[3],saved:r[4],status:r[5]||'Not started',choice:r[6],revealed:r[7],verifier:r[8],participation:r[9]})).filter(p=>p.name);}
function now_(){return new Date().toISOString();}
function hash_(s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');}
function token_(){return Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'');}
function nameOk_(s){return /^[\p{L}][\p{L}\p{M}]{1,59}$/u.test(s);}

function derange_(ids,random){if(ids.length<2)fail_('At least two participants are required.');if(new Set(ids).size!==ids.length||ids.some(x=>!x))fail_('Invalid participant IDs.');for(let k=0;k<1000;k++){const a=ids.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}if(a.every((x,i)=>x!==ids[i]))return ids.map((x,i)=>[x,a[i]]);}fail_('Could not complete a valid draw. Try again.');}
function draw_(){const ui=SpreadsheetApp.getUi();if(ui.alert('Final draw','All eligible people must respond, and everyone joining must complete their profile. Declined participants will not be drawn. The draw is permanent.',ui.ButtonSet.YES_NO)!==ui.Button.YES)return;const n=lock_(()=>{if(settings_().phase!=='OPEN'||rows_('Assignments').length)fail_('Draw already exists. No rerolls allowed.');const all=people_();if(all.some(p=>!['YES','NO'].includes(p.participation)))fail_('Awaiting responses from '+all.filter(p=>!['YES','NO'].includes(p.participation)).length+' people.');const ps=all.filter(p=>p.participation==='YES');if(ps.some(p=>!p.id||!p.verifier||!p.saved||!p.profile))fail_('Everyone joining must sign in and save their profile first.');if(new Set(ps.map(p=>p.id)).size!==ps.length)fail_('Duplicate participant IDs.');const pairs=derange_(ps.map(p=>p.id),Math.random);const at=now_();sheet_('Assignments').getRange(2,1,pairs.length,3).setValues(pairs.map(p=>[...p,at]));const row=rows_('Settings').findIndex(r=>r[0]==='Phase')+2;sheet_('Settings').getRange(row,2).setValue('DRAWN');return pairs.length;});ui.alert('Draw complete for '+n+' participants. Each can now unwrap their recipient.');}
function progress_(){const p=people_();SpreadsheetApp.getUi().alert('Participants: '+p.length+'\nResponded: '+p.filter(x=>x.participation).length+'\nJoining: '+p.filter(x=>x.participation==='YES').length+'\nDeclined: '+p.filter(x=>x.participation==='NO').length+'\nProfiles ready: '+p.filter(x=>x.participation==='YES'&&x.saved).length+'\nAssignments opened: '+p.filter(x=>x.revealed).length+'\nGifts ready: '+p.filter(x=>['Ready','Delivered'].includes(x.status)).length+'\nDelivered: '+p.filter(x=>x.status==='Delivered').length);}
function clean_(x,max){if(typeof x!=='string')return '';return x.trim().slice(0,max);}
function profile_(v){if(!v||typeof v!=='object')fail_('Enter a profile.');const avoid=clean_(v.avoid,1000);if(!avoid)fail_('Enter things you do not want, or write No restrictions.');const icons=['🎄','🎅','🦌','⛄','🎁','⭐','🧝','🍪'];const items=Array.isArray(v.wishlist)?v.wishlist.slice(0,5).map(x=>{const name=clean_(x&&x.name,160),url=clean_(x&&x.url,700);if(url&&!/^https:\/\/[^\s]+$/i.test(url))fail_('Wishlist links must start with https://.');return {name,url};}).filter(x=>x.name):[];return {avatar:icons.includes(v.avatar)?v.avatar:'🎄',about:clean_(v.about,600),interests:clean_(v.interests,500),colors:clean_(v.colors,200),snacks:clean_(v.snacks,300),style:clean_(v.style,100),wishlist:items,avoid,restrictions:clean_(v.restrictions,500),note:clean_(v.note,600)};}
function parse_(s,fallback){try{return JSON.parse(s);}catch(e){return fallback;}}
function publicProfile_(p){return {name:p.name,profile:parse_(p.profile,{})};}
function pairs_(){return rows_('Assignments').map(r=>({santa:r[0],recipient:r[1]}));}
function state_(p,ps,s){const pair=s.phase==='DRAWN'?pairs_().find(a=>a.santa===p.id):null;const recipient=pair&&p.revealed?ps.find(x=>x.id===pair.recipient):null;return {event:s,me:p.participation==='YES'?publicProfile_(p):{name:p.name,profile:{}},saved:p.participation==='YES'&&!!p.saved,participation:p.participation,canReveal:!!pair,revealed:!!recipient,recipient:recipient?publicProfile_(recipient):null,status:p.status,choice:parse_(p.choice,{})};}
function messages_(p,direction){const a=pairs_().find(x=>direction==='out'?x.santa===p.id:x.recipient===p.id);if(!a)fail_('No assignment.');return {a,role:direction==='out'?'Santa':'Recipient',messages:rows_('Messages').filter(r=>r[0]===a.santa&&r[1]===a.recipient).slice(-100).map(r=>({role:r[2],text:parse_(r[3],{}).text||'',at:r[4]}))};}
function rpcV1_(req){try{return lock_(()=>{if(!req||typeof req!=='object')fail_('Invalid request.');const {p,ps}=auth_(req.token);const s=settings_();const act=req.action;const sh=sheet_('Participants');if(act!=='state'&&p.participation!=='YES')fail_('Choose Yes to participate in the exchange first.');if(act==='state')return {ok:true,data:state_(p,ps,s)};if(act==='saveProfile'){if(s.phase!=='OPEN'||rows_('Assignments').length)fail_('Profiles are locked.');const v=profile_(req.profile);sh.getRange(p.row,4,1,2).setValues([[JSON.stringify(v),now_()]]);return {ok:true};}if(s.phase!=='DRAWN')fail_('The draw is not open yet.');const pair=pairs_().find(a=>a.santa===p.id);if(!pair)fail_('No assignment.');if(act==='reveal'){if(!p.revealed)sh.getRange(p.row,8).setValue(now_());return {ok:true};}if(act==='gift'){if(!p.revealed)fail_('Unwrap your assignment first.');if(!['Not started','Selected','Purchased','Ready','Delivered'].includes(req.status))fail_('Invalid gift status.');sh.getRange(p.row,6,1,2).setValues([[req.status,JSON.stringify({note:clean_(req.note,500)})]]);return {ok:true};}if(act==='messages'||act==='sendMessage'){if(!['out','in'].includes(req.direction))fail_('Invalid conversation.');if(req.direction==='out'&&!p.revealed)fail_('Unwrap first.');const m=messages_(p,req.direction);if(act==='messages')return {ok:true,data:m.messages};const text=clean_(req.text,500);if(!text)fail_('Enter a message.');const recent=m.messages.filter(x=>x.role===m.role&&Date.now()-Date.parse(x.at)<60000);if(recent.length>=5)fail_('Please wait a minute before sending more.');sheet_('Messages').appendRow([m.a.santa,m.a.recipient,m.role,JSON.stringify({text}),now_()]);return {ok:true};}fail_('Unknown action.');});}catch(e){return {ok:false,error:String(e.message||'Request failed').slice(0,250)};}}
function doGet(){return HtmlService.createHtmlOutputFromFile('Index').setTitle('Secret Santa');}
function doPost(e){let r;try{const raw=e.postData.contents;if(raw.length>25000)fail_('Request too large.');r=rpc(JSON.parse(raw));}catch(err){r={ok:false,error:'Invalid request.'};}return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);}
/** V3: organiser-assigned unique PINs, no account creation.
 * The private PINs tab is for individual distribution. Do not publish or share it.
 * Initialise activates PINs using a secret server-side pepper, not a plain digest.
 */
function canonicalName_(name){return typeof name==='string'?name.trim().toLowerCase():'';}
function pepper_(){const p=PropertiesService.getScriptProperties();let k=p.getProperty('PIN_PEPPER_V3');if(!k){k=token_();p.setProperty('PIN_PEPPER_V3',k);}return k;}
function verifier_(p,pin){return Utilities.computeHmacSha256Signature(p.id+'|'+pin,pepper_(),Utilities.Charset.UTF_8).map(x=>('0'+((x+256)%256).toString(16)).slice(-2)).join('');}
function equal_(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let v=0;for(let i=0;i<a.length;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0;}
function activatePins_(){
 const people=people_();if(!people.length)fail_('No participants.');
 if(settings_().phase!=='OPEN'||rows_('Assignments').length){if(people.every(p=>p.id&&p.verifier&&p.hash==='PIN_V3'))return;fail_('Cannot activate PINs after draw.');}
 if(people.every(p=>p.id&&p.verifier&&p.hash==='PIN_V3'))return;
 if(people.some(p=>p.id||p.hash||p.verifier||p.participation||p.saved))fail_('Existing or partially activated credentials found. Review before activating.');
 const names=new Set(people.map(p=>canonicalName_(p.name)));if(names.size!==people.length||people.some(p=>!nameOk_(p.name)))fail_('Participant login IDs must be valid and unique.');
 let pins=rows_('PINs').filter(r=>r[0]||r[1]);
 if(!pins.length){const used=new Set();pins=people.map(p=>{let pin;do{pin=String(1000+(parseInt(Utilities.getUuid().replace(/-/g,'').slice(0,8),16)%9000));}while(used.has(pin));used.add(pin);return [p.name,pin];});const tab=sheet_('PINs');tab.getRange(2,1,pins.length,2).setNumberFormat('@').setValues(pins);}
 const byName=new Map(pins.map(r=>[canonicalName_(r[0]),r[1]]));
 if(pins.length!==people.length||byName.size!==people.length||new Set(pins.map(r=>r[1])).size!==people.length||pins.some(r=>!/^\d{4}$/.test(r[1])))fail_('PINs must contain one unique four-digit PIN per participant.');
 if(people.some(p=>!byName.has(canonicalName_(p.name))))fail_('PINs and participant names do not match.');
 // All roster rows are validated before any write. Read the entire table to keep other columns unchanged.
 const table=rows_('Participants');for(const p of people){const id=Utilities.getUuid(),pin=byName.get(canonicalName_(p.name));const r=table[p.row-2];r[0]=id;r[2]='PIN_V3';r[8]=verifier_({id},pin);}
 sheet_('Participants').getRange(2,1,table.length,SCHEMA.Participants.length).setValues(table);
}
function cache_(){return CacheService.getScriptCache();}
function sessionKey_(t){return 'ss3:'+hash_(t);}
function auth_(t){if(typeof t!=='string'||!/^[a-f0-9]{64}$/i.test(t))fail_('Session expired. Sign in again.');const id=cache_().get(sessionKey_(t));if(!id)fail_('Session expired. Sign in again.');const ps=people_(),p=ps.find(x=>x.id===id&&x.hash==='PIN_V3'&&x.verifier);if(!p)fail_('Session expired. Sign in again.');return {p,ps};}
const RATE_WINDOW=15*60*1000;
function rateRead_(props,key,now){const value=parse_(props.getProperty(key),null);return value&&Number.isFinite(value.until)&&value.until>now?value:{count:0,until:now+RATE_WINDOW};}
function login_(req){return lock_(()=>{
 const name=canonicalName_(req.name),pin=typeof req.pin==='string'?req.pin:'';
 const ps=people_();if(ps.some(p=>!p.id||!p.verifier||p.hash!=='PIN_V3'))fail_('The organiser has not activated the PINs yet.');
 const p=ps.find(x=>canonicalName_(x.name)===name);const props=PropertiesService.getScriptProperties(),now=Date.now(),gkey='PIN_RATE_GLOBAL',ukey=p?'PIN_RATE_'+p.id:null;
 const global=rateRead_(props,gkey,now),user=ukey?rateRead_(props,ukey,now):null;
 if(global.count>=100||(user&&user.count>=5))fail_('Too many failed attempts. Please try again in 15 minutes.');
 const correct=p&&/^\d{4}$/.test(pin)&&equal_(p.verifier,verifier_(p,pin));
 if(!correct){global.count++;props.setProperty(gkey,JSON.stringify(global));if(user){user.count++;props.setProperty(ukey,JSON.stringify(user));}fail_('Incorrect login ID or PIN.');}
 if(ukey)props.deleteProperty(ukey);const t=token_();cache_().put(sessionKey_(t),p.id,7200);return {ok:true,data:{token:t}};
 });}
function rpc(req){try{
 if(!req||typeof req!=='object')fail_('Invalid request.');
 if(req.action==='version')return {ok:true,data:{version:3}};
 if(req.action==='login')return login_(req);
 if(req.action==='logout')return lock_(()=>{if(typeof req.token==='string'&&/^[a-f0-9]{64}$/i.test(req.token))cache_().remove(sessionKey_(req.token));return {ok:true};});
 if(req.action==='participation')return lock_(()=>{const {p}=auth_(req.token);if(settings_().phase!=='OPEN'||rows_('Assignments').length)fail_('Participation is locked after the draw.');if(!['YES','NO'].includes(req.participation))fail_('Choose Yes or No.');const sh=sheet_('Participants');sh.getRange(p.row,10).setValue(req.participation);if(req.participation==='NO')sh.getRange(p.row,4,1,2).clearContent();return {ok:true};});
 return rpcV1_(req);
 }catch(e){return {ok:false,error:String(e.message||'Request failed').slice(0,250)};}}
