import { experiments } from './models';

export function renderHome(root: HTMLElement) {
  const categories = [...new Set(experiments.map(model => model.category))];
  root.innerHTML = `
    <section class="library-intro" aria-labelledby="library-title">
      <h1 id="library-title" tabindex="-1">高中物理实验</h1>
      <p>选择一个模型，调整参数，观察变化。</p>
    </section>
    <div class="library-heading"><h2>实验目录</h2><span>共 ${experiments.length} 个模型</span></div>
    ${categories.map(category => {
      const models = experiments.filter(model => model.category === category);
      return `<section class="model-category" aria-label="${category}实验"><h2>${category}</h2><div class="model-grid">
        ${models.map(model => `<article class="model-card">
          ${model.preview ? `<img class="model-preview" src="${import.meta.env.BASE_URL}${model.preview}" alt="${model.name}示意图" width="400" height="220"/>` : ''}
          <div class="model-card-content"><h3>${model.name}</h3><p>${model.description}</p>
          <a class="model-entry" href="#/experiment/${model.id}" aria-label="进入${model.name}实验">进入实验</a></div>
        </article>`).join('')}
      </div></section>`;
    }).join('')}
    <footer class="library-footer">联网完成离线准备后，实验目录和模型均可离线使用。</footer>`;
}
