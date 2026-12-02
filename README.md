# 云梦空间

云梦空间品牌站：设计师 Gina 的室内软装、柜体与木作设计作品与咨询入口。Web 与手机 H5 共用一套响应式页面。静态生成，无第三方运行依赖。

拟用公司名：**北京云梦空间装修设计有限公司**。目前仅保存在配置中，`companyRegistered` 为 `false` 时不会展示成已登记主体。

## 启动

需要 Node.js 22 或以上，不需要 `npm install`。

```bash
npm run dev      # 本地预览，默认 http://127.0.0.1:4173，修改后刷新浏览器
npm run build    # 生成 dist/ 静态网站
npm run preview  # 只预览不监听文件变化
```

`PORT=其他端口 npm run dev` 可以换端口。

## 检查与测试

| 命令 | 内容 |
| --- | --- |
| `npm run check` | 构建并检查内容、图片、本地链接、主标题、收录设置、站点地图与对比度 |
| `npm run test:dev` | 在隔离副本验证模板修改会反映到预览页面 |
| `npm run test:media` | 视频 Range、HEAD 与无效区间响应 |
| `npm run test:deploy` | 子目录部署前缀、旧地址跳转 |
| `npm run test:seo` | 收录、规范网址与结构化数据 |
| `npm run test:leads` | 飞书收单接口契约与表单开关 |
| `npm run optimize:images` | 为 `public/images/` 中的 JPG 生成 720/1280/1800px 响应式 WebP（需要本机安装 `cwebp`） |
| `npm run check:loops` | 首屏视频编码、时长、循环接缝（需要本机安装 FFmpeg） |

验证 GitHub Pages 子目录发布：`DEPLOY_BASE_PATH=/yunmeng-space npm run check`。

## 页面

统一的暖白画廊风格，顶部吸顶导航包含「看设计」「设计手记」「设计思路」「关于Gina」与「聊聊你家」。

- `/` 首页：首屏先显示封面，再自动播放 12 秒静音循环影像；右下角可暂停。下方依次是品牌陈述、精选设计提案、设计思路、关于设计师、服务内容、常见疑问。
- `/projects/` 与 `/projects/<slug>/`：设计提案列表、方向筛选与详情页，支持大图查看。
- `/journal/` 与 `/journal/<slug>/`：设计手记，输出 `Article` 结构化数据。
- `/modern/sources/`：配图来源与授权说明。旧地址 `/modern/` 跳转回首页。
- 需求窗口：采集联系方式、房屋区域、空间方向与核心需求，带字段内提示与格式校验。提交由 Cloudflare Worker 写入飞书多维表格，确认写入后才显示成功页，部署与表格配置见 [飞书收单](docs/feishu-leads.md)。`leadEndpoint` 留空时表单不开放，只显示联系方式或暂停提示。

## 修改内容

| 文件 | 管理内容 |
| --- | --- |
| `content/site.json` | 名称、设计师介绍、服务、常见疑问、联系方式、收单地址、收录与验证标签 |
| `content/modern.json` | 首页标语、首屏视频与封面、设计思路三栏、素材来源 |
| `content/projects.json` | 设计提案、封面、分类、图集 |
| `content/notes.json` | 设计手记 |
| `public/images/` | 提案与手记使用的图片 |
| `public/media/modern/` | 首屏视频与封面 |
| `src/styles.css`、`src/modern.css` | 全站样式、首页样式 |
| `src/templates.mjs`、`src/modern.mjs` | 页面结构 |
| `src/client.js`、`src/modern.js` | 筛选、需求窗口、下拉选择、首屏视频 |

### 替换一个设计提案

