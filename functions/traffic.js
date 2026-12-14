import {sources,tools} from '../lib/traffic.js';

const issuer='https://curly-limit-f78a.cloudflareaccess.com';
const audience='0eeed24d4f2165be62eb7a9c0901445b1862228d1265e5dc0ac37402edd51c45';
function bytes(s){
  const b64=s.replaceAll('-','+').replaceAll('_','/');
  const raw=atob(b64.padEnd(Math.ceil(b64.length/4)*4,'='));
  return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
const decode=s=>JSON.parse(new TextDecoder().decode(bytes(s)));

async function authorized(request){
  const url=new URL(request.url);
  if(url.origin!=='https://origamipenguin.com'||url.pathname!=='/traffic')return 'address';
  let phase='session';
  try{
    const assertion=request.headers.get('Cf-Access-Jwt-Assertion') ||
      request.headers.get('Cookie')?.match(/(?:^|;\s*)CF_Authorization=([^;]+)/)?.[1];
    const parts=assertion?.split('.');
    if(parts?.length!==3)return phase;
    phase='format';
    const [head,payload,signature]=parts, header=decode(head), claims=decode(payload);
    const now=Date.now()/1000;
    phase='identity';
    if(header.alg!=='RS256'||!header.kid||claims.iss!==issuer||
       !Array.isArray(claims.aud)||!claims.aud.includes(audience)||
       !Number.isFinite(claims.exp)||claims.exp<=now||claims.nbf>now||
       !claims.email||claims.type!=='app')return phase;
    phase='key service';
    const res=await fetch(issuer+'/cdn-cgi/access/certs',{redirect:'manual',headers:{Accept:'application/json'}});
    if(!res.ok)return phase+' '+res.status;
    phase='public keys';
    const key=(await res.json()).keys.find(k=>k.kid===header.kid);
    if(!key)return 'key rotation';
    phase='key format';
    const alg={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
    const pub=await crypto.subtle.importKey('jwk',{kty:'RSA',e:key.e,n:key.n,alg:'RS256',ext:true},alg,false,['verify']);
    phase='signature';
    return await crypto.subtle.verify(alg,pub,bytes(signature),new TextEncoder().encode(head+'.'+payload)) ? null : phase;
  }catch{return phase}
}

const headers={'Cache-Control':'private, no-store','Content-Type':'text/html; charset=utf-8',
  'X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const reply=(body,status=200)=>new Response(body,{headers,status});
const date=n=>new Date(Date.now()-86400000*n).toISOString().slice(0,10);
const fmt=n=>Number(n).toLocaleString('en-US');
const escape=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const label=s=>escape(s==='/'?'Home':s.split('/').pop().replace(/\.pdf$/,'').replaceAll('-',' '));

export async function onRequest({request,env}){
  const issue=await authorized(request);
  if(issue)return reply('Access required. Please sign in again ('+issue+').',403);
  if(request.method!=='GET')return reply('GET only',405);
  const n=Number(new URL(request.url).searchParams.get('days'));
  const days=[7,30,90].includes(n)?n:30;
  try{
    const {results}=await env.USAGE_DB.prepare(
      'SELECT day,event,target,total FROM daily_counts WHERE day BETWEEN ? AND ? ORDER BY day'
    ).bind(date(2*days-1),date(0)).all();
    return reply(render(results,days));
  }catch{return reply('Traffic data is temporarily unavailable.',503)}
}

export function render(rows,days){
  const start=date(days-1);
  const current=rows.filter(r=>r.day>=start), previous=rows.filter(r=>r.day<start);
  const total=(event,set=current,target)=>set.reduce((n,r)=>n+(r.event===event&&(!target||r.target===target)?Number(r.total):0),0);
  const rank=event=>{
    const map=new Map();
    for(const r of current)if(r.event===event)map.set(r.target,(map.get(r.target)||0)+Number(r.total));
    return [...map].sort((a,b)=>b[1]-a[1]);
  };
  const card=(name,event)=>{
    const a=total(event),b=total(event,previous);
    return `<article>${name}<strong>${fmt(a)}</strong><small>Previous ${days} days · ${fmt(b)}</small></article>`;
  };
  const table=(title,columns,lines)=>`<section><h2>${title}</h2><table><thead><tr>${columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${lines.map(row=>'<tr>'+row.map(c=>`<td>${c}</td>`).join('')+'</tr>').join('')||`<tr><td colspan="${columns.length}">No events recorded</td></tr>`}</tbody></table></section>`;
  const trend=Array.from({length:days},(_,i)=>{const d=date(days-i-1);return [d,total('page_view',current.filter(r=>r.day===d))]});
  const max=Math.max(1,...trend.map(x=>x[1]));
  const byTool=tools.map(t=>[label(t),...['page_view','tool_action','tool_print'].map(k=>total(k,current,t))]).sort((a,b)=>b[1]-a[1]);
  const bySource=sources.map(s=>[s,total('source:'+s),label(rank('source:'+s)[0]?.[0]||'—')]).sort((a,b)=>b[1]-a[1]);
  const pdfs=new Set([...rank('resource_download'),...rank('resource_preview')].map(([p])=>p));
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Traffic · Origami Penguin Press</title>
<style>
*{box-sizing:border-box}body{background:#f6f5f1;color:#162c3b;font:16px/1.5 system-ui;margin:0}main{margin:auto;max-width:1180px;padding:4vw 3vw}header,nav,.dates{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}nav a{padding:8px 15px;background:#fff;color:#253d50;text-decoration:none;border-radius:30px;font-weight:600}nav a[aria-current=true]{background:#193948;color:white}h1{font-size:clamp(32px,5vw,54px);margin:0;letter-spacing:-.05em}b{color:#981449;font-size:13px;letter-spacing:.12em}small,p,.dates{color:#526171}section,article{background:white;border:1px solid #e3e1db;border-radius:16px;padding:clamp(14px,2vw,24px);min-width:0}strong{display:block;font-size:32px;color:#981449}h2{margin:0 0 16px;font-size:20px}.cards,.grid{display:grid;gap:14px;margin:16px 0}.cards{grid-template-columns:repeat(4,1fr)}.grid{grid-template-columns:1fr 1fr}.chart{display:flex;gap:3px;height:150px;align-items:end}.chart i{flex:1;background:#19756e;border-radius:4px 4px 0 0}.chart i:last-child{background:#ae2058}.dates{font-size:13px;margin-top:8px}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:8px 3px;text-align:right;border-top:1px solid #eee;overflow-wrap:anywhere}th:first-child,td:first-child{text-align:left;text-transform:capitalize}th{font-size:12px;color:#536674}summary{cursor:pointer;margin-top:12px}details section{border:none;padding:0}details h2{margin-top:12px}
@media(max-width:800px){.cards{grid-template-columns:1fr 1fr}.grid{grid-template-columns:1fr}.cards,.grid{gap:8px}article{font-size:14px}}
</style><main><header><div><b>ORIGAMI PENGUIN PRESS / PRIVATE</b><h1>Site traffic</h1></div><nav>${[7,30,90].map(n=>`<a href="?days=${n}" aria-current="${n===days}">${n} days</a>`).join('')}</nav></header>
<p>${start} through ${date(0)} · UTC · Today is still in progress</p>
<div class="cards">${card('Page views','page_view')}${card('Tool actions','tool_action')}${card('PDF download clicks','resource_download')}${card('Amazon book clicks','book_click')}</div>
<section><h2>Daily page views</h2><div class="chart" aria-hidden="true">${trend.map(([d,v])=>`<i title="${d} · ${v}" style="height:${v/max*100}%"></i>`).join('')}</div><div class="dates"><span>${start}</span><span>Peak ${max===1&&!total('page_view')?0:fmt(max)}</span><span>${date(0)}</span></div><details><summary>Daily totals</summary>${table('Page views by day',['Day','Views'],trend)}</details></section>
<div class="grid">${table('Arrival sources',['Source','Views','Top landing page'],bySource)}
${table('Classroom tools',['Tool','Views','Actions','Prints'],byTool)}
${table('Most viewed pages',['Page','Views'],rank('page_view').slice(0,15).map(([t,v])=>[label(t),fmt(v)]))}
${table('Printable resources',['PDF','Previews','Downloads'],[...pdfs].map(t=>[label(t),total('resource_preview',current,t),total('resource_download',current,t)]).sort((a,b)=>b[2]-a[2]))}
${table('Amazon book links',['Product ID','Clicks'],rank('book_click').map(([t,v])=>[escape(t),v]))}
<section><h2>Reading the counts</h2><p>These are events. Repeat visits and automated traffic can count. Sources and tool actions begin December 14, 2026. Earlier dates lack these counts.</p><p>Sources use campaign tags or the referring site. Internal navigation is excluded when identifiable. Apps can hide the source, so some social visits appear under direct or unknown.</p><p>Actions count tool submissions and generation button presses, including retries. Print and download clicks do not confirm completion. Book clicks do not confirm sales.</p></section></div></main></html>`;
}

