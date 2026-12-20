# 开发任务清单 · 儿童伴读首版

2026-12-20，负责人已在项目对话中确认[技术方案](plan.md)。负责人已确认原清单，并批准修订十项分析问题。修订版与一致性复核报告已获负责人确认，本次授权执行 T001–T003。

依据：[章程](../../.specify/memory/constitution.md)、[功能规格](spec.md)、[技术选型](research.md)、[数据模型](data-model.md)、[交互约定](contracts/reader.md)、[验证指南](quickstart.md)。

## 执行规则

- P0 为所有故事的前置工作或发布条件。P1 为核心阅读体验，P2 为内容审核与交付。全部为首版必做，优先级不改变依赖。
- 路径相对仓库根目录。US 表示用户故事，标有 [P] 的任务可在其前置完成后并行。每个阶段内默认按编号串行，例外见文末依赖表。
- 修订后先完成 `$speckit-analyze` 一致性分析并取得负责人确认，再进入 T001。清单内的工程分组不替代章程规定的确认节点。
- 先做《咏鹅》一首。**T026 获负责人明确确认前，其余九首的文稿、配图、合成和录入均不得开工。** 选定女声只代表声线通过。确认记录必须包含对象、版本、日期与结论，未通过则修订并重新提交。
- 证据写入各任务指定的报告，或按章程记录在项目对话中。公开材料只记角色和结论。每次推送前检查全部变更和提交信息，私人材料留在公开仓库之外。

## 阶段 1 · 准备（P0）

目标是隔离现有试音页和正式开发，能复现目前的访问结果。

- [X] T001 从已确认的规格和方案建立 codex/poem-reader 工作分支，核对 specs/001-poem-read-along/plan.md 与 docs/index.html 的基线，记录现有测试页提交及恢复方式。
- [ ] T002 [P] 按 specs/001-poem-read-along/quickstart.md 预览 docs/index.html，并在 iPhone 17 微信用移动数据访问现有 Pages 试音页，记录打开、播放、停止、重播及拦截情况至 specs/001-poem-read-along/baseline.md。
- [X] T003 [P] 按 specs/001-poem-read-along/research.md 的语音验证条件依次完成环境复现、实际生成 2–3 个可播放的《咏鹅》候选女声样本及错音修正验证、免费公开分发核查。将各步证据、版本及结论写入 specs/001-poem-read-along/production.md。首选失败试备选，均不通过则暂停并报负责人。

## 阶段 2 · 共用基础（P0）

T002 完成基础访问记录且 T003 三步通过后开始。微信访问故障须记录并解决后再进行样本真机验收。完成条件为本地可启动、错误可复现、样本检查与正式发布检查可区分。

- [X] T004 按 specs/001-poem-read-along/quickstart.md 建立 Playwright、pytest 与 ffprobe 测试环境，配置 package.json、package-lock.json、playwright.config.js、tests/requirements.txt 和 .gitignore。在 tests/README.md 写明版本、安装、单套与全套命令、报告路径和失败处理。用临时最小用例验证 /lrx/ 和 /lrx/preview/yong-e/ 挂载、两种浏览器启动、失败退出和报告生成，测试文件留在 docs/ 外。
- [X] T005 [P] 在 tests/check_content.py 实现 data-model.md 的目录边界、重复标识、跨文件引用、拼音对齐、音轨时长与时间标记检查。样本模式只接受《咏鹅》，正式模式须匹配 spec.md 全诗单。以缺文件、越界和错序验证失败提示。
- [X] T006 [P] 在 docs/index.html、docs/styles.css 建立中文竖屏页面、可读状态区和触控样式，按 contracts/reader.md 预留首页、诗页和讲解区，移除试音专用入口，保留可恢复基线。

## 阶段 3 · US1 微信选诗与读原文（P1）

对应 FR-001、FR-002、FR-008、FR-010。独立验收时只需一张《咏鹅》卡片，能打开原诗、展开拼音并返回。十张卡片在 T036 后复验。

### 先定义测试

- [X] T007 [P] [US1] 在 tests/navigation.spec.js 按 contracts/reader.md 编写静音打开、点卡、直达、浏览器返回、未知诗号、空诗单、缺图及失败重试测试，先验证未实现路径会失败。
- [X] T008 [P] [US1] 在 tests/layout.spec.js 编写 360、390、430 像素竖屏检查，覆盖注音开合、字音对应、整行触控范围、可读名称、遮挡和横向溢出。

### 实现与独立验收

