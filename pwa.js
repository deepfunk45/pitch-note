// Home Screen installation also works without offline storage.
if (window.isSecureContext && location.protocol !== 'file:' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
      .catch(error => console.warn('PITCH NOTE offline mode unavailable', error));
  }, { once: true });
}

// The installed app can stay alive between launches. Only navigate on an
// explicit second tap, keeping the active route and the user's local data.
if (location.protocol === 'https:' || location.protocol === 'http:') {
  window.PitchUpdate = (footer, kid) => {
    const version = Number(document.documentElement.dataset.release);
    if (!Number.isSafeInteger(version)) return;
    const txt = (a,b) => kid ? b : a;
    const row = document.createElement('div');
    row.className = 'pitch-update';
    const label = document.createElement('span');
    label.textContent = 'PITCH NOTE v' + version;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = txt('更新を確認','あたらしい ばんを さがす');
    const status = document.createElement('span');
    status.setAttribute('role','status');
    const expected = Number(new URL(location.href).searchParams.get('v'));
    if (Number.isSafeInteger(expected) && expected > version) {
      status.textContent = txt('更新が完了していません。もう一度「更新を確認」を押してください。',
        'まだ まえの ばんだよ。もういちど さがしてね。');
    }
    row.append(label,button,status);
    footer.append(row);
    let next;
    button.onclick = async () => {
      if (!row.isConnected || button.disabled || document.body.classList.contains('match-focus')) return;
      if (next) {
        const page = new URL(location.href);
        page.searchParams.set('v',next);
        // After a fallback to the offline shell the URL may already
        // contain the requested version. Replacing the same hash can
        // leave the document untouched. Reload only on an explicit tap.
        if (page.href === location.href) location.reload();
        else location.replace(page.href);
        return;
      }
      button.disabled = true;
      status.textContent = txt('確認中…','さがしているよ…');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(),12000);
      try {
        // A non-navigation request with a unique key cannot match the
        // worker's offline shell. Never execute markup from the check.
        const url = new URL('./index.html',location.href);
        url.searchParams.set('check',Date.now());
        const response = await fetch(url,{cache:'no-store',signal:controller.signal});
        if (!response.ok) throw Error('release unavailable');
        const html = await response.text();
        const release = Number(html.match(/<html\b[^>]*\bdata-release="(\d+)"/i)?.[1]);
        if (!Number.isSafeInteger(release) || release < version) throw Error('unknown release');
        if (release > version) {
          next = release;
          button.textContent = txt('v' + next + ' に更新','あたらしい ばんに する');
          status.textContent = txt('画面を再読み込みします。','がめんを ひらきなおすよ。');
        } else {
          status.textContent = txt('最新版です。','いちばん あたらしいよ。');
        }
      } catch {
        status.textContent = txt('更新を確認できません。通信状況を確認して再度お試しください。','ネットに つないで もういちど ためしてね。');
      } finally {
        clearTimeout(timer);
        button.disabled = false;
      }
    };
  };
}
