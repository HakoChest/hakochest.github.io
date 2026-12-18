## 摘要

<!-- 这个 PR 解决了什么问题？有哪些关键实现选择？ -->

## 关联 Issue

<!-- 使用 Fixes #123 / Refs #123；合并后 Fixes 会自动关闭 Issue。 -->

Fixes #

## 改动类型

- [ ] Bug 修复
- [ ] 新功能或维护能力
- [ ] 测试或 CI / 部署基础设施
- [ ] 文档 / Agent 适配
- [ ] 依赖或构建更新
- [ ] 内容清理（mdBook / TypeDoc）

## 验证

- [ ] `npm ci --no-audit --no-fund`
- [ ] `npm ls --depth=0`
- [ ] `npm test`
- [ ] `npm audit --audit-level=high`
- [ ] `npm run build:pages`
- [ ] `npm run verify`
- [ ] `npm run test:e2e`
- [ ] `npm run build`（Node 20.19 兼容 job）

补充验证、未运行项及原因：

## 兼容性与文档

- [ ] 已说明公共入口、URL、构建/部署行为或依赖版本的影响
- [ ] 已同步 README、AGENTS、CONTRIBUTING、CHANGELOG 或书目录中受影响的部分
- [ ] 没有提交 `dist/`、`site/`、各书 `book/`、测试报告、凭据、个人联系方式或真实相机图像
- [ ] 如修改 workflow，已说明 PR 与 `main` 的部署行为差异