- [X] T009 [P] [US1] 依据 data-model.md 的 单诗.id、单诗.title、单诗.version、单诗.dynasty、单诗.attribution、单诗.image、单诗.alt、单诗.lines、短句.id、短句.text、短句.pinyin，在 docs/content/yong-e/v1/poem.json 录入《咏鹅》，核准署名、曲项读音及四行断句。
- [X] T010 [P] [US1] 制作《咏鹅》原创绘本插图，导出 docs/content/yong-e/v1/images/cover.webp 与 docs/content/yong-e/v1/images/scene.webp，核对红掌与白羽等画面，清理元数据并留存来源。
- [X] T011 [US1] 依据 data-model.md 的 诗单项.id、诗单项.title、诗单项.cover、诗单项.detail，在 docs/content/catalog.json 建立样本索引，核对卡片、详情及插图引用。
- [X] T012 [US1] 在 docs/reader.js 和 docs/index.html 实现封面、卡片、站内地址、返回、正文、默认收起的带调拼音和错误恢复。首页仅请求诗单与所需插图，详情就绪后开放相应操作。
- [X] T013 [US1] 运行 tests/navigation.spec.js 和 tests/layout.spec.js，检查《咏鹅》首行三字作为一行，核对读音与卡片，记录通过项及修复结果至 specs/001-poem-read-along/sample.md。

## 阶段 4 · US2 逐句与整首朗读（P1）

对应 FR-003、FR-004、FR-006、FR-007。独立验收为四句各自可点、整首高亮同步、快速换句无重叠、停止后可重播。

### 先定义测试

- [X] T014 [P] [US2] 在 tests/playback.spec.js 按 contracts/reader.md 覆盖重复点句、快速换句、整首停播、结束复原、缓冲、迟到回调、甲断网重播、未加载乙失败后甲仍可播、联网重试、2 秒提示、15 秒无进展终止、取消和后台恢复。
- [X] T015 [P] [US2] 在 tests/timing.spec.js 用可控播放进度检查时间标记边界、停顿、高亮与暂停恢复，断言一次最多一个声音。

### 选声、制作与播放

- [X] T016 [US2] 在 specs/001-poem-read-along/production.md 引用 T003 已核准的《咏鹅》同一短句和简短讲解样音，记录负责人对 2–3 个免费女声的试听结果。负责人选定并记录候选编号、音色、语速及来源后方可继续。均不满意时，对新候选按 T003 重新验证后再试音。
- [X] T017 [US2] 按 data-model.md 的 短句.audio、单诗.reading、整轨.src、整轨.cues、时间标记.ref、时间标记.startMs、时间标记.endMs，制作 docs/content/yong-e/v1/audio/reading.mp3 和逐句片段，在 docs/content/yong-e/v1/poem.json 校准成品时间标记。
- [X] T018 [US2] 在 docs/player.js 实现单播放器、点击直接启动、播放序号、同句重播、进度同步、按版本和短句复用最近完整载入的音频，落实 contracts/reader.md 的超时、取消与重试规则，处理换诗、隐藏和中断，按 data-model.md 的临时播放状态隔离过期回调。
- [X] T019 [US2] 在 docs/reader.js、docs/styles.css 接入短句按钮、整首与停止、当前行图标和结束反馈，运行 tests/playback.spec.js 与 tests/timing.spec.js，核对四句实听并回归 US1。

## 阶段 5 · US3 原页讲解与亲子互动（P1）

对应 FR-005、FR-009。独立验收为原诗和插图保留，三段依次播放、分别重听，收起后可继续点诗。

### 先定义测试

- [X] T020 [P] [US3] 在 tests/explanation.spec.js 按 contracts/reader.md 覆盖原页展开、三段高亮、分段重听、整段重播、由讲解切回读诗以及收起时对不同播放目标的处理。
- [X] T021 [P] [US3] 在 tests/test_sections.py 检验讲解段顺序、缺失和重复互动、音频引用及时间标记错配，构造错误数据验证提示能定位到具体段落。

### 实现与独立验收

- [X] T022 [US3] 按 data-model.md 的 单诗.sections、讲解段.kind、讲解段.text 在 docs/content/yong-e/v1/poem.json 编写现代文意思、感受和互动，按 FR-009 审查适龄性、句数、诗意及语气。
- [X] T023 [US3] 按 data-model.md 的 讲解段.audio、单诗.explanation、整轨.src、整轨.cues、时间标记.ref、时间标记.startMs、时间标记.endMs，用选定声音生成三段和 docs/content/yong-e/v1/audio/explanation.mp3，逐段复听后回填 docs/content/yong-e/v1/poem.json。
- [X] T024 [US3] 在 docs/reader.js、docs/index.html、docs/styles.css 接入原页讲解、分段按钮、跟随高亮和收起操作，运行 tests/explanation.spec.js 与 tests/test_sections.py，复测展开状态的窄屏布局和单声播放。

