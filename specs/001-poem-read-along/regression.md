# 正式回归测试记录

**日期** 2026-12-20 · **模式** release · **候选提交** 573aacb（及后续测试修复）

## 结果

| 检查 | 结果 |
| --- | --- |
| `tests/check_content.py --mode release` | 通过，10 首 |
| `pytest tests -q` | 19 passed |
| `npx playwright test`（Chromium + WebKit） | 61 passed，1 skipped |

覆盖：十首导航与布局、逐句与整首朗读、三段讲解、失败重试、2 秒提示、15 秒终止、
时间标记边界、单声音互斥、页面隐藏恢复，以及三个屏宽（360/390/430）竖屏。

## 未测场景

- WebKit 的「断网重播已加载短句」由 Chromium 覆盖（Playwright WebKit 对路由中断音频的模拟有差异），
  真机场景在 T047 实测。
- 首音响应 SC-004、微信 / Safari / Android 真机兼容（SC-001、SC-005）需真机，见 T047–T048。
