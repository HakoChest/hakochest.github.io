# Changelog

## [Unreleased]

### Added

- 新增 Node 内置单测、内容 SLOP 规则校验、构建产物链接与锚点校验、Playwright 桌面/移动冒烟；`npm test` 23 项单测，`npm run verify` 校验全部 HTML 与文档入口（[#7](https://github.com/HakoChest/hakochest.github.io/issues/7)）。
- 外部 TypeDoc 包改由 `typedoc/package.json` 与 `typedoc/package-lock.json` 固定（`typedoc-config.json` 只保留包名、入口与路径）；Dependabot 每日检查 `/typedoc`，把 `@osynicite/*` 分组为更新 PR，并通过 `cooldown.exclude` 跳过默认 3 天冷却以立即跟进新发布；PR 正常运行完整 CI，合并后由 `main` 自动重新生成并部署（[#18](https://github.com/HakoChest/hakochest.github.io/issues/18)）。
- 新增统一 CI：Node 20.19 兼容性矩阵、固定 mdBook 工具链、依赖审计、完整构建/校验、浏览器测试与验证后 `gh-pages` 部署（[#6](https://github.com/HakoChest/hakochest.github.io/issues/6)）。
- 新增中文 README、[AGENTS.md](AGENTS.md)、[CONTRIBUTING.md](CONTRIBUTING.md)、Issue 表单、PR 模板、Dependabot 配置与 `.gitattributes`（[#8](https://github.com/HakoChest/hakochest.github.io/issues/8)）。

### Changed

- Vue 首页改为由 `src/siteCatalog.ts` 驱动，补齐真实 favicon、`lang="zh-CN"`、description/Open Graph 元数据、skip link、主内容锚点与外链 `rel`（[#2](https://github.com/HakoChest/hakochest.github.io/issues/2)）。
- 依赖从存在 1 critical + 7 high 告警的旧锁文件升级到 Vue 3.5.48、Vite 8.4.4、vue-tsc 3.4.3、Tailwind CSS 4.3.5 等；移除包对自身的 `file:` 依赖，声明 Node/npm 约束，审计归零（[#1](https://github.com/HakoChest/hakochest.github.io/issues/1)）。
- mdBook 中文书 `language` 修正为 `zh-CN`，GXCI 英文书 `site-url` 修正为 `/gxci-en/`；固定 mdBook 0.4.52、mdbook-mermaid 0.16.2、mdbook-pagetoc 0.2.2（[#3](https://github.com/HakoChest/hakochest.github.io/issues/3)）。
- TypeDoc 生成器改为可移植的 Node 脚本：校验配置、临时目录隔离、原子落盘、固定 TypeDoc 与上游包版本，并修复上游 README 的失效相对目标与不一致锚点（[#5](https://github.com/HakoChest/hakochest.github.io/issues/5)）。
- 构建/校验/浏览器脚本固化到 `scripts/` 与 npm scripts；`site/` 统一作为被忽略的完整 Pages 输出（[#7](https://github.com/HakoChest/hakochest.github.io/issues/7)）。

### Fixed

- 清理 GXCI 两书合计 164 个单行占位/模板文件与 2 份废弃 `_SUMMARY.md`，移除 Vielpork 两书各 3 个单行占位页、过期路线图及所有失效 `LICENSE` 链接；四书页面均被 SUMMARY 引用且无空页（[#4](https://github.com/HakoChest/hakochest.github.io/issues/4)）。
- 删除暴露个人邮箱/QQ 的支持页内容，改为真实上游 Issue 入口；去除 Vielpork 文案中的装饰性 emoji 与无依据的绝对化性能/可靠性保证（[#4](https://github.com/HakoChest/hakochest.github.io/issues/4)）。
- 修复 mdBook 0.4.52 生成的空 `window.onunload` 兼容块触发 Chromium Permissions-Policy console error；修复 TypeDoc README 的 9 个编码锚点后在浏览器测试中不再出现错误（[#7](https://github.com/HakoChest/hakochest.github.io/issues/7)）。
- 部署 job 不再使用拒绝 `main` 的 `github-pages` environment，保留校验依赖与 `gh-pages` 发布并发保护（[#6](https://github.com/HakoChest/hakochest.github.io/issues/6)）。

### Removed

- 删除根目录 5 份一次性 AI 完成报告/过时 TypeDoc 配置说明、旧 `.github/scripts/generate-typedoc.js`、旧 `typedoc.json` 和两套漂移的部署/定时 workflow（[#4](https://github.com/HakoChest/hakochest.github.io/issues/4)、[#5](https://github.com/HakoChest/hakochest.github.io/issues/5)、[#6](https://github.com/HakoChest/hakochest.github.io/issues/6)）。

### Security

- 移除依赖树中的自引用与过时传递依赖，`npm audit --audit-level=high` 为 0；TypeDoc 的 `minimatch` 采用有说明的窄 override，待上游采用已修复范围后移除（[#1](https://github.com/HakoChest/hakochest.github.io/issues/1)、[#5](https://github.com/HakoChest/hakochest.github.io/issues/5)）。
- 公开文档不再列出个人联系方式；站点构建不再从非固定全局 npm 安装获取 TypeDoc（[#4](https://github.com/HakoChest/hakochest.github.io/issues/4)、[#5](https://github.com/HakoChest/hakochest.github.io/issues/5)）。