## 阶段 6 · US4 审核样本、扩充诗单及维护交付（P2）

对应 FR-007、FR-008、FR-009、FR-012。独立验收为审核者可核对一首完整样本、追溯每首来源，维护者能按说明复现发布包。

### 审核测试与样本确认

- [X] T025 [US4] 先在 specs/001-poem-read-along/sample.md 列出样本验收用例，再按 tests/check_content.py 的样本模式和 US1–US3 测试核对《咏鹅》四行、九个音频、拼音、原创画、三段讲解与切换恢复。按 specs/001-poem-read-along/quickstart.md 的单诗预览流程，依次确认实现、审查、测试并取得该版本公开预览批准。仅发布独立预览目录，在 iPhone 17 微信移动网络实测四句首次与重复速度、切换、高亮、讲解、断网及锁屏恢复。将版本、隐私核查和实测结果写入样本记录，全部达标后方可提交 T026。
- [X] T026 [US4] **暂停并等负责人确认完整《咏鹅》样本。** 在 specs/001-poem-read-along/sample.md 或项目对话分别记录样本内容审核与负责人对真机实测版本的决定和日期，按已批准方案清理预览并检查根站。若要求修改，回到相关任务并重做 T025，得到明确通过后才能勾选。

### 负责人批准后制作其余九首

每项均以 T026 为前置，沿用 T009、T010、T017、T022、T023 的字段规则和已选声线。
每首独立交付正文、带调拼音、原创画两种尺寸、三段讲解、逐句与分段音频、两条整轨和校准标记。
资源置于该诗 v1 目录内的 images/ 和 audio/。按 data-model.md 的每首审核凭据执行文本、注音、全音频、适龄性、互动、图像与隐私核查。各诗先独立留存审核角色、版本、日期、依据和结论，缺项或不合格退回重审。

- [X] T027 [P] [US4] 完成《静夜思》全套内容及资源，写入 docs/content/jing-ye-si/v1/poem.json，核对四行断句和思乡表达。
- [X] T028 [P] [US4] 完成《春晓》全套内容及资源，写入 docs/content/chun-xiao/v1/poem.json，核对鸟鸣、风雨与落花的讲解。
- [X] T029 [P] [US4] 完成《悯农（其二）》全套内容及资源，写入 docs/content/min-nong-2/v1/poem.json，核对篇次和爱惜粮食的温和表达。
- [X] T030 [P] [US4] 完成《画》全套内容及资源，写入 docs/content/hua/v1/poem.json，核对署名争议和画中景物。
- [X] T031 [P] [US4] 完成《小池》全套内容及资源，写入 docs/content/xiao-chi/v1/poem.json，核对树阴写法和露的读音。
- [X] T032 [P] [US4] 完成《村居》全套内容及资源，写入 docs/content/cun-ju/v1/poem.json，核对草长、散学、纸鸢及七言注音排版。
- [X] T033 [P] [US4] 完成《江南》全套内容及资源，写入 docs/content/jiang-nan/v1/poem.json，核对七行和东、西、南、北的分段高亮。
- [X] T034 [P] [US4] 完成《池上》全套内容及资源，写入 docs/content/chi-shang/v1/poem.json，核对浮萍痕迹的解释与画面。
- [X] T035 [P] [US4] 完成《所见》全套内容及资源，写入 docs/content/suo-jian/v1/poem.json，核对林樾读音和牧童由唱到静的转折。
- [X] T036 [US4] 引用 T025–T026 样本审核版本，汇总 T027–T035 的审核结果至 specs/001-poem-read-along/content-review.md，核实十首均有逐项通过记录，按核准顺序更新 docs/content/catalog.json，运行 tests/check_content.py 正式模式，验证全部资源和清单引用。
- [X] T037 [P] [US4] 在 specs/001-poem-read-along/maintenance.md 写明增诗、单段重制与相关整轨重审、更新索引、重新发布和恢复流程，在隔离副本演练加诗，确认仅改内容即可使用。
- [X] T038 [P] [US4] 在 specs/001-poem-read-along/family-guide.md 编写固定链接发送文案和一页家长用法，覆盖选诗、点读、讲解、音量和重试，并说明托管方访问日志。
- [X] T039 [US4] 按 specs/001-poem-read-along/quickstart.md 的 SC-008 清点交付材料，记录完整实现版本、自测和变更记录至 specs/001-poem-read-along/delivery.md，提交负责人确认实现阶段。

## 阶段 7 · 跨功能审查、测试及发布（P0）

以下各节点按序执行。负责人确认前一阶段后再启动下一阶段。保留候选提交、实测环境、通过、失败和未测项。

