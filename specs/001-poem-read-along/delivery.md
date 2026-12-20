# 首版交付清单

**版本** `codex/poem-reader` · **候选提交** `df4f900` · **日期** 2026-12-20

## 上线批准

- **对象**：十首正式版（content 十首 v1、docs 页面与播放器、测试与交付文档）
- **版本**：提交 `df4f900`
- **日期**：2026-12-20
- **结论**：负责人批准上线（T045），下一步合入 main 并推送 docs/ 至 GitHub Pages。

| 项目 | 位置 | 状态 |
| --- | --- | --- |
| 固定网址 | https://hdswyr2wgd-del.github.io/lrx/ | 已发布 |
| 站点源文件 | docs/index.html、styles.css、reader.js、player.js | 完成 |
| 十首内容与音频 | docs/content/ 下十首 v1 目录 | 完成，release 校验通过 |
| 诗单 | docs/content/catalog.json | 完成 |
| 审核记录 | sample.md、content-review.md | 待负责人逐项试听/目视确认 |
| 增诗与重制说明 | maintenance.md | 完成 |
| 家长用法 | family-guide.md | 完成 |
| 测试与报告 | tests/、playwright-report/ | 样本 65 通过，release 待 T042 |

## 发布结果（T046）

- **发布提交**：`7f3ce08`
- **固定网址**：https://hdswyr2wgd-del.github.io/lrx/
- **Pages 来源**：`main` 分支 `/docs` 目录，状态 `built`，诗单已返回十首
- **上一可用版本**：`7c3b408`（发布前的 main）
- **恢复方式**：如线上出现核心回归，用 `git revert` 或恢复到 `7c3b408` 后重新推送并复验

本清单随实现版本更新。
