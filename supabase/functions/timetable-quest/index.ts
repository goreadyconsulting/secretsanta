// Fictional puzzles, shared by the browser and server.
const puzzles=[
 {title:'The First Clash',instruction:'Tap the two sessions that share a tutor at the same time.',kind:'clash',cards:[{id:'A',time:'09:00',tutor:'1',room:'A'},{id:'B',time:'09:00',tutor:'2',room:'B'},{id:'C',time:'09:00',tutor:'1',room:'C'},{id:'D',time:'10:00',tutor:'1',room:'A'}],hint:'Check the tutor numbers at 09:00.'},
 {title:'Musical Rooms',instruction:'Place each session in a room with enough seats.',kind:'grid',cols:['Room A · 20','Room B · 40','Room C · 80'],rows:['09:00'],cards:[{id:'A',size:34},{id:'B',size:72},{id:'C',size:18}],initial:[-1,-1,-1],capacities:[20,40,80],hint:'Start with the largest class.'},
 {title:'Mind the Gap',instruction:'Keep two sessions per day, with no gaps. A and D are fixed.',kind:'grid',cols:['Mon','Tue'],rows:['09:00','10:00','11:00'],cards:[{id:'A'},{id:'B'},{id:'C'},{id:'D'}],initial:[0,4,3,5],fixed:{A:0,D:5},hint:'Monday must use 09:00 and 10:00.'},
 {title:'Last-Minute Chaos',instruction:'Room B closes at 10:00. Move B and C. Avoid tutor and group clashes.',kind:'grid',cols:['Room A · 30','Room B · 60'],rows:['09:00','10:00','11:00'],cards:[{id:'A',size:25,tutor:'1',group:'1'},{id:'B',size:25,tutor:'1',group:'2'},{id:'C',size:20,tutor:'3',group:'3',room:0},{id:'D',size:45,tutor:'2',group:'2'}],initial:[0,3,2,5],fixed:{A:0,D:5},blocked:[3],capacities:[30,60],hint:'B shares a tutor with A and a group with D. C needs Room A.'},
 {title:'The Final Timetable',instruction:'Fit all six sessions. No room, tutor or group clashes. A is fixed; E must precede F.',kind:'grid',cols:['Room A · 30','Room B · 60'],rows:['09:00','10:00','11:00'],cards:[{id:'A',size:55,tutor:'1',group:'1'},{id:'B',size:25,tutor:'2',group:'2'},{id:'C',size:45,tutor:'2',group:'3'},{id:'D',size:20,tutor:'1',group:'1'},{id:'E',size:50,tutor:'3',group:'2'},{id:'F',size:25,tutor:'3',group:'4'}],initial:[1,-1,-1,-1,-1,-1],fixed:{A:1},capacities:[30,60],before:[['E','F']],hint:'Put the big classes in Room B first. E goes before F.'}
];
function validate(level,answer){
 const p=puzzles[level-1];if(!p||!Array.isArray(answer))return 'Invalid puzzle.';
 if(p.kind==='clash')return answer.length===2&&new Set(answer).size===2&&answer.includes('A')&&answer.includes('C')?'':'Look again at the tutors.';
 const n=p.cols.length;if(answer.length!==p.cards.length||answer.some(x=>!Number.isInteger(x)||x<0||x>=n*p.rows.length))return 'Place every session.';
 if(new Set(answer).size!==answer.length)return 'Two sessions share a slot.';
 for(let i=0;i<p.cards.length;i++){const c=p.cards[i],slot=answer[i],room=slot%n;if(p.fixed&&c.id in p.fixed&&slot!==p.fixed[c.id])return 'Keep fixed sessions in place.';if(p.blocked?.includes(slot))return 'That room is closed.';if(p.capacities&&c.size>p.capacities[room])return 'A room is too small.';if(c.room!==undefined&&room!==c.room)return 'Check room requirements.';
 for(let j=0;j<i;j++){const other=p.cards[j];if(Math.floor(slot/n)===Math.floor(answer[j]/n)&&((c.tutor&&c.tutor===other.tutor)||(c.group&&c.group===other.group)))return 'Tutor or group clash.'}}
 if(level===3){for(let day=0;day<2;day++){const slots=answer.filter(x=>x%2===day).map(x=>Math.floor(x/2)).sort((a,b)=>a-b);if(slots.length!==2||slots[1]-slots[0]!==1)return 'Two consecutive sessions per day.'}}
 for(const [a,b] of p.before||[]){const x=answer[p.cards.findIndex(c=>c.id===a)],y=answer[p.cards.findIndex(c=>c.id===b)];if(Math.floor(x/n)>=Math.floor(y/n))return a+' must precede '+b+'.'}
 return '';
}

const ORIGIN='https://goreadyconsulting.github.io';
const headers={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type','Cache-Control':'no-store','Content-Type':'application/json','Vary':'Origin'};
function reply(body,status=200){return new Response(JSON.stringify(body),{status,headers})}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'Method not allowed.'},405);
 if(req.headers.get('origin')&&req.headers.get('origin')!==ORIGIN)return reply({error:'Not allowed.'},403);
 try{
  const raw=await req.text();if(raw.length>2048)return reply({error:'Invalid request.'},400);
  const body=JSON.parse(raw),token=body.token;
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return reply({error:'Open your gift link.'},401);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('');
  const base=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(!base||!key)throw Error('config');
  const auth={'apikey':key,'Authorization':'Bearer '+key,'Content-Type':'application/json'};
  const url=base+'/rest/v1/timetable_quest_progress?access_hash=eq.'+hash;
  const read=async()=>{const r=await fetch(url+'&select=completed',{headers:auth});if(!r.ok)throw Error('read');const rows=await r.json();return rows[0]};
  const row=await read();if(!row)return reply({error:'Invalid gift link.'},401);
  if(body.action==='state')return reply({completed:row.completed});
  if(body.action!=='solve'||!Number.isInteger(body.level)||body.level<1||body.level>5)return reply({error:'Invalid request.'},400);
  if(body.level<=row.completed)return reply({completed:row.completed});
  if(body.level!==row.completed+1)return reply({error:'Finish the previous level first.'},409);
  const problem=validate(body.level,body.answer);if(problem)return reply({completed:row.completed,error:problem},422);
  const r=await fetch(url+'&completed=eq.'+row.completed+'&select=completed',{method:'PATCH',headers:{...auth,'Prefer':'return=representation'},body:JSON.stringify({completed:body.level,updated_at:new Date().toISOString()})});
  if(!r.ok)throw Error('save');const updated=await r.json();const next=updated[0]||await read();return reply({completed:next.completed});
 }catch(e){return reply({error:'Could not save progress. Try again.'},500)}
});
