// Opens the shop. The list, basket and checkout work at once; the 3D floor joins when it is ready.
import * as ui from './ui.js';
const body = document.body, btn = document.getElementById('enter'), label = btn.querySelector('span'), canvas = document.getElementById('c');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let floor = null;

function begin(saved) {
  ui.start(); btn.onclick = ui.enter; open3d(saved).catch((e) => { console.error(e); noFloor(); });
  window.claude?.hot?.snapshot?.(() => floor?.inside ? { x: floor.walker.p.x, z: floor.walker.p.z, yaw: floor.walker.yaw } : {});
}
async function open3d(saved) {
  let done = 0; const step = (n) => { done = Math.min(.98, done + n); btn.style.setProperty('--p', Math.round(done * 100) + '%'); };
  const { Floor } = await import('./floor.js'); step(.04); floor = new Floor(canvas, calm, ui.area);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); body.classList.remove('ready'); ui.toast('The 3D view stopped. Reload the page to go back in.', 'Reload', () => location.reload()); });
  await floor.load(step); ui.connect(floor); label.textContent = 'Walk in'; btn.disabled = false; body.classList.remove('loading'); body.classList.add('ready');
  if (Number.isFinite(saved?.x) && Number.isFinite(saved?.z)) { await floor.enter(true); Object.assign(floor.walker.p, { x: saved.x, z: saved.z }); floor.walker.yaw = +saved.yaw || 0; floor.main = true; }
  window.floor = floor;
}
function noFloor() { floor = null; body.classList.remove('loading'); body.classList.add('nogl'); document.querySelector('#door p').textContent = 'The 3D shop needs WebGL, which this browser does not have switched on. Everything is still for sale in the list.'; btn.hidden = true; }

const hot = window.claude?.hot; if (hot?.ready) hot.ready(begin); else begin(hot?.data ?? {});
