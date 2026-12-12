# ✦ Winsome Kitten · 玻璃糖果盒

一份可以直接丢进 `winsomekit.github.io` 仓库的静态博客：华丽可爱、三种材质主题、明暗自适应、全文搜索、独立文章文件、常驻音乐播放器、Live2D shizuku、点击烟花、TeX 与自由评论。

## 一、部署（3 分钟）

1. 新建公开仓库 **`winsomekit.github.io`**，把本目录所有文件放进去（保持目录结构）。
2. Settings → Pages → Build and deployment → **Deploy from a branch** → `main` / `/root`。
3. 打开 `https://winsomekit.github.io`。

不需要 Jekyll、不需要 npm build、没有构建产物，全部是浏览器端渲染。

## 二、发新文章（最简单的一步）

在 `blogs/` 里新建一个 `.md` 文件（文件名就是 URL 里的 slug，建议英文/拼音）：

```markdown
---
title: 今天捡到一句话
date: 2026-12-20
tags: [随笔, 光]
excerpt: 关于午后的光。
---

正文用 Markdown，行内公式 $E=mc^2$，块级公式：

$$
\int_0^1 x^2 dx = \frac13
$$
```

可选字段：`cover`（封面图路径）、`description`（同 excerpt）。`tags` 也支持 YAML 列表写法。

push 之后会发生两件事：

- `.github/workflows/build-index.yml` 自动运行 `scripts/build_index.py`，重建 `blogs/index.json`（含标题、日期、标签、摘要、字数、正文纯文本，供搜索/索引/统计使用）；
- 即使忘了跑 Actions，前端也会用 GitHub Contents API 兜底发现 `blogs/` 下的新 `.md` 并解析 frontmatter。

想本地预览索引：`python3 scripts/build_index.py`。**每篇一个文件，绝不塞进一个大文件。**

## 三、音乐

把 mp3 放进 `assets/music/`，然后在 `assets/js/config.js` 的 `playlist` 里加一项：

```js
{ title: '很长很长的歌名也不会被截断', artist: '谁', src: 'assets/music/xxx.mp3', color: '#ffb6d9' }
```

仓库里自带几首轻音乐盒风格的演示曲；`config.js` 当前指向 `assets/music/demo1.mp3`（包内附了一首占位演示曲，换成你自己的同名文件即可）。

播放器按钮：⏮ 上一首 / ▶ 播放暂停 / ⏭ 下一首 / 🔁 循环（列表循环 → 单曲循环 → 不循环）/ 🔀 随机 / 播放列表。

**这次修掉的播放问题**

| 问题 | 修法 |
| --- | --- |
| 播放器过窄、歌名显示不全 | 桌面 300px 靠左、移动端右边界左收 140px（右下角留给 shizuku）、曲名自动换行 + 完整 tooltip、播放列表每行完整显示 |
| 点进 blog 音乐就停 | 全站改成 hash 路由的 SPA，换页只替换 `#view`；`<audio>` 和播放器 DOM 在 `index.html` 里常驻，永不重建 |
| 多个文件切换不了 | 播放列表用统一 `idx` 管理，`load(i)` 唯一改 `src` 的入口；列表项、上一首/下一首、`ended`、错误跳首都走同一套逻辑 |
| 没有循环 / 随机 | 循环三态 + 随机开关，播完自动续播（不循环时到末尾才停） |

## 四、评论（其他人自由留言）

