---
title: 关于亚克力、液态玻璃与 Material 3 的一点笔记
date: 2026-12-08
tags: [设计, CSS, 笔记]
excerpt: 三种材质其实是三套不同的「光怎么穿过界面」的想象，用 CSS 变量切换比重写样式舒服得多。
---

# 三种材质，三种光的脾气

做这个站的时候，我不想写三套 CSS，只想写**一套变量**。

## 核心思路

把所有材质差异收敛到几个自定义属性上：

| 变量 | 亚克力磨砂 | 液态玻璃 | Material 3 |
| --- | --- | --- | --- |
| `--blur` | 18px | 30px | 0px |
| `--sat` | 155% | 190% | 100% |
| `--r` | 18px | 24px | 14px |
| `--surface` | 半透明白 | 更透 + 折射高光 | 不透明 tonal 面 |

切换时只要改 `html[data-theme]`：

```css
:root[data-theme="glass"]{
  --blur:30px;
  --sat:190%;
  --surface:rgba(255,255,255,.46);
  --border:rgba(255,255,255,.85);
}
.panel{
  background:var(--surface);
  backdrop-filter:blur(var(--blur)) saturate(var(--sat));
  border:1px solid var(--border);
}
```

## 明暗跟随系统

`data-mode="auto"` 时用 `@media (prefers-color-scheme: dark)` 覆盖一遍深色变量；手动 `light` / `dark` 则直接作用在 `:root[data-mode=...]` 上。两种状态都存在 localStorage，刷新不会跳。

> 小坑：`color-scheme` 最好一起设置，否则表单控件和滚动条会突然变成另一个时代的样式。

## 液态玻璃的「折射感」

单纯 `backdrop-filter` 会有点平。我叠了一层对角线渐变高光，再用 `inset` 阴影描一圈内边缘：

```css
--hi:linear-gradient(120deg,
  rgba(255,255,255,.75),
  rgba(255,190,235,.18) 40%,
  rgba(160,200,255,.2) 70%,
  rgba(255,255,255,0));
box-shadow:0 20px 60px rgba(160,110,190,.22),
           inset 0 1px 1px rgba(255,255,255,.9);
```

## Material 3 的克制

M3 那套更在意 **tonal surface** 与 elevation，而不是透明。所以把模糊关掉、圆角收小、阴影改成两级，颜色靠 `--accent` 派生。切换过去会有种「玻璃突然变成磨砂塑料片」的感觉，很有意思。

---

下次想试试把点击烟花也做成材质相关的：玻璃主题下粒子带折射，M3 下变成小圆点 ripple 🎆
