import './catalog.css';
import { experimentCategories, experiments, type Experiment, type ExperimentCategory } from './models';

export function renderHome(root: HTMLElement) {
  root.innerHTML = `
    <section class="library-intro" aria-labelledby="library-title">
      <h1 id="library-title" tabindex="-1">初高中物理实验</h1>
      <p>按章节选择模型，调整参数，观察变化。</p>
    </section>
    <div class="library-heading"><h2>实验目录</h2><span>${experimentCategories.length} 个目录 · ${experiments.length} 个模型</span></div>
    ${categoryNavigation()}
    <div class="library-heading"><h2>全部实验</h2><span>也可以直接进入模型</span></div>
    ${experimentCategories.map(category => {
      const models = experiments.filter(model => model.category === category.name);
      if (!models.length) return '';
      return `<section class="model-category" aria-label="${category.name}实验"><div class="category-section-heading"><h2>${category.name}</h2><a href="#/category/${category.id}" aria-label="查看${category.name}全部模型">查看本目录</a></div>${modelCards(models)}</section>`;
    }).join('')}
    <footer class="library-footer">联网完成离线准备后，实验目录和模型均可离线使用。</footer>`;
}

export function renderCategory(root: HTMLElement, category: ExperimentCategory) {
  const models = experiments.filter(model => model.category === category.name);
  root.innerHTML = `
    <nav class="experiment-breadcrumb" aria-label="当前位置"><a href="#/">实验目录</a><span aria-hidden="true">/</span><span>${category.name}</span></nav>
    <section class="library-intro chapter-intro"><h1 id="category-title" tabindex="-1">${category.name}</h1><p>${category.description}</p></section>
    ${categoryNavigation(category.id)}
    <section class="chapter-models" aria-label="${category.name}模型">
      <div class="library-heading"><h2>本目录模型</h2><span>${models.length} 个模型</span></div>
      ${models.length ? modelCards(models) : '<div class="chapter-empty"><h2>本目录暂未添加模型</h2><p>之后新增的相关实验会显示在这里。</p><a class="model-entry" href="#/">返回实验目录</a></div>'}
    </section>
    <footer class="library-footer">联网完成离线准备后，章节目录和模型均可离线使用。</footer>`;
}

function categoryNavigation(active?: string) {
  return `<nav class="category-nav" aria-label="章节目录">${experimentCategories.map(category => {
    const count = experiments.filter(model => model.category === category.name).length;
    return `<a class="category-entry" href="#/category/${category.id}" aria-label="查看${category.name}目录" ${active === category.id ? 'aria-current="page"' : ''}><strong>${category.name}</strong><span>${count ? `${count} 个模型` : '暂无模型'}</span></a>`;
  }).join('')}</nav>`;
}

function modelCards(models: Experiment[]) {
  return `<div class="model-grid">${models.map(model => `<article class="model-card">
    ${model.preview ? `<img class="model-preview" src="${import.meta.env.BASE_URL}${model.preview}" alt="${model.name}示意图" width="400" height="220"/>` : ''}
    <div class="model-card-content"><h3>${model.name}</h3><p>${model.description}</p><a class="model-entry" href="#/experiment/${model.id}" aria-label="进入${model.name}实验">进入实验</a></div>
  </article>`).join('')}</div>`;
}
