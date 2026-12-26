// Added to every project in apps/: a small tab that goes back to the Hub, shown when the Hub runs as an installed app (no browser buttons there).
(() => {
  if (!(navigator.standalone || matchMedia('(display-mode: standalone)').matches)) return;
  const a = document.createElement('a'); a.href = new URL('.', document.currentScript.src).href; a.setAttribute('aria-label', 'Back to Artifact Hub');
  a.innerHTML = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 2 4 7l5 5"/></svg>';
  a.style.cssText = 'position:fixed;left:0;top:62%;z-index:2147483000;display:grid;place-items:center;width:26px;height:56px;background:#12171C;color:#B4CFE4;border-radius:0 14px 14px 0;opacity:.72';
  document.body.appendChild(a);
})();
