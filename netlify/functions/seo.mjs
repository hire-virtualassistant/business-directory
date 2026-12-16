import {getDatabase} from '@netlify/database';
import {baseURL,esc,pageFor} from './_shared/lib.mjs';
export default async req => {
 try {
  const {sql}=getDatabase(), base=baseURL(req), requestURL=new URL(req.url), route=requestURL.searchParams.get('route'), original=req.headers.get('x-netlify-original-pathname')||requestURL.pathname, path=original.startsWith('/.netlify/functions/')?(route==='sitemap'?'/sitemap.xml':route==='robots'?'/robots.txt':route==='llms'?'/llms.txt':route==='business'?'/business/'+encodeURIComponent(requestURL.searchParams.get('slug')||''):original):original;
  const headers={'Content-Type':'text/plain; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=60'};
  if(path==='/robots.txt') return new Response(`User-agent: *\nDisallow: /admin-years\nDisallow: /admin-yars\nDisallow: /account\nDisallow: /login\nDisallow: /submit\nDisallow: /verify\nDisallow: /api/\nSitemap: ${base}/sitemap.xml\n`,{headers});
  if(path==='/llms.txt') {const rows=await sql`SELECT value FROM site_settings WHERE key='llms'`;return new Response(rows[0]?.value||`# HyperPlay Arcade\n\nA business directory. Explore approved listings at ${base}/directory.\n`,{headers});}
  if(path==='/sitemap.xml') {const rows=await sql`SELECT slug,updated_at FROM businesses WHERE status='approved' ORDER BY updated_at DESC`;const staticPages=['/','/directory'];const urls=staticPages.map(p=>`<url><loc>${esc(base+p)}</loc></url>`).join('')+rows.map(b=>`<url><loc>${esc(base+'/business/'+encodeURIComponent(b.slug))}</loc><lastmod>${new Date(b.updated_at).toISOString()}</lastmod></url>`).join('');return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,{headers:{...headers,'Content-Type':'application/xml; charset=utf-8'}});}
  if(path.startsWith('/business/')) {const slug=decodeURIComponent(path.slice('/business/'.length));const rows=await sql`SELECT * FROM businesses WHERE slug=${slug} AND status='approved' LIMIT 1`;if(!rows.length)return new Response('Business not found',{status:404,headers:{...headers,'X-Robots-Tag':'noindex'}});return new Response(pageFor(rows[0],base),{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});}
  return new Response('Not found',{status:404,headers});
 } catch(e){console.error('SEO error',e);return new Response('Temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}})}
};
