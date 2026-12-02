const BASE = new URL('./', self.location.href).pathname;
const PREFIX = 'health-shell-' + BASE + '-';
const CACHE = PREFIX + 'v4';
const SHELL = ['', 'index.html', 'icon.svg', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest'];
self.addEventListener('install', event => {
 event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL.filter(path => path !== 'index.html').map(path => BASE + path))));
 self.skipWaiting();
});
self.addEventListener('activate', event => {
 event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))));
 self.clients.claim();
});
self.addEventListener('fetch', event => {
 const url = new URL(event.request.url);
 if(event.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
 const path = url.pathname.slice(BASE.length);
 if(!SHELL.includes(path) && !/^assets\/[\w.-]+\.(js|css)$/.test(path)) return;
 event.respondWith(fetch(event.request).then(response => {
  if(response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(event.request, copy)); }
  return response;
 }).catch(async () => (await caches.match(event.request)) || new Response('Offline. Reconnect to load the app.', {status:503})));
});

// No medicine names or doses are included in notification payloads or browser storage.
self.addEventListener('push', event => {
 let data={};try{data=event.data?event.data.json():{};}catch{}
 const id=typeof data.doseId==='string'&&/^[0-9a-f-]{36}$/i.test(data.doseId)?data.doseId:null;
 const de=data.lang==='de';
 event.waitUntil(self.registration.showNotification('My Health Diary',{
  body:de?'Sie haben eine Medikamentenerinnerung.':'You have a medicine reminder.',
  icon:BASE+'icon-192.png',badge:BASE+'icon-192.png',
  tag:id?'medicine-'+id+'-'+Number(data.seq||0):'medicine-test',renotify:false,
  data:{doseId:id}
 }));
});
self.addEventListener('notificationclick', event => {
 event.notification.close();
 const id=event.notification.data?.doseId;
 const url=new URL(BASE,self.location.origin);if(id)url.searchParams.set('dose',id);
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const client=windows.find(c=>new URL(c.url).origin===url.origin&&new URL(c.url).pathname===url.pathname);
  if(client){await client.navigate(url.href);await client.focus();}
  else await self.clients.openWindow(url.href);
 })());
});
