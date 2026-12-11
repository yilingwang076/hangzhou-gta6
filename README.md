# 杭州版 GTA6 · 互动影游源码

纯原生 HTML / CSS / JavaScript + 零依赖 Node.js 静态服务，解压即可运行与二次开发。

## 一、快速启动

要求本机安装 **Node.js 18+**（[nodejs.org](https://nodejs.org/)）：

- **macOS**：双击 `start-mac.command`（如提示系统拦截，右键 → 打开即可）
- **Windows**：双击 `start-win.bat`
- **命令行**（Mac / Windows / Linux 通用）：
  ```bash
  node server.mjs
  # 或
  npm start
  ```
  启动后在浏览器打开 `http://127.0.0.1:3196/`。如需更换端口：`PORT=8080 node server.mjs`。

> 提示：项目前端是纯静态页面，也可以直接用 VS Code **Live Server** 等任意支持视频 Range 请求的静态服务器托管 `public/` 目录。

## 二、目录结构

```text
hangzhou-gta-source/
├── server.mjs               # 零依赖本地静态服务（自动托管 public/，支持 MP4 进度拖拽）
├── package.json             # 项目元信息与 npm start 脚本
├── start-mac.command        # macOS 一键启动脚本
├── start-win.bat            # Windows 一键启动脚本
├── README.md                # 本说明文档
└── public/
    ├── index.html           # 页面结构（主菜单、HUD、分支选项容器、弹窗）
    ├── game.css             # 全部样式（主菜单、四角 HUD、底部 2×2 分支按钮）
    ├── game.js              # 剧情配置与交互逻辑（视频切换、分支触发、键盘快捷键）
    ├── idle.mp4             # 主菜单西湖动态背景视频
    ├── westlake.png         # 主菜单背景封面图
    ├── logo.png             # 游戏标题 Logo
    ├── player.jpg           # 角色头像
    ├── mission-complete.png # 通关横幅图（MISSION COMPLETE）
    ├── duanqiao.mp4         # 第一幕：杭州断桥
    ├── nailong.mp4          # 第二幕：Nailong 厂
    └── feiji.mp4            # 第三幕：水上飞机
```

## 三、如何修改这个游戏

### 1. 修改视频顺序、增删剧情幕数或改分支文案
全部集中在 **`public/game.js`** 顶部的 `SCENES` 数组：
- 新视频文件直接放进 `public/` 目录（例如 `public/scene4.mp4`），无需改 `server.mjs`；
- 在 `SCENES` 中修改 `src` 路径、调整数组顺序或增删对象；
- **`checkpoints`（片中定格互动点）**：`[{ at: 1.25, branches: [...] }]`，播到 `at` 秒时自动定格画面并弹出任务选项卡，点击任意一项后隐藏选项卡并继续播放本段剩余剧情；
- **片尾自动衔接**：每段播完后不弹尾帧选项，自动播放下一幕；最后一幕播完直接显示 `MISSION COMPLETE` 结算页。

### 2. 控制网页四角 HUD 是否显示（避免与视频自带 HUD 重影）
在 `SCENES` 每一幕中通过 `burnedHud` 字段控制：
- `'full'`：视频本身已内置完整四角 HUD（如 `duanqiao.mp4`、`nailong.mp4`），自动隐藏网页四角 HUD，仅保留右下角「返回主菜单」透明点击热区；
- `'map'`：视频仅内置左下角小地图（如 `feiji.mp4`），仅隐藏网页左下角地图，其余三角由网页 HUD 补齐；
- `'none'`（或不填）：视频无内置 HUD，完整显示网页四角 HUD（数据来自该幕的 `hud` 字段）。

### 3. 如果想改成「不同分支跳转到不同视频」
当前逻辑为：点击当前幕的任意选项都会顺序进入下一幕（`enterScene(sceneIndex + 1)`）。
如需做成真正的多结局分支跳转，可以给每条分支加上目标场景 `id`，例如：
```js
branches: [
  { text: '回 Nailong 厂加班改稿', next: 'nailong' },
  { text: '直接坐水上飞机', next: 'feiji' }
]
```
然后在 `public/game.js` 的 `pickBranch()` 中改为按 `branch.next` 查找对应下标再调用 `enterScene(targetIndex)` 即可。

### 4. 修改主菜单与界面样式
- **主菜单文案、按钮、金钱、底部状态栏**：修改 `public/index.html` 中 `<section id="menu">` 部分；
- **分支按钮字号、大小、配色、位置**：修改 `public/game.css` 中的 `#choice.choice-panel`、`.branch-grid`、`.branch-btn` 样式块。

## 四、默认快捷键

- **主菜单**：`↑ / ↓` 切换按钮，`A` 或 `Enter` 确认，`X` 打开设置
- **剧情播放中**：`Esc` 或 `B` 返回主菜单
- **分支选择时**：鼠标点击，或按 `1` / `2` / `3` / `4`、方向键 + `Enter` 选择；`Esc` 返回主菜单
