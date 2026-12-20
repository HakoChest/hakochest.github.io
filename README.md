# hakochest.github.io

[![CI and GitHub Pages](https://github.com/HakoChest/hakochest.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/HakoChest/hakochest.github.io/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

HakoChest 的文档站点，线上地址为 <https://hakochest.github.io/>。首页使用 Vue 3、TypeScript、Vite 与 Tailwind CSS v4；同一站点下汇总四本 mdBook 和两个由 TypeDoc 生成的 API 参考。

## 支持范围

| 入口 | 实现 | 源目录 / 说明 |
| --- | --- | --- |
| 首页 `/` | Vue 3 + Vite 8 | `src/App.vue`、`src/siteCatalog.ts`、`public/favicon.svg` |
| GXCI 中文 `/gxci-cn/`、英文 `/gxci-en/` | mdBook 0.4.52 | `gxci-book-cn/`、`gxci-book-en/`；内容来自 [GXCI](https://github.com/Islatri/gxci) |
| Vielpork 中文 `/vielpork-cn/`、英文 `/vielpork-en/` | mdBook 0.4.52 + mermaid | `vielpork-book-cn/`、`vielpork-book-en/`；内容来自 [Vielpork](https://github.com/Islatri/vielpork) |
| Osynic OSU API `/osynic-osuapi/` | TypeDoc 0.28.20 | 入口与路径见 `typedoc-config.json`，精确版本见 `typedoc/package.json` |
| Osynic osu!.db `/osynic-osudb/` | TypeDoc 0.28.20 | 入口与路径见 `typedoc-config.json`，精确版本见 `typedoc/package.json` |

站点只发布经过校验的静态构建产物。TypeDoc 的上游 npm 包由 `typedoc/package-lock.json` 锁定并在每次构建时安装；mdBook 的正文、主题和 `book.toml` 在本仓库维护。GXCI 教程面向 Windows 上的大恒相机环境，本仓库的自动检查只覆盖 Markdown 结构、链接和静态渲染，不连接真实相机或验证硬件行为。

## 环境要求

- Node.js `^20.19.0 || >=22.12.0`；npm `>=10.8.2`（锁文件使用 npm 11.11.0 生成）。
- Rust 工具链与 Cargo，用于安装固定版本的 mdBook 和预处理器。
- 首次运行浏览器测试时安装 Playwright Chromium。

```bash
cargo install --locked mdbook@0.4.52
cargo install --locked mdbook-mermaid@0.16.2
cargo install --locked mdbook-pagetoc@0.2.2
npx playwright install chromium
```

`mdbook-mermaid` 0.17.x 与 `mdbook-pagetoc` 0.3.x 使用 mdBook 0.5 的预处理器协议，不能与本项目的 mdBook 0.4.52 混用。

## 快速开始

```bash
git clone https://github.com/HakoChest/hakochest.github.io.git
cd hakochest.github.io
npm ci --no-audit --no-fund
npm run dev
```

开发服务器只提供 Vue 首页。完整站点（首页、四本书、两个 TypeDoc 目录）的输出位于被忽略的 `site/`：

```bash
npm run build:pages
node scripts/serve-static.mjs
```

访问 <http://127.0.0.1:4173/>。`npm run preview` 只预览 Vite 的 `dist/`，不包含 mdBook 和 TypeDoc。

## 验证

CI 与本地使用同一组命令：

```bash
npm ci --no-audit --no-fund
npm ls --depth=0
npm test
npm audit --audit-level=high
npm run build:pages
npm run verify
npm run test:e2e
```

`npm test` 使用 Node 内置测试运行器；`npm run verify` 包含内容校验和构建产物校验；`npm run test:e2e` 使用真实 Chromium 访问首页、skip link 和全部六个文档入口。首次运行前需执行 `npx playwright install chromium`。

## TypeDoc 自动更新

两个外部 API 文档包的精确版本固定在 `typedoc/package.json`，并由 `typedoc/package-lock.json` 锁定；`typedoc-config.json` 只声明包名、入口与部署路径。`.github/dependabot.yml` 对 `/typedoc` 每日检查，把 `@osynicite/*` 的版本更新分组为一个 Dependabot PR，同时修改 manifest 与 lockfile。该条目通过 `cooldown.exclude` 跳过默认 3 天的版本冷却，因此刚发布的版本也会立即进入检测；根依赖仍保留各自策略。

Dependabot PR 会正常触发 `ci.yml` 的最低 Node 兼容性、完整构建、内容/站点校验和 Chromium 冒烟；合并到 `main` 后，流水线会用新版本重新生成 TypeDoc，全部校验通过后自动部署 `gh-pages`。PR 不会自动合并。

需要立即检查时，可触发 GitHub 的按需 Dependabot 更新 API：

```bash
gh api --method POST repos/HakoChest/hakochest.github.io/dependabot/updates -f package_ecosystem=npm -f directory=/typedoc
```

如果手动升级，使用 `npm install --prefix typedoc --save-exact <package>@<version>` 修改 manifest 与 lockfile，再运行 `npm run build:pages`、`npm run verify` 与 `npm run test:e2e` 并提交 PR；不要直接编辑 `typedoc-config.json` 添加版本，也不要手写 lockfile。

## 维护约定

- 每本书的正文都必须被 `SUMMARY.md` 引用，页面不能只有标题；正文不使用装饰性 emoji、空占位页或无证据的性能宣传。
- 书目录、语言和部署路径登记在 `src/siteCatalog.ts`（首页卡片）和 `scripts/lib/site-model.mjs`（构建/校验）；新增入口时同步修改并补测试。
- mdBook、mermaid、pagetoc、TypeDoc 的上游包版本均固定；TypeDoc 包的精确版本只写入 `typedoc/package.json` 与 lockfile，由 Dependabot 更新；`typedoc-config.json` 只维护包名、入口与路径，其它文档不再复制具体版本号。
- `package.json` 中的 `minimatch` override 仅用于修复 TypeDoc 传递依赖的安全告警；TypeDoc 上游采用已修复版本范围后应移除。
- `dist/`、`site/`、各书 `book/`、`playwright-report/`、`test-results/` 和 `node_modules/` 为生成物/依赖目录，不提交。
- 维护细节与验收记录见 [CHANGELOG.md](CHANGELOG.md)，贡献流程见 [CONTRIBUTING.md](CONTRIBUTING.md)，编码 Agent 约束见 [AGENTS.md](AGENTS.md)。

## 致谢与许可

文档内容来自 [GXCI](https://github.com/Islatri/gxci)、[Vielpork](https://github.com/Islatri/vielpork)、[osynic_osuapi](https://github.com/Osynicite/osynic_osuapi) 与 [osynic_osudb](https://github.com/Osynicite/osynic_osudb) 等项目；各上游文档与代码遵循其各自许可证。本仓库的站点代码以 [MIT License](LICENSE) 开源。
