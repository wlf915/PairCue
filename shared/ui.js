export const $ = id => document.getElementById(id);
export const elem = (tag, message) => {
  const el = document.createElement(tag);
  if (message !== undefined) el.textContent = message;
  return el;
};
const paths = {
  play:'<path d="M6 4 Q6 2 8 3 L21 11 Q23 12 21 13 L8 21 Q6 22 6 20Z" fill="currentColor" stroke="none"/>',
  pause:'<path d="M7 5v14M17 5v14" stroke-width="5"/>',
  left:'<path d="m14 6-6 6 6 6"/>',
  right:'<path d="m10 6 6 6-6 6"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1.1-1.5 2.5M12 17h.01"/>',
  shield:'<path d="m12 2 8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5zm-4 10 3 3 5-6"/>',
  reset:'<path d="M3 10a9 9 0 1 1 1.4 7M3 4v6h6"/>',
  folder:'<path d="M2 18V6a2 2 0 0 1 2-2h6l2 3h7a2 2 0 0 1 2 2v2M3 20l3-9h16l-3 9z"/>',
  edit:'<path d="m3 16-1 6 6-1L21 8a2 2 0 0 0 0-3l-2-2a2 2 0 0 0-3 0zm11-11 5 5"/>',
  export:'<path d="M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',
  flag:'<path d="M5 21V4c5-5 9 4 15 0v10c-6 4-10-5-15 0"/>',
  target:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V4q0-1-1-1H5a2 2 0 0 0-2 2v9q0 1 1 1h1"/>',
  cut:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8 8 13 13M8 16 21 3"/>',
  grid:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M9 4v16m6-16v16M2 12h20"/>',
  loop:'<path d="M4 11V9a3 3 0 0 1 3-3h13m-3-3 3 3-3 3m3 4v2a3 3 0 0 1-3 3H4m3 3-3-3 3-3"/>',
  swap:'<path d="M3 7h18l-4-4m4 14H3l4 4"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
};
export function icon(target, name) {
  target.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>';
}
export function icons() {
  document.querySelectorAll('[data-i]').forEach(i => icon(i, i.dataset.i));
}
export function fillRange(el) {
  const fraction = (Number(el.value) - Number(el.min)) / (Number(el.max) - Number(el.min));
  el.style.setProperty('--progress', (fraction || 0) * 100 + '%');
}
export function action(label, fn, primary = false) {
  const button = elem('button', label);
  button.onclick = fn;
  if (primary) button.className = 'primary';
  return button;
}
export function dialog(title, children, actions = []) {
  $('modal-title').textContent = title;
  $('body').replaceChildren(...children);
  $('modal-actions').replaceChildren(...actions);
  if (!$('modal').open) $('modal').showModal();
}
export function wireDialog(onClose) {
  const modal = $('modal');
  modal.setAttribute('aria-labelledby','modal-title');
  $('close').onclick = () => modal.close();
  modal.addEventListener('close', () => {
    $('body').querySelectorAll('video').forEach(v => v.pause());
    $('body').replaceChildren();
    $('modal-actions').replaceChildren();
    onClose();
  });
  modal.addEventListener('click', e => {
    if (e.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close();
  });
}
