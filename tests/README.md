# 测试环境与运行说明

本项目用两种工具验证：

- **数据与音频**：Python 3.12 + pytest，检查 `docs/content` 的边界、引用、注音、音轨时长和时间标记。
- **页面交互**：Node.js + Playwright，在 Chromium 和 WebKit 模拟手机竖屏，检查导航、布局、播放与讲解。

## 已固定的运行版本

| 组件 | 版本 |
| --- | --- |
| Node.js | 26.15.0 |
| Playwright | 1.66.1 |
| Python | 3.12.14（项目 `.venv`） |
| pytest | 9.0.2 |
| ffprobe | 5.1.0（`@ffprobe-installer/win32-x64`） |

Python 测试依赖版本见 `tests/requirements.txt`，Node 测试依赖版本见根目录 `package-lock.json`。

## 安装

在仓库根目录使用 PowerShell：

```powershell
# 建立独立 Python 测试环境
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r tests/requirements.txt

# 安装 Node 依赖与测试浏览器
npm ci
npx playwright install chromium webkit
```

## 运行全套检查

样本模式（只验《咏鹅》）与正式模式（十首）使用同一组命令，只改环境变量。

```powershell
$env:POEM_TEST_MODE = 'sample'   # 或 'release'
New-Item -ItemType Directory -Force -Path test-results | Out-Null
.\.venv\Scripts\python.exe tests/check_content.py --mode $env:POEM_TEST_MODE
.\.venv\Scripts\python.exe -m pytest tests -q --junitxml=test-results/python.xml
npx playwright test
```

每行退出码必须为零；任一步失败即停止，保留失败信息和候选版本。

## 运行单套检查

```powershell
# 仅内容校验
.\.venv\Scripts\python.exe tests/check_content.py --mode sample

# 仅 Python 校验器单元测试
.\.venv\Scripts\python.exe -m pytest tests/test_check_content.py tests/test_sections.py -q

# 仅某类页面测试
npx playwright test tests/navigation.spec.js
npx playwright test tests/layout.spec.js
npx playwright test tests/playback.spec.js
npx playwright test tests/timing.spec.js
npx playwright test tests/explanation.spec.js
```

## 报告路径

- Python 测试结果：`test-results/python.xml`
- Playwright HTML 报告：`playwright-report/index.html`
- 浏览器失败截图、录像与跟踪：`test-results/playwright/`

## 失败处理

- 先查看控制台末尾的失败用例名和 `test-results/playwright/` 下的截图、录像。
- 内容校验失败会按「文件 字段: 原因」逐条打印，定位到具体 `poem.json` 或 `catalog.json` 的字段。
- 交互测试失败时优先区分是数据缺失、资源路径错误还是播放器行为问题；修复后重跑原失败套件，共用播放器或内容结构变化时重跑全套。
- 报告、截图、录像、虚拟环境与依赖目录均留在本地，不进入公开仓库。
