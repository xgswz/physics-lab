import './style.css';
import './night.css';
import './notebook.css';
import { registerSW } from 'virtual:pwa-register';
import { experimentCategories, experiments } from './models';
import { renderCategory, renderHome } from './home';

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <header class="site-header">
    <a class="brand" href="#/" aria-label="物理实验室首页"><span class="brand-mark" aria-hidden="true">物</span><span>物理实验室</span></a>
    <div class="header-actions"><a class="directory-link" href="#/">实验目录</a><span id="offline-status" role="status">正在准备离线资源</span><button class="quiet-button" id="help-button">使用说明</button></div>
  </header>
  <main id="page-root"></main>
  <dialog id="help-dialog"><div class="dialog-heading"><h2>使用说明</h2><button id="close-help" class="quiet-button">关闭</button></div>
    <ol id="model-instructions"></ol>
    <h3>在 iPad 上离线使用</h3><p>先联网打开，等待顶部显示“离线已就绪”。建议在 Safari 中通过“分享”选择“添加到主屏幕”，再打开一次并确认离线状态。</p>
    <p>关闭页面后断网重开即可验证。清理网站数据或系统回收缓存后，需要重新联网。新模型和版本更新也需要联网下载。</p>
    <button class="primary-button" id="update-button" hidden>更新并重新打开</button>
  </dialog>`;

let dispose: (() => void) | undefined;
function renderRoute() {
  dispose?.();
  dispose = undefined;
  const page = document.querySelector<HTMLElement>('#page-root')!;
  const route = location.hash || '#/';
  document.body.classList.toggle('night',!route.startsWith('#/experiment/')||experiments.some(m=>['电路','磁场','电磁感应','交流电','光学','热学'].includes(m.category)&&m.id!=='convex-lens'&&route.endsWith('/'+m.id)));
  page.classList.toggle('electric',/\/(circuits|magnetism|induction|ac|optics|thermal)$/.test(route));
  const directory = document.querySelector<HTMLAnchorElement>('.directory-link')!;
  const instructions = (items: string[]) => { document.querySelector('#model-instructions')!.innerHTML = items.map(text => `<li>${text}</li>`).join(''); };
  instructions(['在实验目录中选择章节，再进入对应模型；也可从首页“全部实验”直接进入模型。各模型可调整参数，运动类实验还支持暂停和慢放。', '通过顶部“实验目录”或网站名称返回首页，实验页的章节名称可返回所属目录。']);
  directory.removeAttribute('aria-current');
  if (route === '#/' || route === '#') {
    document.title = '初高中物理实验 · 物理实验室';
    directory.setAttribute('aria-current', 'page');
    renderHome(page);
    return;
  }
  if (route.startsWith('#/category/')) {
    const category = experimentCategories.find(c => route === `#/category/${c.id}`);
    if (category) {
      document.title = `${category.name} · 物理实验室`;
      renderCategory(page, category);
    } else {
      document.title = '未找到目录 · 物理实验室';
      page.innerHTML = '<section class="library-intro"><h1>未找到这个目录</h1><p>请返回实验目录，选择已有章节。</p><a class="model-entry" href="#/">返回实验目录</a></section>';
    }
    return;
  }
  const model = experiments.find(m => route === `#/experiment/${m.id}`);
  if (!model) {
    document.title = '未找到模型 · 物理实验室';
    page.innerHTML = '<section class="library-intro"><h1>未找到这个模型</h1><p>请返回实验目录，选择已上线的模型。</p><a class="model-entry" href="#/">返回实验目录</a></section>';
    return;
  }
  const category = experimentCategories.find(c => c.name === model.category)!;
  page.innerHTML = `<nav class="experiment-breadcrumb" aria-label="当前位置"><a href="#/">实验目录</a><span aria-hidden="true">/</span><a href="#/category/${category.id}">${model.category}</a></nav>
    <div class="page-heading"><div><h1 id="experiment-title" tabindex="-1">${model.name}</h1><p>${model.description}</p></div>
      <label class="model-picker">实验模型<select id="experiment-picker" aria-label="实验模型">${experimentCategories.map(c => {
        const models = experiments.filter(m => m.category === c.name);
        return models.length ? `<optgroup label="${c.name}">${models.map(m => `<option value="${m.id}" ${m.id === model.id ? 'selected' : ''}>${m.name}</option>`).join('')}</optgroup>` : '';
      }).join('')}</select></label>
    </div><div id="experiment-root"></div>
    <footer>${model.assumptions ?? '理想模型 · 忽略空气阻力 · 重力加速度 g = 9.8 m/s²'}</footer>`;
  instructions(model.instructions ?? ['拖动初速度与高度滑块，或直接输入数值。', '点击“开始实验”，可暂停、慢放或拖动进度观察。', '调整参数后，灰色虚线保留上一组轨迹；两条轨迹共用同一坐标比例。', '开启“运动分解”，观察水平匀速运动与竖直自由落体。']);
  document.title = `${model.name} · 物理实验室`;
  dispose = model.mount(document.querySelector('#experiment-root')!);
  document.querySelector<HTMLSelectElement>('#experiment-picker')!.addEventListener('change', event => {
    location.hash = `/experiment/${(event.currentTarget as HTMLSelectElement).value}`;
  });
}
window.addEventListener('hashchange', () => {
  renderRoute();
  document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
});
renderRoute();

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
    // Navigation can replace the page that started installation. Observe the
    // actual registration, even when Workbox treats that install as external.
    void navigator.serviceWorker.ready.then(() => { cached = true; showOfflineStatus(); });
  },
  onRegisterError() { offlineStatus.textContent = '离线准备失败，请联网刷新'; }
});
document.querySelector('#update-button')!.addEventListener('click', () => { void updateSW(true); });
