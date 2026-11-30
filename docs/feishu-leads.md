# 官网咨询接入飞书

访客在官网填写需求。Cloudflare Worker 写入飞书多维表格并取得记录 ID 后，官网显示「需求已提交」。写入失败时，访客可以保留已填内容重试。同一次提交的重试会复用飞书的幂等键。飞书拒绝重复编号时，官网提示访客避免重复填写。

## 准备线索表和飞书应用

新建一张「官网咨询」多维表格，表格仅向跟进人开放。字段名需与下表一致。

| 字段名 | 类型 |
| --- | --- |
| 联系方式 | 文本，可用作首列 |
| 房屋区域、空间方向、当前阶段、核心需求、称呼或预算、来源页面 | 分别创建同名文本字段 |
| 跟进状态 | 单选，配置「待联系」「已联系」「已结案」 |
| 创建时间 | 创建时间，飞书自动填写 |

在[飞书开发者后台](https://open.feishu.cn/app)创建企业自建应用，开通 `base:record:create`（新增记录）权限并发布应用。通过多维表格右上角「⋯ → 更多 → 添加文档应用」添加自建应用，授予可编辑权限。需要管理员审批时，等应用可用后再添加。 [新增记录权限](https://open.feishu.cn/document/server-docs/docs/bitable-v1/app-table-record/create)

为表格配置自动化。在「添加新记录时」且「联系方式」有值时，提醒跟进人查看新线索，通知内容填写记录链接。跟进人在表内更新「跟进状态」。 [飞书自动化配置](https://base.feishu.cn/academy/product-guide/form-auto-notification)

## 部署收单接口

在仓库根目录新建已由 Git 忽略的 `.env.leads.local`，填写应用凭证和表格标识。链接形如 `https://<租户>.feishu.cn/base/<BASE_TOKEN>?table=<TABLE_ID>`。如果表格在知识库中，使用节点信息中的 `obj_token` 作为 `BASE_TOKEN`。 [飞书知识库节点说明](https://open.feishu.cn/document/server-docs/docs/wiki-v2/wiki-overview)

```dotenv
FEISHU_APP_ID=
FEISHU_APP_SECRET=
FEISHU_BASE_TOKEN=
FEISHU_TABLE_ID=
```

从仓库根目录运行以下命令，把凭证作为 Worker Secrets 上传到对应的 Cloudflare 账号。 [Cloudflare Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)

```bash
npx wrangler login
npx wrangler deploy --config "workers/leads/wrangler.jsonc" --secrets-file ".env.leads.local"
```

本项目的收单地址为 `https://leads.yunmengspace.com/api/leads`，已填入 `content/site.json` 的 `leadEndpoint`。使用现有网站发布流程上线。Worker 默认允许 `yunmengspace.com` 和 `www.yunmengspace.com` 提交。需要验收 GitHub Pages 预览时，将预览站的 HTTPS 源加入 `wrangler.jsonc` 的 `ALLOWED_ORIGINS`。源由协议、域名和可选端口构成。

## 验收

运行 `node --test scripts/feishu-leads.test.mjs` 验证接口契约。线上用虚构联系方式提交一条测试记录，确认访客收到成功提示、飞书表格生成一条状态为「待联系」的记录、跟进人收到通知且可更新状态。使用目标访客常用的手机网络再走一遍。

接口异常时可用 `npx wrangler tail --config "workers/leads/wrangler.jsonc"` 查看失败阶段及飞书响应码。
