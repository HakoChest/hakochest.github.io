# Contributing to hakochest.github.io

感谢愿意改进这个文档站点。开始前请阅读 [AGENTS.md](AGENTS.md) 中的仓库约束；日常构建与验证命令见 [README.md](README.md)。

## 开发环境

- Node.js `^20.19.0 || >=22.12.0`，npm `>=10.8.2`。
- Rust/Cargo，用于安装 mdBook 与固定版本预处理器。
- Chromium（Playwright）用于浏览器冒烟。

```bash
git clone https://github.com/HakoChest/hakochest.github.io.git
cd hakochest.github.io
git switch -c fix/short-description
npm ci --no-audit --no-fund
```

首次还需安装：

```bash
cargo install --locked mdbook@0.4.52
cargo install --locked mdbook-mermaid@0.16.2
cargo install --locked mdbook-pagetoc@0.2.2
npx playwright install chromium
```

## 提交前检查

在仓库根目录执行，CI 使用同一组命令（CI 在 Ubuntu 上安装浏览器时加 `--with-deps`）：

```bash
npm ci --no-audit --no-fund
npm ls --depth=0
npm test
npm audit --audit-level=high
npm run build:pages
npm run verify
npm run test:e2e
```

CI 还会在 Node 20.19.0 上运行 `npm test` 与 `npm run build`。若修改了 `src/siteCatalog.ts`、`scripts/lib/site-model.mjs` 或 `.github/workflows/ci.yml`，请确保证书/路径/版本没有分叉：

```bash
npm run verify:content
```

## 编辑内容

- 每本书的正文必须在 `src/SUMMARY.md` 中出现；删除页面时同步删摘要项，重命名时同步更新所有站内链接。
- 新增页面先确认内容来自可核实的来源，不写占位标题、无依据的性能承诺、装饰性 emoji 或空泛的“完成清单”。
- 中文书保持 `language = "zh-CN"`，英文书保持 `en`；中英文修改尽量同一次 PR 完成。`site-url` 必须与首页卡片及 `scripts/lib/site-model.mjs` 的 `outputDir` 一致。
- 快捷键、命令与版本号以本仓库脚本/README 为准；改动 mdBook 版本时同时更新 `scripts/lib/site-model.mjs`、README、AGENTS、CONTRIBUTING、CHANGELOG 与 workflow 缓存/安装命令。
- TypeDoc 的包名、入口与路径在 `typedoc-config.json`，精确版本在 `typedoc/package.json` 并由 `typedoc/package-lock.json` 锁定；Dependabot 每日检查 `/typedoc` 并开 PR。手动升级用 `npm install --prefix typedoc --save-exact <package>@<version>`，不要在其它文档硬编码这些版本号，也不要提交生成的 `site/` 或 `book/`。

## 报告 Issue

优先使用仓库的 Bug 或功能/维护请求表单。请提供版本/提交、受影响入口、运行环境、最小复现、预期结果和实际结果；不要上传凭据、真实相机图像、个人联系方式或本机私密路径。安全问题或隐私内容请先脱敏再提交。

## Pull Request

- 一个 PR 聚焦一个主题；在正文写 `Fixes #<issue>` 或 `Refs #<issue>`。
- 说明行为/兼容性变化、是否有意改变 UI 或文档事实，并列出实际运行过的验证命令与结果。
- 等待 `Node 20.19 compatibility` 与 `Build, verify, and browser smoke` 两个 job 通过；PR 不触发部署。
- Dependabot 的 TypeDoc PR 会同时更新 `typedoc/package.json` 与 `typedoc/package-lock.json` 并正常触发 CI；审阅时重点看版本跨度、上游发布说明和 `Node 20.19 compatibility` / `Build, verify, and browser smoke` 结果，不要手写 lockfile 或自动合并。
- 只有 `main` 的受信任 push（或手动触发且 ref 为 `main`）会进入部署 job；部署成功后检查 `gh-pages` 顶提交与线上入口。

## 发布流程

本仓库没有 npm 发布或版本标签流程；站点由 `.github/workflows/ci.yml` 自动发布到 `gh-pages` 分支，GitHub Pages 从该分支提供静态文件。不要手改 `gh-pages` 或绕过验证直接推送构建产物。TypeDoc 上游包由 Dependabot 每日检查 `/typedoc` 并开 PR（也可通过 GitHub 的按需 Dependabot API 触发），只有合并到 `main` 后才会重新生成并部署；合并前必须确认 PR CI 成功。

## 代码风格

- TypeScript 保持 strict；Vue 组件使用 `<script setup lang="ts">`，文档目录由类型化数据渲染。
- Node 脚本使用内置模块与显式错误处理，不依赖未声明的全局工具，不通过 shell 拼接外部输入。
- 优先添加可在失败时返回非零退出码的测试/校验；不删除或放宽校验来换取绿色。
- 如使用 Prettier，仅格式化本任务文件，避免把无关文件的大量格式变化混入 PR。

## License

提交贡献即表示你同意按仓库的 [MIT License](LICENSE) 授权。上游文档与包的许可证归各项目所有。
