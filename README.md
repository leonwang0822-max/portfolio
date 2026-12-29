# leonw.dev — Personal Portfolio

[English](#english) · [简体中文](#简体中文)

Live site: **[https://leonw.dev](https://leonw.dev)**

---

## English

Personal portfolio and interactive 3D web experience for **LeonW** (`@RealLeonW`) — developer, Roblox game creator, and music producer. Built with vanilla HTML, CSS, ES modules, and Three.js with no build step required, deployed on Vercel.

### Features

- **Interactive 3D Glass Hero (`js/scene.js`)** — Full-screen Three.js WebGL canvas featuring custom glass refraction shaders, Meshopt-compressed `.glb` models, a scroll-driven warp starburst tunnel, click-triggered sticker confetti, pixel dot-matrix veil, and a pixelated cursor trail.
- **Swarm Build Intro (`js/swarm.js`)** — Multi-agent page-building animation that plays on first visit (automatically skipped on reload and respects `prefers-reduced-motion`; add `?animation` to replay).
- **Dark & Light Themes (`js/main.js`, `css/style.css`)** — Synchronized UI and WebGL shader palettes with persisted theme selection and a live China Standard Time (`GMT+8`) clock.
- **Donation Page & Serverless Proxy (`donate.html`, `api/donate.js`, `js/donation-thanks.js`)** — Multi-currency donation page backed by a Vercel serverless proxy, paired with a full-screen liquid-ripple thank-you overlay (`?donation=thanks`).
- **Offline Asset Caching (`sw.js`)** — Service Worker caching for fonts, 3D models, icons, and vendored Three.js modules for fast repeat loads.
- **Stream Giveaway Guide (`stream/robux.html`)** — Standalone instructions and FAQ page for stream viewers.

### Project Structure

```text
.
├── index.html              # Main portfolio page
├── donate.html             # Multi-currency donation page
├── api/
│   └── donate.js           # Vercel serverless proxy for /donate/*
├── css/
│   └── style.css           # Layout, themes, and responsive styling
├── js/
│   ├── main.js             # Theme toggle, GMT+8 clock, reveals, scroll sync
│   ├── scene.js            # Three.js WebGL glass hero & effects
│   ├── swarm.js            # First-visit multi-agent build animation
│   └── donation-thanks.js  # Full-screen thank-you ripple overlay
├── assets/
│   ├── brand/              # Icons, avatars, favicons
│   ├── fonts/              # WOFF2 web fonts
│   ├── model/              # Meshopt-compressed .glb 3D models
│   └── stickers/           # Confetti sticker textures
├── vendor/                 # Vendored Three.js, GLTFLoader, MeshoptDecoder
├── utils/                  # BufferGeometryUtils helper
├── stream/
│   └── robux.html          # Stream giveaway walkthrough & FAQ
├── sw.js                   # Service Worker asset caching
└── vercel.json             # Clean URLs, rewrites, and cache headers
```

### Local Development

No build tools or package installation are required — serve the root directory with any static HTTP server:

```bash
npx serve .
# or
python -m http.server 4173
```

Then open `http://localhost:4173`.

### Deployment (Vercel)

Deploy directly from this repository on Vercel (Framework Preset: **Other**, no build command needed).

If you use the `/donate` backend proxy (`api/donate.js`), configure these optional environment variables in your Vercel project settings:

| Variable | Description |
| --- | --- |
| `DONATE_BACKEND_URL` | Upstream payment/donation backend base URL |
| `DONATE_BACKEND_SECRET` | Shared secret header (`x-donate-secret`) forwarded to the upstream backend |

### Links

- Website: [leonw.dev](https://leonw.dev)
- X (Twitter): [@realleonw](https://x.com/realleonw)
- GitHub: [@leonwang0822-max](https://github.com/leonwang0822-max)
- Email: [leonw@leonw.dev](mailto:leonw@leonw.dev)

---

## 简体中文

**LeonW**（`@RealLeonW`）的个人作品集与交互式 3D 网页站点——开发者、Roblox 游戏创作者与音乐制作人。项目采用纯原生 HTML / CSS / ES Modules + Three.js 编写，无需任何构建打包步骤，直接部署在 Vercel。

### 核心特性

- **交互式 3D 玻璃主视觉（`js/scene.js`）**：基于 Three.js WebGL 的全屏实时场景，包含自定义玻璃折射着色器、Meshopt 压缩的 `.glb` 3D 模型、随滚动推进的星芒隧道、点击贴纸彩带喷发、像素点阵幕布与像素鼠标拖尾。
- **多智能体构建入场动画（`js/swarm.js`）**：首次访问时播放模拟多 Agent 协同搭建页面的入场动画（刷新自动跳过并遵循系统减弱动态效果设置；URL 添加 `?animation` 可重新播放）。
- **深色 / 浅色主题与实时时钟（`js/main.js`、`css/style.css`）**：界面与 WebGL 着色器配色同步切换并持久化保存，内置中国标准时间（`GMT+8`）实时时钟。
- **赞赏页面与无服务器代理（`donate.html`、`api/donate.js`、`js/donation-thanks.js`）**：多币种赞赏页面搭配 Vercel Serverless 代理接口，以及全屏水波纹致谢动效（`?donation=thanks`）。
- **静态资源离线缓存（`sw.js`）**：通过 Service Worker 缓存字体、3D 模型、图标与内置 Three.js 模块，提升二次访问加载速度。
- **直播抽奖指南页（`stream/robux.html`）**：面向直播观众的独立引导与常见问题页面。

### 目录结构

```text
.
├── index.html              # 作品集主页
├── donate.html             # 多币种赞赏页面
├── api/
│   └── donate.js           # /donate/* 的 Vercel Serverless 代理
├── css/
│   └── style.css           # 页面布局、主题配色与响应式样式
├── js/
│   ├── main.js             # 主题切换、GMT+8 时钟、动效与滚动同步
│   ├── scene.js            # Three.js WebGL 3D 玻璃场景与特效
│   ├── swarm.js            # 首次访问的多 Agent 构建入场动画
│   └── donation-thanks.js  # 赞赏完成全屏水波纹致谢遮罩
├── assets/
│   ├── brand/              # 图标、头像与站点图标
│   ├── fonts/              # WOFF2 字体文件
│   ├── model/              # Meshopt 压缩的 .glb 3D 模型
│   └── stickers/           # 贴纸彩带纹理
├── vendor/                 # 内置 Three.js、GLTFLoader 与 MeshoptDecoder
├── utils/                  # BufferGeometryUtils 工具模块
├── stream/
│   └── robux.html          # 直播 Robux 抽奖指引与 FAQ
├── sw.js                   # Service Worker 资源缓存脚本
└── vercel.json             # 路由重写、Clean URLs 与缓存响应头配置
```

### 本地运行

无需安装依赖或执行构建，直接在根目录启动任意静态文件服务器即可：

```bash
npx serve .
# 或
python -m http.server 4173
```

随后在浏览器访问 `http://localhost:4173`。

### 部署（Vercel）

可直接将本仓库导入 Vercel 部署（Framework Preset 选择 **Other**，无需填写构建命令）。

如需启用 `/donate` 后端代理（`api/donate.js`），请在 Vercel 项目环境变量中配置以下可选项：

| 环境变量 | 说明 |
| --- | --- |
| `DONATE_BACKEND_URL` | 上游支付 / 赞赏后端服务的基础 URL |
| `DONATE_BACKEND_SECRET` | 转发给上游后端的共享密钥请求头（`x-donate-secret`） |

### 相关链接

- 官网：[leonw.dev](https://leonw.dev)
- X (Twitter)：[@realleonw](https://x.com/realleonw)
- GitHub：[@leonwang0822-max](https://github.com/leonwang0822-max)
- 邮箱：[leonw@leonw.dev](mailto:leonw@leonw.dev)