1. 把最终图片放进 `public/images/`，使用英文短文件名，运行 `npm run optimize:images` 生成对应尺寸的 WebP。
2. 编辑 `content/projects.json` 中对应记录，保留 `slug` 可以保持网址不变。
3. 替换 `title`、`summary`、`cover`、`coverAlt`、`facts`、`sections`、`gallery`。
4. 确认是真实项目后，把 `kind` 从 `concept` 改为 `real`，并在 `content/modern.json` 的 `sources` 中准确记录图片来源。使用效果图时仍需标注「效果图」，不得写成实景。
5. `categories` 控制筛选，`featured` 控制是否出现在首页，`published` 控制是否生成。
6. 运行 `npm run check`，刷新页面查看。

新增案例时复制一条记录并更换唯一 `slug`。

**注意：构建会先清空 `dist/` 再生成。** 删除案例或更改 `slug` 后，线上旧网址会失效，需要按需重定向。

### 补充联系方式与社交账号

编辑 `content/site.json` 的 `contact`。空字段不展示，不会生成虚假联系方式。

```json
{
  "wechat": "你的真实微信号",
  "qrImage": "/images/contact/wechat.png",
  "phone": "",
  "xiaohongshuUrl": "",
  "douyinUrl": "",
  "bilibiliUrl": "",
  "weiboUrl": ""
}
```

微信号或二维码填写后出现在需求窗口，并启用页脚微信咨询入口。社交链接填完整的 `https://` 账号主页地址。页脚只显示已填写的渠道，全部为空时整个社媒区不显示。这里填写的内容会公开给所有访问者。图标使用本地内嵌的 Simple Icons 图形，来源与许可记录在 `src/socials.mjs`。

### 更换首屏视频

准备一张高清横向实拍图，需要本机安装 FFmpeg 和 `cwebp`：

```bash
node scripts/prepare-hero.mjs <实拍原图路径> hero
npm run check:loops
```

脚本生成桌面与手机两个静音无缝循环 MP4，以及对应封面，输出到 `public/media/modern/`。在 `content/modern.json` 的 `scenes` 中更新 `alt` 与 `sourceId`。首屏在自动播放受限、视频出错或节省流量模式下保留封面，离开首屏或切到后台会暂停。

## 素材如何交接

一套房子一个文件夹，放进 `materials/`，再告诉我位置。见 [素材说明](materials/README.md)。`materials/` 不参与构建，不会公开，只有整理进 `public/` 的素材才会成为网站资源。

当前站内配图是 Unsplash 的公开摄影素材，仅用于说明设计思路，并非云梦空间的完工项目。作者与授权见 `/modern/sources/`。

## 发布

- 推送到 `main` 后，GitHub Pages 发布 HTML、`robots.txt`、`sitemap.xml`、`ym-mark.svg` 和 `favicon.svg`。其他静态资源由 `https://assets.yunmengspace.com` 从 R2 桶 `yunmengspace-forweb` 提供。
- 发布使用按资源内容生成的版本目录。Actions 校验所有 CDN 文件的 SHA-256、响应类型及独立脚本语法后，再切换页面。旧资源版本保留，便于回滚。本地 `npm run dev` 和 `npm run check` 继续使用本地文件。
- 如仓库配置了 Actions Secrets `R2_ACCESS_KEY_ID`、`R2_SECRET_ACCESS_KEY`，工作流会自动同步资源。用本机上传时，先运行 `npm run check` 和 `node scripts/package-site.mjs <新目录>`，加载本项目的 R2 凭据后运行 `bash scripts/upload-r2.sh <同一目录>`（需要 AWS CLI），再推送更新。
- 页面默认允许搜索引擎收录，`robots.txt` 与 `sitemap.xml` 随构建生成。辅助页（404、来源页、旧地址）保持不收录。
- 咨询收单是独立的 Cloudflare Worker（`workers/leads/`），部署方式见 [飞书收单](docs/feishu-leads.md)。
- 公司登记后，把 `companyRegistered` 设为 `true` 并填写实际全称。

## 设计与实现边界

使用原生 HTML、CSS、JavaScript，字体采用系统字体，不请求外部字体服务。采用静态生成：内容、页面结构与交互分开，修改案例不需要改模板，无需数据库或后台。本地服务只用于预览。
