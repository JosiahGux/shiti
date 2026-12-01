# 拾题 · 我的刷题空间

一个给自己使用的响应式选择题网站。源代码位于桌面的“刷题网站”文件夹。

云端地址：https://daily-practice-gzx-20261201.josiahgux.chatgpt.site

使用网站独立默认账户 admin 登录，电脑和手机共用学习进度；不需要 ChatGPT 账号。初始密码在交付对话中提供，可在“学习设置 → 修改密码”更新。

## 已实现

- 电脑、平板与手机布局；题库搜索、分类和状态筛选。
- 单选、多选；答题后始终展示所有选项解析及出处。
- 错题自动收录、手动标记已掌握；收藏独立管理。
- 累计作答、正确、错误次数；错误达到 4 次显示星号。
- 每日题量、错题比例、固定每日任务与首次刷完时间估算。
- 云端数据库保存；草稿、题目位置、收藏、设置跨设备同步。
- 本地缓存与离线队列；恢复网络后重试，重复提交不重复计数。

## 本地运行

要求 Node.js 22.14 或更新的受支持版本。

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_orange_king_bedlam.sql
npm run dev -- --port 5178 --hostname 127.0.0.1
```

打开 http://127.0.0.1:5178 。迁移只对新的本地数据库执行一次；重启无需重复执行。开发和生产均使用独立默认账户。生产密码哈希与初始化密钥通过 Sites Secret 配置，不写入源码。`.dev.vars` 仅用于本地测试，测试密码与生产密码分离。

## 上传资料后的处理

你将资料直接发给开发者，由开发者提取选择题、补全逐项解析、核对答案和出处，然后导入题库。不需要自己操作资料管理后台。

题库源文件是 `data/questions.json`。首次云端访问时会将该文件中的题目写入空数据库；之后不会重新覆盖数据库。当前 16 道均标为示例题。原题 ID 应保持稳定，才能保留对应的学习统计。

整理新资料后使用如下结构：

```json
[
  {
    "id": "material-001",
    "title": "题干",
    "category": "章节或知识点",
    "type": "single",
    "options": [
      {"id": "A", "text": "选项一", "explanation": "该选项为什么正确"},
      {"id": "B", "text": "选项二", "explanation": "该选项错在哪里"}
    ],
    "answer": ["A"],
    "explanation": "本题核心知识及判断依据",
    "source": "资料名称，第 3 页"
  }
]
```

多选题使用 `"type": "multiple"` 和多个答案。所有选项解析、总解析与来源都必填。没有资料依据的答案应核对后再导入，不直接猜测。

```sh
node --experimental-strip-types scripts/import-questions.mjs data/新题库.json --replace-demo
```

云端导入时追加 `--url 网站地址`，并由开发者通过 STUDY_IMPORT_TOKEN 在进程内提供独立导入密钥；令牌不保存到文件。首次加 `--replace-demo` 只移除示例题，其他正式题不会被删除。脚本全量校验后每批导入 80 题；整批原子执行，跨批失败可用相同 ID 重跑。修改 `data/questions.json` 后重新部署不会自动修改已经入库的旧题，需执行导入。

## 学习规则

- 提交后立即展示全部解析；只有提交才统计次数。
- 同一会话的同一道题只能提交一次，重新练习可增加次数。
- 错题答对后仍保留；点击“已掌握”移出，不清除历史错误数。
- 每日配额包含新题与错题。错题不足则补新题，新题不足则补复习题；总题量不足按实际数量。
- 日计划按北京时间生成，当天固定；设置变更不重排既有计划。
- 所需天数 = 剩余未做题数 / 每日新题配额，向上取整。按每天完成任务估算；不承诺掌握日期。
- 每 5 秒及窗口重新获得焦点时拉取云端记录；离线时可继续使用缓存中的题库，恢复网络后补传。
- 多设备同一题重复提交只保留第一次；若另一台设备已推进到下一题，本次过期操作会提示冲突并同步。
- 本地预览数据库与云端数据库互相独立；本地测试不影响正式学习记录。

## 验证

```sh
npm test
npm run typecheck
npm run build
python3 test/api_test.py
python3 test/auth_api_test.py
```

接口测试仅连接本地 5178 端口，使用独立的测试会话，但与本地浏览器共用模拟身份，不用于云端。

## 部署

使用 Sites 托管部署，`.openai/hosting.json` 保留项目标识与 D1 数据库绑定。部署过程执行数据库迁移。手机打开云端 URL，用默认账户 admin 和账户密码登录后同步学习记录；电脑无需保持开机。登录会话有效期 30 天，修改密码会使其他设备旧会话失效。

技术实现为 Vinext / React / TypeScript + Cloudflare D1，保留 starter 的 Sites 构建集成。身份由应用的默认账户与 HttpOnly 签名会话处理。原始资料不上传到其他处理服务。

登录页可匿名访问；题库、学习记录和改密接口需要默认账户会话。导入接口要求账户会话或独立导入密钥，普通学习写入和登录也检查请求来源。数据库状态使用版本条件和原子批次保存，保留操作流水用于去重与追查。

## 默认账户配置

生产 Secret：STUDY_BOOTSTRAP_PASSWORD_HASH、STUDY_BOOTSTRAP_SALT、STUDY_BOOTSTRAP_SESSION_SECRET、STUDY_IMPORT_SECRET。前 3 项仅用于首次初始化 accounts，不会在重部署后覆盖用户已修改的密码。账户固定为 admin。初始密码不写入代码或 README。

密码采用 PBKDF2-SHA256（100000 次）与随机 salt；会话签名并保存在 HttpOnly / Secure / SameSite=Lax Cookie 中，最长 30 天。登录错误使用统一提示，每个来源地址窗口内最多 5 次尝试。修改密码通过版本与签名密钥更新使其他旧会话失效。

首次初始化会沿用旧登录主体的学习记录；若云端没有旧记录，则使用 default-user。题库和练习统计表不被清空。新增本地迁移：drizzle/0001_natural_clea.sql，仅执行一次。


### 2026-12-01 题目与解析改版

正式题库在 `data/study-bank.json`：334 道，来自 7 份原 PDF。每道题保留原题目 ID、答案字母、题型与原资料页码，重写全部错误选项和对应解析，改用相近概念、流程或参数干扰。原有 learner 与 mutations 不做修改，累计记录、收藏和错题沿用。`data/questions.json` 仅作为原有 16 题单元测试 fixture。

题库列表与练习题干前显示项目、文件名和页码；解析区重复题干，完整显示每个选项及正确或错误原因、个人选择和漏选状态。解析末尾也可进入下一题，切题后回到顶部。来源为资料内页码标注，并非可下载 PDF 链接。
