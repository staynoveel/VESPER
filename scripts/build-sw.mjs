// Writes public/sw.js after a build: the full shell is stored on install, large CJK font slices only when first used.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const walk = d => existsSync(d) ? readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] }) : []
const url = f => '/_next/static/' + f.slice('.next/static/'.length).replaceAll('\\', '/')
const all = walk('.next/static').filter(f => !f.endsWith('.map')), late = all.filter(f => /noto-sans-(sc|jp)/i.test(f) || /KaTeX.*\.(ttf|woff)$/.test(f) || /\.ttf$/.test(f)), now = all.filter(f => !late.includes(f))
const list = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/pdf.worker.min.mjs', ...now.map(url)]
const id = createHash('sha256').update(list.join()).update(readFileSync('.next/BUILD_ID')).digest('hex').slice(0, 12)
writeFileSync('public/sw.js', `const C='planner-${id}',L=${JSON.stringify(list)};
addEventListener('install',e=>e.waitUntil(caches.open(C).then(async c=>{for(let i=0;i<L.length;i+=12)await c.addAll(L.slice(i,i+12).map(u=>new Request(u,{cache:'reload'})))})));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('planner-')&&x!==C&&x!=='planner-fonts').map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('message',e=>{if(e.data==='skip')skipWaiting()});
addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
if(r.mode==='navigate')return e.respondWith(caches.match('/',{cacheName:C}).then(m=>m||fetch(r)));
e.respondWith(caches.match(r).then(m=>m||fetch(r).then(s=>{if(s.ok&&/\\.woff2$/.test(u.pathname)){const k=s.clone();caches.open('planner-fonts').then(c=>c.put(r,k))}return s})))});
`)
console.log(`sw: ${list.length} files stored on install, ${late.length} fonts on demand`)
