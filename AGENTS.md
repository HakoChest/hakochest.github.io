# AGENTS.md

本文件面向在该仓库中工作的编码 Agent 和自动维护工具。开始修改前先读完本文件；面向人的贡献流程见 [CONTRIBUTING.md](CONTRIBUTING.md)，构建与验证基线见 [README.md](README.md)。

## 项目概览

- `src/App.vue`、`src/siteCatalog.ts`：Vue 3 首页、文档目录与强调色映射；`public/favicon.svg` 是站点图标。
- `gxci-book-cn/`、`gxci-book-en/`：GXCI 中文/英文 mdBook。
- `vielpork-book-cn/`、`vielpork-book-en/`：Vielpork 中文/英文 mdBook。
- `scripts/build-books.mjs`、`scripts/build-pages.mjs`：构建四本书并汇总 `site/`；`scripts/serve-static.mjs` 供本地与浏览器测试使用。
- `scripts/generate-typedoc.mjs`、`scripts/lib/typedoc-*.mjs`：固定版本安装外部 npm 包并生成 TypeDoc，在临时目录完成校验后再落盘。
- `typedoc/package.json`、`typedoc/package-lock.json`：TypeDoc 外部包的精确版本与完整性锁定，由 Dependabot 每日检查更新；`typedoc-config.json` 只声明包名、入口与部署路径。
- `scripts/verify-content.mjs`、`scripts/verify-site.mjs`、`scripts/lib/*.mjs`：内容、链接、锚点、YAML、元数据校验，以及对应合成单测。
- `tests/`：Node 内置测试；`e2e/` 与 `playwright.config.mjs`：真实 Chromium 冒烟。
- `.github/workflows/ci.yml`：PR 与 `main` 的统一 CI/Pages 流水线；`.github/dependabot.yml`：根依赖周检、`/typedoc` 每日检查（`@osynicite/*` 跳过默认冷却）、Actions 周检。
- `dist/`、`site/`、各书 `book/`、`playwright-report/`、`test-results/`、`node_modules/`：生成物或依赖目录，均在 `.gitignore` 中。

## 必须遵守的不变量

1. **内容事实**：新增/改名书页时同步 `SUMMARY.md`；不得留下未被引用的 Markdown、只有标题的占位页、装饰性 emoji、无基线性能数字或空头承诺。内部相对链接必须存在。
2. **双语与路径**：`gxci-book-cn`、`vielpork-book-cn` 的 `book.toml` 使用 `language = "zh-CN"`；对应英文书使用 `en`。四本书的 `site-url` 分别为 `/gxci-cn/`、`/gxci-en/`、`/vielpork-cn/`、`/vielpork-en/`。双语内容同序、同一事实。
3. **入口一致**：首页文档卡片在 `src/siteCatalog.ts`；书目录、语言与输出前缀在 `scripts/lib/site-model.mjs`；TypeDoc 包名、入口与部署路径在 `typedoc-config.json`，外部包的精确版本只在 `typedoc/package.json` 与 `typedoc/package-lock.json`。其它文档不要硬编码外部 TypeDoc 包的版本号，避免自动更新后漂移。新增/删除文档入口时同时更新这些位置和测试。
4. **固定工具链**：mdBook 0.4.52、mdbook-mermaid 0.16.2、mdbook-pagetoc 0.2.2；不要安装 `mdbook-mermaid@0.17.x`、`mdbook-pagetoc@0.3.x`（它们要求 mdBook 0.5 的预处理器协议）。TypeDoc 固定在 `package.json`，外部 TypeDoc 包版本由 `typedoc/package.json` 与 lockfile 固定。
5. **生成物不可手改**：不要提交 `dist/`、`site/`、`book/`、TypeDoc 输出、Playwright 报告/截图。生成器的 README 清理只作用于临时下载目录；`build-books.mjs` 对 mdBook 生成 `book.js` 的窄范围 onunload 清理不要扩大为通用替换。
6. **安全与范围**：不改 `typedoc-config.json` 的路径校验去绕过限制；不把包外的路径、shell 拼接或未固定版本带回生成器。不要使用 `npm audit fix --force` 降级 TypeDoc。
7. **测试先行/验收**：行为修复必须带能在旧实现失败的回归测试或可失败校验；修改后运行 `npm test`、`npm run build:pages`、`npm run verify`、`npm run test:e2e`。不提交 `.env`、凭据、真实相机图像或本机路径。

## 常用命令

首次安装 mdBook 工具与 Chromium：

```bash
cargo install --locked mdbook@0.4.52
cargo install --locked mdbook-mermaid@0.16.2
cargo install --locked mdbook-pagetoc@0.2.2
npx playwright install chromium
```

与 CI 相同的本地验证：

```bash
npm ci --no-audit --no-fund
npm ls --depth=0
npm test
npm audit --audit-level=high
npm run build:pages
npm run verify
npm run test:e2e
```

开发时可用 `npm run dev`；只验证 Vue 时用 `npm run build`。`npm run verify:content` 不需要先构建站点；`npm run verify:site` 需要 `site/`。

TypeDoc 外部包升级通常由 Dependabot 的 `/typedoc` PR 完成（manifest 与 lockfile 一起变）；需要手动升级时使用 `npm install --prefix typedoc --save-exact <package>@<version>`，然后运行完整 `npm run build:pages`、`npm run verify`、`npm run test:e2e`。不要直接编辑 `typedoc-config.json` 的包条目来添加版本，也不要手写 lockfile。

## 测试策略

- `tests/*.test.mjs` 使用 `node:test`，通过最小合成输入覆盖归一化/拒绝路径、孤立页、断链、重复 id、缺失锚点、错误语言和元数据。测试不依赖网络、真实相机或当前日期。
- `tests/typedoc-config.test.mjs` 覆盖 `typedoc/package.json` 精确版本附加到 `typedoc-config.json` 条目、缺失依赖、范围版本拒绝等；版本更新本身由 Dependabot PR 的 lockfile diff 与 CI 验证。
- `scripts/verify-content.mjs` 读取四书源文件、根文档、YAML 与 TypeDoc 配置；`scripts/verify-site.mjs` 解析真实构建的 HTML，检查 300+ 页的本地链接/锚点。两者失败时必须非零退出。
- Playwright 测试在构建后的 `site/` 上运行；外部图片被替换为本地 1×1 SVG，避免外网波动。测试收集 pageerror/console error，覆盖桌面与移动视口。
- 修改校验器时同时添加“正常通过”和“坏输入失败”的单元测试，并确认运行 `npm run verify` 时确实会执行。

## 工作方式

- 先运行 `git status --short --branch`，保留用户未提交改动，只暂存本任务文件；不要用 `git reset --hard` 或 `git checkout --` 清理工作区。
- 一个逻辑主题一个分支/PR；提交使用 Conventional Commits，PR 描述写 `Fixes #<issue>`、验证命令和兼容性说明。
- 修改后在本地完整跑门禁并查看 diff；远端 CI 未实际通过前不要声称已通过。合并到 `main` 后检查 CI/Pages run 与 `gh-pages` 是否更新。
- TypeDoc 包升级走 Dependabot PR（或等价的人工 manifest+lockfile PR）；不要绕过 PR 直接改依赖或自动合并。Dependabot PR 正常触发现有 CI，合并到 `main` 后才生成并部署。
- 文档以实际脚本和 workflow 为准，先改事实再改入口文档；不要向 README 写未验证的数字或版本。
- 依赖安全告警采用直接升级或可解释、可移除的窄 overrides；当前 `minimatch` override 在 TypeDoc 采用已修复版本后移除。
