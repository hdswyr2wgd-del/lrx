# 增诗与重制说明

本页页面与播放逻辑对所有诗共用，新增一首诗只改内容和诗单，无需改动代码。

## 增加一首诗

1. 在 `docs/content/` 下新建 `诗标识/v1/` 目录，含 `poem.json`、`images/`、`audio/`。
2. `poem.json` 按 [data-model.md](data-model.md) 填写：正文分句、逐字拼音、三段讲解、
   逐句与分段音频路径、两条整轨及时间标记。
3. 用选定女声合成逐句、三段与两条整轨，校准时间标记后回填 `poem.json`。
4. 在 `docs/content/catalog.json` 的 `poems` 数组按顺序追加一项 `id/title/cover/detail`。
5. 运行 `tests/check_content.py --mode release`，全部通过后按[发布说明](quickstart.md)推送。

## 重制单段音频

只重新合成受影响片段后，重做相关整轨并校准时间标记；改文案或读音时，把受影响的
片段、整轨与时间标记一并更新，再跑 release 校验。

## 发布与恢复

合并到 `main` 前取得负责人确认；发布前核对提交、素材元数据与隐私。出现回归时按
[quickstart.md](quickstart.md) 的发布与恢复流程回退到上一可用版本。
