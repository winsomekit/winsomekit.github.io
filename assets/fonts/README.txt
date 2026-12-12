把自定义字体文件（.ttf / .otf / .woff2 / .woff）放进这个文件夹，
然后在 assets/js/config.js 里填：

  font: { file: '你的字体.ttf', family: 'WinsomeFont', files: [] }

留空 file 则使用系统默认字体。
多字重示例：
  font: { family: 'WinsomeFont', files: [
    { file: 'MyFont-Regular.ttf', weight: 400 },
    { file: 'MyFont-Bold.ttf',    weight: 700 }
  ] }
