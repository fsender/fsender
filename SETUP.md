# fsender/fsender — 配置说明

这个仓库是 GitHub Profile README(显示在 <https://github.com/fsender>)。
主页里所有"动态"内容都由 `.github/workflows/deploy.yml` 自动生成,推送到 `output` 分支,README 只负责引用。

## 动态组件

| 组件 | 来源 | 刷新频率 |
|---|---|---|
| 📊 GitHub Stats 横幅 | `scripts/stats-badge.mjs`(官方 GraphQL API) | 每次 workflow 运行 |
| 🎮 米哈游体力徽章 | `scripts/mihoyo-note.mjs`(米游社实时便笺 API) | 每 30 分钟 |

## 启用米哈游体力徽章(一次性)

默认徽章显示"未启用",要看到实时体力需要两步:

1. **在仓库 Settings → Secrets and variables → Actions 添加:**
   - Secret:`MIHOYO_COOKIE` = 米游社 cookie 整串(见下方获取方法)
   - Variables:`GENSHIN_UID` = 原神 UID(9 位数字;不想显示就不加)
   - Variables:`STARRAIL_UID` = 星穹铁道 UID
   - 可选:`GENSHIN_SERVER`(`cn_gf01` 天空岛,默认)/ `STARRAIL_SERVER`(`prod_gf_cn` 官服,默认;B 服填 `prod_qd_cn`)

2. 去 Actions 页面手动跑一次 `build profile assets`(或等下一个 30 分钟周期)。

> Cookie 只存在你自己仓库的加密 Secrets 里,只有你自己的 Action 能读到;
> 不要把 cookie 发给任何人、任何第三方服务。

### 获取米游社 cookie(国服)

1. 浏览器登录 [bbs.mihoyo.com](https://bbs.mihoyo.com)
2. F12 打开开发者工具 → **Network(网络)** 标签 → 刷新页面
3. 找一个 `bbs-api.mihoyo.com` 或 `api-takumi.mihoyo.com` 开头的请求
4. 在请求详情 Request Headers(请求标头)里找到 `Cookie:` 一整行,完整复制
   (需要包含 `cookie_token` 或 `ltoken`,以及 `account_id`/`mid` 之类的字段)

新版米游社(带 `v2` 后缀的 cookie_token_v2 / ltoken_v2)同样支持。

### 常见问题

- 徽章显示 `cookie 失效`:重新抓一次 cookie 更新 Secret(米游社 cookie 有过期时间)
- 徽章显示 `触发验证码`(retcode 1034):米游社风控,一般几小时后自动恢复;也可以把 workflow 的 cron 频率放缓
- 徽章显示 `DS 校验失败`:米游社更新了签名盐,`Settings → Secrets` 里加
  `MIHOYO_SALT_GI` / `MIHOYO_APPVER_GI`(或 HSR 版)覆盖默认值即可,不用改代码
- 完全不想要了:Settings → Secrets 里删掉即可,徽章自动回到"未启用"

## 回滚

- 修改主页:直接编辑 `README.md`(普通 commit)
- 不想要动态组件:删掉 `.github/workflows/deploy.yml`
- 彻底不要了:`gh repo delete fsender/fsender` → 主页恢复原样,GitHub 其他数据零影响
