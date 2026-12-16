import crypto from 'node:crypto';
import sanitizeHtml from 'sanitize-html';

export const hash = s => crypto.createHash('sha256').update(s).digest('hex');
export const text = (s,n=200) => String(s ?? '').trim().slice(0,n);
export const emailOK = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length < 255;
export const safeURL = s => {
  try {
    const raw=String(s??'').trim();
    if(!raw)return '';
    const u=new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw)?raw:`https://${raw}`);
    return ['http:','https:'].includes(u.protocol)?u.href:'';
  } catch { return ''; }
};
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const safeHTML = s => sanitizeHtml(String(s??'').slice(0,10000),{
  allowedTags:['p','br','b','strong','i','em','u','ul','ol','li','div','h2','h3','h4','blockquote'],
  allowedAttributes:{},
  disallowedTagsMode:'discard'
});
export const slugFor = name => text(name,120).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,65).replace(/-+$/,'') || 'business';
export const slugWithSuffix = (name,id) => `${slugFor(name)}-${String(id??'').replace(/-/g,'').slice(0,8)}`;
export const plain = s => String(s??'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim();
export function baseURL(req) { let raw=process.env.SITE_URL || process.env.URL; if(!raw && new URL(req.url).hostname==='localhost')raw=new URL(req.url).origin; const s=safeURL(raw); if(!s) throw new Error('SITE_URL must be configured'); return new URL(s).origin; }
export function descriptionFor(b) {const p=plain(b.description); return (p || `${b.name} is listed in ${b.category}${b.city ? ` in ${b.city}` : ''}${b.country ? `, ${b.country}` : ''}. Explore contact details and available information on HyperPlay Arcade.`).slice(0,155);}
export function pageFor(b,base) {
  const path=`${base}/business/${encodeURIComponent(b.slug)}`;
  const title=`${b.name} | ${b.category} | HyperPlay Arcade`;
  const desc=descriptionFor(b),cover=safeURL(b.cover),logo=safeURL(b.logo),image=cover||logo,website=safeURL(b.website);
  const address=[b.address,b.city,b.country,b.zipcode].filter(Boolean).join(', ');
  const mapURL=address?`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`:'';
  const phone=String(b.phone||'').trim(),tel=phone.replace(/[^+\d]/g,'');
  const schema={'@context':'https://schema.org','@type':'Organization',name:b.name,url:website||path,description:desc};
  if(image)schema.image=image;if(b.email)schema.email=b.email;if(phone)schema.telephone=phone;
  if(b.city||b.country||b.address||b.zipcode)schema.address={'@type':'PostalAddress',...(b.address?{streetAddress:b.address}:{}),...(b.city?{addressLocality:b.city}:{}),...(b.country?{addressCountry:b.country}:{}),...(b.zipcode?{postalCode:b.zipcode}:{})};
  const json=JSON.stringify(schema).replace(/</g,'\\u003c');
  const about=safeHTML(b.description)||`<p>${esc(desc)}</p>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="index,follow"><link rel="canonical" href="${esc(path)}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(path)}">${image?`<meta property="og:image" content="${esc(image)}"><meta name="twitter:card" content="summary_large_image">`:'<meta name="twitter:card" content="summary">'}<meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><script type="application/ld+json">${json}</script><link rel="stylesheet" href="/style.css"></head><body>
<header class="site-header"><div class="header-inner"><a class="brand" href="/"><span class="brand-mark">✳</span><span>hyperplay<span class="brand-light">arcade</span><small>THE BUSINESS DIRECTORY</small></span></a><nav class="desktop-nav" aria-label="Main navigation"><a href="/directory">Explore businesses</a><a href="/#categories">Categories</a><a href="mailto:support.hyperplay.arcade@gmail.com">Contact</a></nav><div class="nav-actions"><a class="nav-signin" href="/login">Sign in</a><a class="button dark small" href="/submit">List your business ↗</a></div></div></header>
<main class="wrap page profile-page"><a class="text-link" href="/directory">← Back to businesses</a>${cover?`<div class="profile-cover"><img class="detail-cover" src="${esc(cover)}" alt="${esc(b.name)} cover"></div>`:'<div class="profile-cover profile-cover-empty" aria-hidden="true"></div>'}<header class="profile-heading"><div class="profile-logo">${logo?`<img src="${esc(logo)}" alt="${esc(b.name)} logo">`:`<span aria-hidden="true">${esc(String(b.name||'✳').slice(0,1))}</span>`}</div><div><p class="eyebrow">${esc(b.category)}</p><h1>${esc(b.name)}</h1><p class="profile-location">${esc([b.city,b.country].filter(Boolean).join(', ')||'Location not provided')}</p></div></header><div class="profile-grid"><section class="profile-main"><article class="panel profile-description"><h2>About</h2><div class="rich">${about}</div></article>${b.services?`<article class="panel"><h2>Services &amp; prices</h2><p class="profile-services">${esc(b.services)}</p></article>`:''}</section><aside class="profile-aside"><section class="panel"><h2>Contact &amp; location</h2>${website?`<p class="profile-contact"><span>Website</span><a href="${esc(website)}">Visit website ↗</a></p>`:''}${b.email?`<p class="profile-contact"><span>Email</span><a href="mailto:${esc(b.email)}">${esc(b.email)}</a></p>`:''}${phone?`<p class="profile-contact"><span>Phone</span><a href="tel:${esc(tel)}">${esc(phone)}</a></p>`:''}${address?`<p class="profile-contact"><span>Address</span><address>${esc(address)}</address></p><a class="button light map-button" href="${esc(mapURL)}">Open in Google Maps ↗</a>`:'<p class="muted">Address not provided.</p>'}</section></aside></div></main><footer><div class="footer-inner"><div><a class="brand" href="/"><span class="brand-mark">✳</span><span>hyperplay<span class="brand-light">arcade</span><small>THE BUSINESS DIRECTORY</small></span></a><p>Good businesses deserve to be found.</p></div><div><strong>Explore</strong><a href="/directory">All businesses</a><a href="/#categories">Categories</a></div><div><strong>Get in touch</strong><a href="mailto:support.hyperplay.arcade@gmail.com">support.hyperplay.arcade@gmail.com</a></div></div><div class="footer-bottom">© HyperPlay Arcade</div></footer></body></html>`;
}
export function emailTemplate(title,body,buttonLabel,buttonUrl) {return `<!doctype html><html><body style="margin:0;background:#f2f4ec;font-family:Arial,sans-serif;color:#19231f"><div style="max-width:580px;margin:30px auto;background:#fff;border-radius:16px;overflow:hidden"><div style="background:#192c25;color:white;padding:28px 32px;font-size:20px;font-weight:bold">✳ hyperplayarcade <span style="font-size:11px;font-weight:normal">THE BUSINESS DIRECTORY</span></div><div style="padding:32px"><h1 style="font-size:26px">${esc(title)}</h1><p style="font-size:16px;line-height:1.7">${esc(body)}</p><p style="margin:28px 0"><a href="${esc(buttonUrl)}" style="display:inline-block;background:#19382b;color:#fff;padding:14px 22px;text-decoration:none;border-radius:8px;font-weight:bold">${esc(buttonLabel)} →</a></p><p style="font-size:13px;color:#65706a;word-break:break-all">If the button does not work: ${esc(buttonUrl)}</p></div><div style="padding:20px 32px;background:#f8faf6;color:#65706a;font-size:12px">HyperPlay Arcade · Business directory</div></div></body></html>`;}
