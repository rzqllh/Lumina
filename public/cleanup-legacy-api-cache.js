// Remove the retired per-browser Supabase runtime cache. Server-side data is untouched.
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.delete('supabase-api-cache'));
});
