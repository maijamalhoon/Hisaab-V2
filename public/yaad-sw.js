/* Two small jobs beside the offline cache. Everything here stays on this phone.
   1. Once a day, where the phone allows it, say what is due. The app leaves a list of names and days; never an amount.
   2. Take a bank message that was shared to the app, without sending it to any server. */
const STORE = 'hisaab-yaad';
const local = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
async function remind() {
  const store = await caches.open(STORE),
    saved = await store.match('/yaad.json');
  if (!saved) return;
  const { on, quiet, list, told } = await saved.json(),
    today = local();
  if (!on || told === today) return;
  const due = list.filter((row) => row.d <= today);
  if (!due.length) return;
  const names = [...new Set(due.map((row) => row.n))];
  await self.registration.showNotification('Hisaab', {
    body: quiet
      ? `Aaj ${due.length} ${due.length === 1 ? 'cheez dekhni hai' : 'cheezein dekhni hain'}`
      : `Aaj yaad rakho: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` aur ${names.length - 3}` : ''}`,
    icon: '/icons/hisaab-192.png',
    badge: '/icons/hisaab-192.png',
    tag: STORE,
  });
  await store.put('/yaad.json', new Response(JSON.stringify({ on, quiet, list, told: today })));
}
self.addEventListener('periodicsync', (event) => {
  if (event.tag === STORE) event.waitUntil(remind());
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((open) => {
      if (open[0]) return open[0].focus();
      return self.clients.openWindow('/#/app');
    }),
  );
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'POST' || url.origin !== self.location.origin || url.pathname !== '/bank')
    return;
  event.respondWith(
    (async () => {
      try {
        const form = await event.request.formData(),
          text = ['title', 'text']
            .map((key) => form.get(key))
            .filter((part) => typeof part === 'string' && part)
            .join(' ')
            .slice(0, 600);
        await (await caches.open(STORE)).put('/bank.txt', new Response(text));
      } catch {
        // The app opens with an empty line, and the message can still be pasted.
      }
      return Response.redirect('/#/app?bank', 303);
    })(),
  );
});