- [X] T040 审查 docs/player.js、docs/reader.js、docs/index.html、docs/styles.css 和内容变更，对照 FR-001 至 FR-012 检查串音、异常、隐私、可维护性、新增依赖用途、逐首重复逻辑和测试覆盖。在 specs/001-poem-read-along/review.md 逐项写明位置、影响和修复建议。
- [X] T041 依据 specs/001-poem-read-along/review.md 修复问题、补充回归用例并复审，记录修复版本和结论。负责人确认代码审查后才进入正式测试。
- [ ] T042 [P] 按 specs/001-poem-read-along/quickstart.md 在候选版本按 release 模式运行 tests/README.md 中的全套测试，覆盖十首、三个屏宽、故障恢复和内容校验，在 specs/001-poem-read-along/regression.md 记录结果及未测场景。
- [ ] T043 [P] 按 SC-003、SC-006、SC-007 将 docs/content/catalog.json 引用的十首成品与 T036 核准版本逐一比对，复听音频并核对读音、声线和零费用凭据。按 quickstart.md 网络与隐私专项核查公开提交、素材元数据、权限及请求；差异项退回重审，将结论写入 specs/001-poem-read-along/audit.md。
- [ ] T044 对照 specs/001-poem-read-along/spec.md 逐项核对八项成功标准，有缺陷时按 quickstart.md 关联失败证据与修复提交，返回 T040–T041 复审变更，再执行 T042–T043 受影响测试。共用逻辑等变更按指南全量回归，重新取得受影响阶段确认。在 specs/001-poem-read-along/verification.md 标明需正式网址验证的项目。阻断问题清零后提交负责人确认测试与完成度。
- [ ] T045 核查 specs/001-poem-read-along/delivery.md 对应的候选提交、公开仓库变更、原网址、上一可用提交及恢复方案。按 quickstart.md 登记 Android 可用设备及缺口，暂缺时记录负责人对延期补测的明确决定。记录负责人对本次上线版本的明确批准，版本变化须重审受影响项。
- [ ] T046 批准后合入 main 并推送 docs/，按 specs/001-poem-read-along/quickstart.md 检查 Pages 发布来源、实际提交、原网址、首页和音频。异常时按已批准的恢复流程处理并复验。
- [ ] T047 在妈妈的 iPhone 17 上用移动数据从微信进入，维护者电脑离线，逐首验证全部入口、快速切换、返回与独立使用；同机 Safari 复测，依 quickstart.md 至少用一台 Android 真机补测微信及 Chrome，获准延期时跟踪未测项直至复测。在 specs/001-poem-read-along/verification.md 记录 SC-001、SC-002、SC-005 结果和版本。
- [ ] T048 按 specs/001-poem-read-along/quickstart.md 执行 SC-004，十首各选一句，首次和同页重复各十次，分别至少九次在 2 秒和 0.5 秒内出声。记录无声失败及断网、后台、锁屏、来电恢复结果至 specs/001-poem-read-along/verification.md。
- [ ] T049 汇总 specs/001-poem-read-along/verification.md 和交付包，未通过项回到对应阶段修复、重新批准并复验。八项标准通过并收到负责人最终验收确认后，在 specs/001-poem-read-along/delivery.md 登记版本、日期与结论。

## 依赖关系与执行顺序

箭头表示前置完成，括号内可并行，并行组全部完成后才进入下一节点。

| 分组 | 依赖图 |
| --- | --- |
| 准备及基础 | T001 → (T002、T003) → T004 → (T005、T006) |
| US1 | 基础完成 → (T007、T008) → (T009、T010) → T011 → T012 → T013 |
| US2 | US1 → (T014、T015) → T016 选声确认 → T017 → T018 → T019 |
| US3 | US2 → (T020、T021) → T022 → T023 → T024 |
| US4 | US3 → T025 → T026 样本确认 → (T027 至 T035) → T036 → (T037、T038) → T039 |
| 审查及验收 | T039 → T040 → T041 → (T042、T043) → T044 → T045 上线批准 → T046 → T047 → T048 → T049 |

### 各故事的并行示例

- US1 在测试条件就绪后，可同时校对《咏鹅》正文和制作插图，随后汇合到索引。
- US2 在选诗可用后，可分别编写播放行为和时间边界测试。
- US3 在播放器可用后，可同时验证界面交互和讲解内容结构。
- US4 在样本批准后，可同时制作《静夜思》和《春晓》。各自只写单诗目录，共用索引由 T036 统一更新。

## 交付策略

最小可验收版本为 T001–T026 的完整《咏鹅》体验，使用单独批准的微信真机预览验收。
T027–T039 扩展至十首并提交正式实现。T040–T049 分别完成审查、测试、上线批准、发布和真机验收。
每次返工按受影响范围更新记录。未实际执行的验收保留未勾选状态。
