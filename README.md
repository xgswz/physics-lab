# 物理实验室

面向平板的高中物理模拟网页，现有平抛运动、小球落在弹簧上和外力与曲线运动三个模型。

在线网站：https://xgswz.github.io/physics-lab/ 。首页展示实验目录，点击模型卡片进入实验；顶部“实验目录”或站名可返回首页。

平抛模型直达网址：https://xgswz.github.io/physics-lab/#/experiment/projectile 。目录与模型都支持离线使用。

弹簧模型直达网址：https://xgswz.github.io/physics-lab/#/experiment/spring-drop 。

## 外力与曲线运动

入口：https://xgswz.github.io/physics-lab/#/experiment/constant-force 。

- 小球质量固定为 1 kg，初速度水平向右；只受一个可调外力，不另加重力或阻力。
- 初速度 0–20 m/s（步长 0.5），外力大小 0–20 N（步长 0.5），外力方向 0–360°（步长 1）。默认 5 m/s、2 N、90°。
- 外力大小和方向可在运动中实时修改；位置、速度、时间和已走过的轨迹连续保留。外力为零时沿当前速度匀速运动。
- 修改初速度会暂停并从起点重新实验。支持向右、向上、向左、向下快捷方向、暂停、继续、慢放、重置和恢复默认。
- 每次观察 20 秒；显示已经走过的轨迹、当前速度方向和外力方向，以及位置、速率、加速度。箭头仅表示方向。
- 横纵坐标使用相同比例，视野自动容纳完整轨迹；首次完整缓存后支持离线使用。

计算实现位于 `src/models/constant-force.ts`。每段外力不变的时间内使用精确公式 `r₁ = r₀ + v₀ Δt + ½(F/m)Δt²`、`v₁ = v₀ + (F/m)Δt`，改变外力时衔接已有状态，不重新计算先前轨迹。

## 小球落在弹簧上

- 竖直弹簧下端固定，小球从上方由静止释放，演示至首次最大压缩。
- 可调质量 1–10 kg、高度 0–1 m、劲度系数 10–300 N/m；默认 1 kg、0.5 m、100 N/m。
- 理想弹簧假定足够长，不发生压并；忽略弹簧质量与空气阻力，g = 9.8 m/s²。示意图按当前参数自动缩放，比较压缩量时以数值为准。
- 显示重力、弹力、合力、速度、加速度、压缩量，以及牛顿第二定律等式。默认慢放 0.25×。
- 可直接跳到刚接触、弹力等于重力、最大压缩三个时刻。弹力等于重力时速度最大；最大压缩时速度为零但加速度向上。
- 动画在最大压缩时暂停，便于教学；这不表示小球此后保持静止。反弹阶段尚未纳入本次范围。

计算实现位于 `src/models/spring-drop.ts`，使用分段解析解而非逐帧数值积分。令接触后的压缩量 x 向下为正，则 `m a = m g - k x`，初始接触速度为 `sqrt(2 g h)`；通过独立精确参考值和能量守恒检验。

## 平抛运动功能

- 水平初速度 0–30 m/s（步长 0.5）；抛出高度 1–50 m（步长 1）。
- 固定 g = 9.8 m/s²，忽略空气阻力，使用解析公式计算。
- 当前轨迹、上一组参数的轨迹对比，两轴采用相同的米/像素比例。
- 水平匀速与竖直自由落体的投影分解，可开关。
- 开始、暂停、继续、慢放、拖动进度、重置与恢复默认。
- 自适应平板横屏、竖屏；首次在线缓存完成后支持离线打开。

## 在电脑上预览

已附构建产物 `dist/`。电脑安装 Node.js 24 后，双击 `启动预览.cmd`，按提示在浏览器中打开地址即可。预览期间保持终端窗口开启，无需重新安装开发依赖。

如果修改源码，需要重新构建。首次打开终端，进入本目录后运行：

```sh
npm ci
npm run build
npm run preview
```

打开终端显示的 Local 地址。生产预览才包含离线功能；`npm run dev` 用于开发。

不能通过直接双击 `dist/index.html` 验证离线网页；需要通过 HTTP 本地预览或 HTTPS 网站打开。

## 免费发布到 GitHub Pages

项目已附 `.github/workflows/deploy.yml`，无需购买域名或租服务器。

1. 登录 GitHub，新建一个公开仓库，例如 `physics-lab`。
2. 把本目录里的源码上传到仓库根目录，包括 `.github` 文件夹和 `package-lock.json`；不要上传 `node_modules`。
3. 仓库的 Settings → Pages → Build and deployment → Source 选择 GitHub Actions。
4. 打开 Actions → Publish physics lab，选择 Run workflow；也可以在完成设置后提交一次代码触发。
5. 构建和发布完成后，在 Pages 页面打开它提供的 HTTPS 网址。通常格式为 `https://你的用户名.github.io/physics-lab/`。
6. 在实际使用的大陆网络与 iPad 上验证访问。免费托管不保证你的网络一定能顺畅访问，可保留相同源码和构建产物迁移到其他静态托管。

官方说明：https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages

## 在 iPad 上离线使用

1. 用 Safari 联网打开已发布的 HTTPS 网址。
2. 等待页面顶部显示“离线已就绪”。
3. 建议通过 Safari 的分享菜单“添加到主屏幕”，再从图标打开一次，确认离线状态。
4. 关闭网页，断网后重新打开，确认模型能运行。

离线资源存在于当前浏览器/网页应用的存储中。清理网站数据、系统回收缓存后，需要重新联网。新增模型和更新也需联网下载。页面有新版本时会提示，在“使用说明”中主动更新，避免实验中途重载。

## 增加模型

在 `src/models/` 中新增模型计算和界面模块，然后在 `src/models/index.ts` 注册：

```ts
{
  id: 'pendulum',
  name: '单摆',
  category: '力学',
  description: '描述这个实验可以观察什么。',
  preview: 'pendulum-preview.svg', // 可选；预览图放在 public/ 中
  mount: mountPendulum
}
```

`mount(root)` 返回清理函数，负责释放动画和全局事件。注册后模型会自动显示在网站首页对应分类中，并获得 `#/experiment/<id>` 独立链接。模型独立实现自己的参数与演示，共用实验选择、帮助入口和离线缓存。当前构建会缓存所有已打包资源；模型很多时可再改为按需下载。

## 验证

```sh
npm test
npm run build
npm run test:browser
```

浏览器测试默认使用 Windows 本机 Edge。其他电脑可先运行 `npx playwright install chromium`，再移除 `playwright.config.ts` 中的 `channel: 'msedge'`。测试截图位于 `screenshots/`。

真正的 iPad Safari、添加到主屏幕后关闭重开，以及中国大陆网络访问需要在实际设备上复核。
