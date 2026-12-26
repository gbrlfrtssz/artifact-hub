// Added to every project in apps/: a small tab that goes back to the Hub, styled in css/buttons.css.
// It shows when the Hub runs as an installed app, where there are no browser buttons.
(() => {
  const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!installed) return;
  const base = new URL('.', document.currentScript.src).href;
  const back = document.createElement('a');
  back.className = 'hub-back';
  back.href = base;
  back.setAttribute('aria-label', 'Back to Artifact Hub');
  back.innerHTML = `
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2.4"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 2 4 7l5 5"/></svg>`;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = base + 'css/buttons.css';
  css.onload = () => document.body.appendChild(back);
  document.head.appendChild(css);
})();
