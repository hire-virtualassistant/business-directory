import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
const state={links:new Map(),sessions:new Map(),admins:new Set(),outbox:new Map(),sent:[],approved:false,oauth:new Map(),settings:{},ownerListing:null};
const business={id:'abcdef01-1234-1234-1234-123456789012',slug:'sample-business-abcdef01',name:'Sample Business',category:'Technology',description:'<p>Useful details</p>',email:'business@example.com',website:'https://example.com',updated_at:new Date().toISOString()};
async function sql(strings,...v){let q=strings.join('?').replace(/\s+/g,' ').trim();
 if(q.startsWith("SELECT key,value FROM site_settings"))return Object.entries(state.settings).map(([key,value])=>({key,value}));
 if(q.startsWith('INSERT INTO oauth_states')){state.oauth.set(v[0],v[1]);return []}
 if(q.startsWith('DELETE FROM oauth_states')){let admin=state.oauth.get(v[0]);state.oauth.delete(v[0]);return admin&&state.admins.has(admin)?[{token_hash:v[0]}]:[]}
 if(q.startsWith("INSERT INTO site_settings(key,value) VALUES ('gmail_email'")){state.settings.gmail_email=v[0];state.settings.gmail_refresh_token=v[1];return []}
 if(q.startsWith('INSERT INTO rate_limits'))return [{count:1}];
 if(q.startsWith('SELECT id FROM businesses WHERE slug=')){let r=state.ownerListing;return r&&r.slug===v[0]&&(!q.includes('id<>?')||r.id!==v[1])?[{id:r.id}]:[]}
 if(q.startsWith('SELECT id FROM businesses WHERE owner_id=')){let r=state.ownerListing;return r&&r.owner_id===v[0]?[{id:r.id}]:[]}
 if(q.startsWith('INSERT INTO businesses(id,owner_id,slug,status')){state.ownerListing={id:v[0],owner_id:v[1],slug:v[2],status:'pending'};return []}
 if(q.startsWith('DELETE FROM verification_links WHERE email=')){state.links.clear();return []}
 if(q.startsWith('INSERT INTO verification_links')){state.links.set(v[0],v[1]);return []}
 if(q.startsWith('DELETE FROM verification_links WHERE token_hash=')){let email=state.links.get(v[0]);state.links.delete(v[0]);return email?[{email}]:[]}
 if(q.startsWith('INSERT INTO users'))return [{id:v[0],email:v[1]}];
 if(q.startsWith('INSERT INTO sessions')){state.sessions.set(v[0],{id:v[1],email:'owner@example.com'});return []}
 if(q.startsWith('SELECT users.id')){let user=state.sessions.get(v[0]);return user?[user]:[]}
 if(q.startsWith('INSERT INTO admin_sessions')){state.admins.add(v[0]);return []}
 if(q.startsWith('SELECT token_hash FROM admin_sessions'))return state.admins.has(v[0])?[{token_hash:v[0]}]:[];
 if(q.startsWith('SELECT b.*,u.email AS owner_email'))return state.approved?[]:[{...business,owner_email:'owner@example.com'}];
 if(q.startsWith('WITH approved AS')){if(state.approved)return [];state.approved=true;let m={id:v[1],recipient:'owner@example.com',subject:'Approved',body:'Your business is live',button_label:'View',button_url:v[2]+'/business/'+business.slug};state.outbox.set(v[1],m);return [{id:v[1]}]}
 if(q.startsWith("UPDATE mail_outbox SET status='sending'")){let m=state.outbox.get(v[0]);return m?[m]:[]}
 if(q.startsWith("UPDATE mail_outbox SET status='sent'"))return [];
 if(q.startsWith("SELECT slug,updated_at FROM businesses WHERE status='approved'"))return state.approved?[business]:[];
 if(q.startsWith("SELECT * FROM businesses WHERE slug="))return state.approved&&v[0]===business.slug?[business]:[];
 if(q.startsWith("SELECT value FROM site_settings"))return [];
 throw Error('Unexpected SQL: '+q);
}
mock.module('@netlify/database',{namedExports:{getDatabase:()=>({sql})}});
mock.module('nodemailer',{defaultExport:{createTransport:()=>({sendMail:async m=>state.sent.push(m),verify:async()=>true})}});
const {default:api}=await import('../netlify/functions/api.mjs');const {default:seo}=await import('../netlify/functions/seo.mjs');
process.env.SITE_URL='https://directory.example';process.env.AUTH_SECRET='s'.repeat(40);process.env.ADMIN_USERNAME='administrator';process.env.ADMIN_PASSWORD='a-long-secure-password';process.env.GMAIL_USER='sender@example.com';process.env.GMAIL_APP_PASSWORD='dummy';
const req=(path,body,cookie)=>new Request('https://directory.example'+path,{method:body?'POST':'GET',headers:{...(body?{origin:'https://directory.example','content-type':'application/json'}:{}),...(cookie?{cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});
test('mocked end-to-end: verification, admin review, mail and SEO',async()=>{
 let unauth=await api(req('/api/admin/pending'),{ip:'1'});assert.equal(unauth.status,403);
 let send=await api(req('/api/auth/send',{email:'owner@example.com'}),{ip:'1'});assert.equal(send.status,200);assert.equal(state.sent.length,1);let token=state.sent[0].text.match(/token=([a-f0-9]{64})/)[1];
 let verified=await api(req('/api/auth/verify-link',{token}),{ip:'1'});assert.equal(verified.status,200);let reuse=await api(req('/api/auth/verify-link',{token}),{ip:'1'});assert.equal(reuse.status,400);let userCookie=verified.headers.get('set-cookie').split(';')[0];let created=await api(req('/api/businesses',{name:'Local Sample',category:'Technology',email:'owner@example.com',description:'<h2>About</h2><p>Details</p>',website:'local.example'},userCookie),{ip:'1'});assert.equal(created.status,200);assert.equal((await created.json()).slug,'local-sample');let slugCheck=await api(req('/api/slug/check?name=Local%20Sample',null,userCookie),{ip:'1'});assert.equal((await slugCheck.json()).available,false);let second=await api(req('/api/businesses',{name:'Second Listing',category:'Technology',email:'owner@example.com'},userCookie),{ip:'1'});assert.equal(second.status,409);
 let wrong=await api(req('/api/admin/login',{username:'administrator',password:'wrong'}),{ip:'1'});assert.equal(wrong.status,401);
 let login=await api(req('/api/admin/login',{username:'administrator',password:'a-long-secure-password'}),{ip:'1'});assert.equal(login.status,200);let cookie=login.headers.get('set-cookie').split(';')[0];
 let queue=await api(req('/api/admin/pending',null,cookie),{ip:'1'});assert.equal((await queue.json()).businesses.length,1);
 let review=await api(req('/api/admin/review',{id:business.id,status:'approved'},cookie),{ip:'1'});assert.equal(review.status,200);assert.equal((await review.json()).mailSent,true);assert.equal(state.sent.length,2);
 process.env.GMAIL_CLIENT_ID='client-id';process.env.GMAIL_CLIENT_SECRET='client-secret';let connect=await api(req('/api/admin/gmail/connect',{},cookie),{ip:'1'});let connectURL=new URL((await connect.json()).url);assert.equal(connectURL.origin,'https://accounts.google.com');let stateToken=connectURL.searchParams.get('state');const originalFetch=globalThis.fetch;globalThis.fetch=async (u)=>String(u).includes('/token')?Response.json({access_token:'access',refresh_token:'very-secret-refresh'}):Response.json({email:'sender@example.com',email_verified:true});try{let callback=await api(req('/api/admin/gmail/callback?state='+stateToken+'&code=code'),{ip:'1'});assert.equal(callback.status,303);assert.match(callback.headers.get('location'),/gmail=connected/);assert.notEqual(state.settings.gmail_refresh_token,'very-secret-refresh');let reused=await api(req('/api/admin/gmail/callback?state='+stateToken+'&code=code'),{ip:'1'});assert.match(reused.headers.get('location'),/gmail=failed/)}finally{globalThis.fetch=originalFetch}
 let sitemap=await seo(req('/sitemap.xml'));let xml=await sitemap.text();assert.match(xml,/sample-business-abcdef01/);assert.doesNotMatch(xml,/admin-years/);
 let detail=await seo(req('/business/'+business.slug));assert.equal(detail.status,200);assert.match(await detail.text(),/<title>Sample Business/);
 let missing=await seo(req('/business/not-found'));assert.equal(missing.status,404);
});
