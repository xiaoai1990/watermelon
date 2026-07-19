# 合成大西瓜 Chrome 扩展

一个完全离线运行的 Manifest V3 Chrome 扩展。点击浏览器工具栏中的扩展图标，会在新标签页打开游戏。

## 本地安装

1. 打开 Chrome，在地址栏输入 `chrome://extensions/`。
2. 打开右上角“开发者模式”。
3. 点击“加载已解压的扩展程序”。
4. 选择当前 `合成大西瓜` 文件夹。
5. 将扩展固定到工具栏，点击图标开始游戏。

## 功能

- 相同水果碰撞合成
- 中英文切换
- 游戏音效及静音设置
- 最高分和偏好设置本地保存
- 桌面与移动尺寸响应式布局
- 无网络请求、无账号、无用户追踪

## 目录

- `manifest.json`：Chrome Manifest V3 清单
- `background.js`：点击工具栏图标后打开游戏
- `game.html`：游戏页面和样式
- `game.js`：游戏逻辑
- `icons/`：扩展图标
- `screenshots/`：商店截图
- `STORE_LISTING.md`：Chrome Web Store 文案
- `PRIVACY.md`：隐私说明

## 打包

在项目目录执行：

```bash
zip -r '合成大西瓜-v1.0.0.zip' manifest.json background.js game.html game.js \
  icons/icon-16.png icons/icon-32.png icons/icon-48.png icons/icon-128.png
```

生成的 ZIP 不包含截图和说明文档，只包含扩展运行所需文件。ZIP 属于构建产物，不纳入 Git 版本控制。
