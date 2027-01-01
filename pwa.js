// Home Screen installation also works without offline storage.
if (window.isSecureContext && location.protocol !== 'file:' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
      .catch(error => console.warn('PITCH NOTE offline mode unavailable', error));
  }, { once: true });
}
