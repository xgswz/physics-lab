import './style.css';
import { registerSW } from 'virtual:pwa-register';
import { experiments } from './models';

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <header class="site-header">
    <div class="brand"><span class="brand-mark" aria-hidden="true">物</span><span>物理实验室</span></div>
    <div class="header-actions"><span id="offline-status" role="status">正在准备离线资源</span><button class="quiet-button" id="help-button">使用说明</button></div>
  </header>
  <main>
    <div class="page-heading"><div><h1 id="experiment-title"></h1><p id="experiment-description"></p></div>
      <label class="model-picker">实验模型<select id="experiment-picker" aria-label="实验模型">${experiments.map(m => `<option value="${m.id}">${m.category} · ${m.name}</option>`).join('')}</select></label>
    </div>
    <div id="experiment-root"></div>
    <footer>理想模型 · 忽略空气阻力 · 重力加速度 g = 9.8 m/s²</footer>
  </main>
  <dialog id="help-dialog"><div class="dialog-heading"><h2>使用说明</h2><button id="close-help" class="quiet-button">关闭</button></div>
    <ol><li>拖动初速度与高度滑块，或直接输入数值。</li><li>点击“开始实验”，可暂停、慢放或拖动进度观察。</li><li>调整参数后，灰色虚线会保留上一组轨迹；两条轨迹共用同一坐标比例。</li><li>开启“运动分解”，观察水平匀速运动与竖直自由落体。</li></ol>
    <h3>在 iPad 上离线使用</h3><p>先联网打开，等待顶部显示“离线已就绪”。建议在 Safari 中通过“分享”选择“添加到主屏幕”，再打开一次并确认离线状态。</p>
    <p>关闭页面后断网重开即可验证。清理网站数据或系统回收缓存后，需要重新联网。新模型和版本更新也需要联网下载。</p>
    <button class="primary-button" id="update-button" hidden>更新并重新打开</button>
  </dialog>`;

const picker = document.querySelector<HTMLSelectElement>('#experiment-picker')!;
let dispose: (() => void) | undefined;
function openModel(id: string) {
  const model = experiments.find(m => m.id === id) ?? experiments[0];
  dispose?.();
  document.querySelector('#experiment-title')!.textContent = model.name;
  document.querySelector('#experiment-description')!.textContent = model.description;
  document.title = `${model.name} · 物理实验室`;
  dispose = model.mount(document.querySelector('#experiment-root')!);
}
picker.addEventListener('change', () => openModel(picker.value));
openModel(picker.value);

const help = document.querySelector<HTMLDialogElement>('#help-dialog')!;
document.querySelector('#help-button')!.addEventListener('click', () => help.showModal());
document.querySelector('#close-help')!.addEventListener('click', () => help.close());

let cached = false;
let updateAvailable = false;
const offlineStatus = document.querySelector<HTMLElement>('#offline-status')!;
function showOfflineStatus() {
  offlineStatus.textContent = !navigator.onLine
    ? (cached ? '离线可用' : '当前无网络')
    : updateAvailable ? '有新版本 · 查看使用说明' : cached ? '离线已就绪' : '正在准备离线资源';
  offlineStatus.classList.toggle('ready', cached);
}
window.addEventListener('online', showOfflineStatus);
window.addEventListener('offline', showOfflineStatus);
const updateSW = registerSW({
  immediate: true,
  onOfflineReady() { cached = true; showOfflineStatus(); },
  onNeedRefresh() {
    updateAvailable = true;
    document.querySelector<HTMLButtonElement>('#update-button')!.hidden = false;
    showOfflineStatus();
  },
  onRegisteredSW(_url, registration) {
    if (registration?.active && !registration.installing) cached = true;
    showOfflineStatus();
  },
  onRegisterError() { offlineStatus.textContent = '离线准备失败，请联网刷新'; }
});
document.querySelector('#update-button')!.addEventListener('click', () => { void updateSW(true); });
