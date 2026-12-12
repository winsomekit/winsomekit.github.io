---
title: 星屑、傅里叶，和一点点 TeX
date: 2026-12-03
tags: [数学, TeX, 随笔]
excerpt: 博客内容支持 KaTeX：行内公式、块级公式、矩阵与对齐环境都能好好地排出来。
---

# 星屑散步时想起的公式

昨晚窗外有很薄的一层云，光是散的。忽然想起傅里叶变换其实也是在说：看起来乱七八糟的东西，可以拆成很多干净的圆。

## 行内与块级

行内写法 `$f(x) = \sin x + \frac{1}{2}\cos 2x$`，块级写法用 `$$ ... $$`：

$$
\hat{f}(\xi) = \int_{-\infty}^{\infty} f(x)\,e^{-2\pi i x\xi}\,dx
$$

## 对齐环境

$$
\begin{aligned}
\sum_{n=1}^{\infty} \frac{1}{n^2} &= \frac{\pi^2}{6} \\
\int_0^1 x^2\,dx &= \frac{1}{3} \\
\nabla \cdot \mathbf{E} &= \frac{\rho}{\varepsilon_0}
\end{aligned}
$$

## 矩阵与好看的符号

$$
\mathbf{A} = \begin{pmatrix}
\cos\theta & -\sin\theta \\
\sin\theta & \cos\theta
\end{pmatrix},
\qquad
\ket{\psi} = \alpha\ket{0} + \beta\ket{1}
$$

再放一个我很喜欢的小式子，高斯积分：

$$
\oint_{\partial \Omega} \omega = \int_{\Omega} d\omega,
\quad \left|\int_a^b f(x)\,dx\right| \le \int_a^b |f(x)|\,dx
$$

> 数学排版好看的时候，连草稿都显得温柔了一点。

写作提示：在 `.md` 里直接用 `$...$` 和 `$$...$$` 就行，渲染前会把公式抽出来交给 KaTeX，不会被 Markdown 的下划线和星号弄坏。比如 $x_1 * x_2 \neq x^{**}$ 也能正常显示 🐾
