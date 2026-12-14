import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequest,render} from '../functions/traffic.js';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const origin='https://origamipenguin.com';
test('dashboard validates Access assertions before reading counters',async t=>{
 const {publicKey,privateKey}=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const jwk=await crypto.subtle.exportKey('jwk',publicKey);
 t.mock.method(globalThis,'fetch',async()=>Response.json({keys:[{...jwk,kid:'test'}]}));
 const src=readFileSync(new URL('../functions/traffic.js',import.meta.url),'utf8');
 const claims={iss:src.match(/const issuer='([^']+)'/)[1],aud:[src.match(/const audience='([^']+)'/)[1]],type:'app',email:'test@example.org',exp:Date.now()/1000+300};
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 async function sign(c){
  const raw=enc({kid:'test',alg:'RS256'})+'.'+enc(c);
  return raw+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',privateKey,Buffer.from(raw))).toString('base64url');
 }
 let reads=0;
 const env={USAGE_DB:{prepare(){reads++;return {bind:()=>({all:async()=>({results:[]})})}}}};
 const call=(value,site=origin)=>onRequest({env,request:new Request(site+'/traffic',{headers:{'Cf-Access-Jwt-Assertion':value}})});
 const valid=await sign(claims);
 for(const token of ['',valid+'bad',await sign({...claims,exp:1}),await sign({...claims,aud:['wrong']}),await sign({...claims,iss:'https://example.org'})])assert.equal((await call(token)).status,403);
 assert.equal((await call(valid,'https://example.pages.dev')).status,403);
 assert.equal(reads,0);
 const response=await call(valid);
 assert.equal(response.status,200);
 assert.match(response.headers.get('cache-control'),/no-store/);
 assert.equal(reads,1);
});
test('source categorization never transmits the referring address or query',()=>{
 const code=readFileSync(new URL('../js/site-metrics.js',import.meta.url),'utf8');
 for(const [referrer,search,source] of [['','?utm_source=pinterest','Pinterest'],['https://www.google.com/search?q=private','','Google'],['https://youtu.be/private','','YouTube'],['https://origamipenguin.com/test','',null],['','?utm_source=private','Direct or unknown'],['https://edtechdir.com/private','','Directories']]){
  const sent=[];
  vm.runInNewContext(code,{location:new URL(origin+'/flashcard-maker'+search),URL,URLSearchParams,navigator:{},document:{referrer,querySelector:()=>null,addEventListener(){}},fetch:async(u,r)=>sent.push(JSON.parse(r.body))});
  assert.deepEqual(sent.map(x=>x.event),source?['page_view','source:'+source]:['page_view']);
  assert.ok(sent.every(x=>x.target==='/flashcard-maker'));
 }
});
test('report groups current counts, escapes labels and compares previous period',()=>{
 const day=new Date().toISOString().slice(0,10);
 const html=render([{day,event:'page_view',target:'/<script>',total:38},{day,event:'source:Pinterest',target:'/flashcard-maker',total:7}],7);
 assert.match(html,/<strong>38<\/strong>/);
 assert.match(html,/Pinterest<\/td><td>7/);
 assert.doesNotMatch(html,/<script>/);
});