1. 仓库 Settings → 打开 **Discussions**；安装 [giscus app](https://github.com/apps/giscus)。
2. 到 [giscus.app/zh-CN](https://giscus.app/zh-CN) 填入 `winsomekit/winsomekit.github.io`，复制生成的 `data-repo-id` 与 `data-category-id`。
3. 填进 `assets/js/config.js` 的 `giscus` 配置。

评论存放在 GitHub Discussions，访客用 GitHub 账号登录即可发言。因为用的是 hash 路由，评论映射采用 `data-mapping="specific"` + 每篇独立的 `blog:<slug>` term，不会串帖。

## 五、主题与外观

- 顶栏**主题刷子**按钮（刷子 + 星光图标）：亚克力磨砂 → iOS 液态玻璃 → Material Design 3 循环；侧栏也能直接选。液态玻璃用较低的面板不透明度（浅色 0.16 / 深色 0.18）与适度模糊，让背景光斑明显透出来。
- 顶栏太阳按钮：跟随系统 → 白天 → 深色 循环；侧栏同样可直选。选择存 localStorage。
- 顶栏严格一行，导航全部移到可展开式左侧栏（☰ 按钮、遮罩点击、ESC、**右滑展开 / 左滑收起**）。
- 侧栏顶部有头像（`assets/img/avatar.svg`，可直接替换）与名字 Winsome Kitten。
- 点击任意位置，**只在该点击点**绽放一次短暂烟花（约半秒散尽，没有升空火箭或别处连锁爆炸）。
- **自定义背景图（仓库配，放入图片启用）**：PC 与手机各一张。把横版图命名为 `bg-pc.jpg`、竖版图命名为 `bg-mobile.jpg` 放进 `assets/img/`，push 后所有访客自动看到，**不用改任何代码**；现在仓库里已经放了这两张示例图，直接替换同名文件就是你的图。只放一张时另一端自动借用；两张都删掉就回到自带渐变光斑。
  - 也支持 `.webp / .png / .jpeg / .avif`，以及 `background.jpg` 等备用名；`assets/js/config.js` 的 `background.pc` / `background.mobile` 里 `candidates` 可增删探测文件名，`image` 填具体路径或 https 链接直接启用、填 `'none'` 强制关闭。
  - 其它可调：`breakpoint`（默认 720px，小于此宽度用手机图）、`position` / `size` / `blur` 调位置、缩放和轻微模糊；`veil` 是柔纱浓度（0~1，浅色叠白、深色叠暗，保证文字可读）。
  - **动态取色**：站点三个强调色（`--accent` / `--accent2` / `--accent3`）从「当前正在显示的那张图」自动提取主色相生成，PC 与手机可以给出不同的配色；取色只统计 `background-size:cover` 裁切后真正可见的那一块，所以判断依据就是访客看到的画面；明暗切换会重算亮度，取色失败静默回到默认粉蓝绿（`assets/js/palette.js`）。
  - **液态玻璃文字自适应**：取色时同时算可见区域的平均感知亮度——**背景暗就白字、反之黑字**（`--glass-ink` / `--glass-soft` / `--glass-faint`），并配同向描边光晕（暗背景黑晕、亮背景白晕）、亮/暗两套面板折射色，保证任意壁纸上文字都对比鲜明；强调色也跟着抬亮或压深。
  - **MD3 卡片跟着壁纸变色（Monet）**：Material 3 主题下，`palette.js` 用壁纸主色相 + 平均亮度/饱和度生成一整套明显带色的 tonal 容器色阶（`--md3-card` / `-2` / `-3`、描边、分隔线、卡内文字、阴影与双色淡彩高光）。彩度 40~60%，卡片、统计小卡、索引项、目录按 elevation 依次加深/换色相，一眼就能看出配色来自壁纸；换背景图、跨断点换 PC/手机图、切明暗都会即时重算，卡片有 0.7s 平滑过渡。**MD3 只「取」壁纸的色、不直接露出壁纸**：全屏背景也换成同色系 tonal 面，卡片外的章节标题因此始终清晰。其它两个主题完全不受影响（想让 MD3 也显示壁纸，删掉 `base.css` 里 `body.has-bg .bg-image{opacity:0}` 那行即可）。
  - **临时换图**（只在你这台设备可见）：左侧栏「背景图」里填图片链接或 `assets/img/xxx.jpg` 点「应用链接」，或点「选本地图片」直接挑一张（自动压到 1920px 存浏览器本地）；「恢复默认」清除。
- **三套卡片的材质差异**：亚克力磨砂的卡片盖 8px 微模糊（只把背后的图糊一点点），液态玻璃的卡片比面板更透（0.1 不透明度 + 折射高光），Material 3 的卡片用不透明 tonal 面直接完整覆盖、不做任何模糊，且颜色从背景图动态取色（见上）。顶栏/侧栏/播放器不参与这套变化。
- **回弹手感**：卡片、索引项、搜索结果与上下篇按下微缩、松手 Q 弹一下再跳页（约 150ms）；滚动触底时主视图有一次橡皮筋式回弹。文章页还有独立的返回顶部按钮。
- **返回顶部**：仅在文章页、向下滚动超过 280px 后，右侧浮出圆形玻璃按钮；点击平滑滚回顶部，位置避开 shizuku 与音乐播放器。
- 右下角是 `live2d-widget` 的 **shizuku** 模型：尺寸已调小，**动作音效已全部去掉**（模型自带的 15 个 `sound` 字段与 `snd/` 音频文件均未保留），只留可交互台词。画布整体右下平移 `translate(12px,34px)`，让**人物本体**（而非带透明留白的画布边框）精确对齐视口右下角，约留 7~8px 边距；越出去的只有透明像素。播放器已向左收窄、展开时也不再淡化她，右下角整块留给她落位。模型资源完整放在 `assets/live2d/`，离线也能显示。

## 六、其他可改的地方

`assets/js/config.js` 一站式配置：站点名/头像/简介、导航、一言 API（hitokoto，分类与备用句）、giscus、Live2D CDN、播放列表、GitHub API 兜底开关。

- 一言：hitokoto v1 语句接口（主站 + 国际站依次尝试），取 `hitokoto / from / from_who`，都失败时用内置备用句。
- TeX：KaTeX 0.16，`$...$` 与 `$$...$$`，渲染前先把公式抽出来，避免被 Markdown 的下划线/星号破坏。
- Markdown：marked 12 + highlight.js 代码高亮，自动生成二级/三级标题目录。
- marked / KaTeX（含字体）/ highlight.js 放在 `assets/vendor/`，shizuku 模型放在 `assets/live2d/`，全部本地化，CDN 挂了博客照样能读。
- 统计区：文章数、累计字数、标签数、建站天数、最近更新、按月/标签/字数分布，全部来自 `blogs/index.json`。

## 目录

```
index.html                     单页外壳（顶栏/侧栏/常驻播放器/烟花画布）
assets/css/base.css            色彩、明暗、三套材质变量
assets/css/app.css             布局与组件
assets/js/config.js            ★ 你要改的配置都在这
assets/js/app.js               路由、索引、搜索、主题、一言、评论、统计、背景图、回弹
assets/js/palette.js           从背景图提取动态强调色 + MD3 tonal 卡片色阶
assets/js/music.js             常驻播放器
assets/js/fireworks.js         点击烟花
assets/js/live2d.js            shizuku 看板娘
assets/img/avatar.svg          头像
assets/img/bg-pc.png           ★ PC 背景图（替换同名文件即换成自己的）
assets/img/bg-mobile.jpeg      ★ 手机背景图
assets/vendor/                 本地 marked / KaTeX / highlight.js（含字体）
assets/live2d/                 无音效、完整本地化的 shizuku 模型
assets/music/*.mp3             演示音频
blogs/*.md                     ★ 每篇文章一个文件
blogs/index.json               自动生成的索引（勿手改）
scripts/build_index.py         索引生成脚本
.github/workflows/build-index.yml   push 后自动更新索引
```
