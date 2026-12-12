/* ============================================================
 *  Winsome Kitten · 站点配置（只改这个文件就能定制大部分内容）
 * ============================================================ */
window.SITE = {
  owner: 'winsomekit',
  repo: 'winsomekit/winsomekit.github.io',
  name: 'Winsome Kitten',
  handle: '@winsomekit',
  tagline: '一只小猫的玻璃糖果盒 · 写点可爱又认真的东西',
  since: '2026-12-01',
  avatar: 'assets/img/avatar.svg',

  // ★ 自定义字体：把 .ttf / .otf / .woff2 放进 assets/fonts/ 后填文件名即可
  //   file 留空 = 用系统字体；也可填完整 https 链接
  //   多字重可用 files: [{ file:'MyFont-Regular.ttf', weight:400 }, { file:'MyFont-Bold.ttf', weight:700 }]
  font: {
    file: '',
    family: 'WinsomeFont',
    files: []
  },

  // 忘跑 Actions 时，用 GitHub API 自动发现 blogs/ 里新加的 .md（公开仓库可用）
  githubFallback: true,

  // ★ 站点背景图：PC 与手机各一张，把图片放进 assets/img/ 即自动启用（两端独立探测）
  //   PC 用横版 bg-pc.*，手机用竖版 bg-mobile.*；只放一张时另一端自动借用
  //   每组的 image 可填：'auto' / 空 = 探测下方候选；具体路径或 https 链接 = 直接启用；'none' = 关闭
  //   强调色会从「当前正在显示的那张图」里自动提取，换设备/换图即换色
  //   侧栏「背景图」还能临时换图（存浏览器本地，不影响其他访客）
  background: {
    pc: {
      image: 'auto',
      candidates: [
        'assets/img/bg-pc.webp', 'assets/img/bg-pc.jpg', 'assets/img/bg-pc.png',
        'assets/img/bg-pc.jpeg', 'assets/img/bg-pc.avif',
        'assets/img/background.webp', 'assets/img/background.jpg', 'assets/img/background.png'
      ]
    },
    mobile: {
      image: 'auto',
      candidates: [
        'assets/img/bg-mobile.webp', 'assets/img/bg-mobile.jpg', 'assets/img/bg-mobile.png',
        'assets/img/bg-mobile.jpeg', 'assets/img/bg-mobile.avif'
      ]
    },
    breakpoint: 720,           // 小于此宽度使用手机图
    position: 'center',        // center / top / bottom / 50% 30%
    size: 'cover',             // cover / contain / 100% 100%
    blur: 0,                   // 轻微模糊像素数，0 为清晰
    veil: 0.1                 // 蒙一层柔纱保证文字可读，0~1
  },

  // 评论（giscus）：到 https://giscus.app/zh-CN 填仓库名后拿到两个 ID
  giscus: {
    repo: 'winsomekit/winsomekit.github.io',
    repoId: 'R_kgDOWNt6_g',
    category: 'Announcements',
    categoryId: 'DIC_kwDOWNt6_s4DNQZL',
    lang: 'zh-CN'
  },

  // 一言：hitokoto v1，c 为分类（a 动画 b 漫画 c 游戏 d 文学 i 诗词）
  hitokoto: {
    // 多个接口按顺序尝试，全部失败时用内置备用句（离线也有话说）
    urls: [
      'https://v1.hitokoto.cn/?c=a&c=b&c=c&c=d&c=i&encode=json&max_length=50',
      'https://international.v1.hitokoto.cn/?c=a&c=c&encode=json&max_length=50'
    ],
    fallback: [
      { hitokoto: '今天也要做一只毛茸茸、亮晶晶的小猫。', from: 'Winsome Kitten' },
      { hitokoto: '把喜欢的东西，认真地放进玻璃罐里收好。', from: '小猫的手账' }
    ]
  },

  // Live2D 看板娘：shizuku，右下角
  live2d: {
    enable: true,
    lib: 'https://cdn.jsdelivr.net/npm/live2d-widget@3.1.4/lib/L2Dwidget.min.js',
    fallbackLib: 'https://fastly.jsdelivr.net/npm/live2d-widget@3.1.4/lib/L2Dwidget.min.js',
    // 完整本地模型：已移除 15 个动作音效字段与 snd/ 音效文件，彻底静音且离线可用
    model: 'assets/live2d/shizuku.model.json'
  },

  // 音乐播放列表：把自己的 mp3 放进 assets/music/ 后照着加一行即可
  // title 可以很长，播放器会自动完整显示（不再被截断）
  playlist: [
    { title: '瞬间的永恒', artist: '赵海洋', src: 'assets/music/demo1.mp3', color: '#c9b6ff' }
  ],

  nav: [
    { label: '首页', icon: '🏠', href: '#/' },
    { label: '文章索引', icon: '📚', href: '#/index' },
    { label: '标签', icon: '🏷️', href: '#/tags' },
    { label: '统计区', icon: '📊', href: '#/stats' },
    { label: '关于小猫', icon: '🐾', href: '#/about' }
  ]
};
