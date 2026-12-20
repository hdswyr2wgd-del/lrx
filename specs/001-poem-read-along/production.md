# T003 · 《咏鹅》免费女声可行性验证

2026-12-20 在本地处理器上完成三份试听样本。模型推理及播放服务费用均为 0 元。
试听对象为「鹅，鹅，鹅，曲项向天歌。」和「大白鹅，弯着长长的脖子，朝着天空唱歌。」

## 负责人选声记录

2026-12-20，负责人选定 B 款「小艺」（Kokoro-82M v1.0，zf_xiaoyi）用于朗读和讲解，排除 A 款「小贝」。
以 B-xiaoyi.mp3 为试听基准，合成速度 0.86，后处理速度 0.84 倍。T016 沿用此选择并核对样本版本。
试听文件 SHA-256 为 3ba797237b2ab8a2d2ca7d2a52ed7d6845eacb0505026485bc63b2e5fd1939d0。

2026-12-20 线上试用反馈语速偏快，负责人复核候选后仍选 B 款「小艺」，改为慢速不变调：
合成速度 0.84，后处理速度 0.72 倍。十首 93 段音频已按此参数重新合成并通过 release 校验。

## 实测

| 候选 | 音色与文件 | 两段合成耗时 | 成品时长 | 音色文件 / MP3 的 SHA-256 前 12 位 |
| --- | --- | --- | --- | --- |
| A | zf_xiaobei · A-xiaobei.mp3 | 14.55 秒 | 8.83 秒 | 5dde6e1c9c4f / 834e383925db |
| B | zf_xiaoyi · B-xiaoyi.mp3 | 14.62 秒 | 7.37 秒 | bc1555c5c486 / 3ba797237b2a |
| C | zf_xiaoxiao · C-xiaoxiao.mp3 | 15.68 秒 | 7.69 秒 | 03adb5d5e3dd / 4fa41b96aeff |

三份均通过解码和试听。A 节奏最慢，B 偏童声，C 柔和清晰。首轮含较长首尾静音，
已裁剪并统一停顿。ffprobe 核实均为单声道 24 kHz、64 kbps MP3，解码峰值均低于满幅。
耗时为单次本机生成时间，网页点播使用已生成的文件。

原文「曲项」自动注音即为 qū xiàng。另在音素层构造 qǔ 的错误声调作对照，
将第三声改回第一声，验证结果与核准音素序列完全一致。成品固定输入 qu1 xiang4，
三份试听均按「曲项向天歌」发音。页面正文保持原字。

## 环境与复现

- Windows 10 专业版，Ryzen 5 5600U，系统可见内存约 7.3 GiB，开始时磁盘可用约 43 GiB。
- 独立 Python 3.12.14 环境。ONNX Runtime 1.20.1 使用 CPU 三线程，加载本机已有的
  Microsoft C++ 运行库目录。NumPy 2.2.6、Misaki 0.9.4、pypinyin 0.55.0、
  jieba 0.42.1、cn2an 0.5.24、ordered-set 4.1.0、SoundFile 0.14.0。
- 采用 Kokoro-82M v1.0 量化模型 model_quantized.onnx（摘要前缀 fbae9257e1e0）、
  同源 tokenizer.json 及三个音色文件。输入速度 0.86，诗句与讲解独立合成。
- 本机原有精简 FFmpeg 无法解码 WAV，改用 imageio-ffmpeg 0.8.2 内置 FFmpeg 9.0.2，
  裁剪首尾后按 0.84 倍速处理，响度目标 −18 LUFS，峰值上限 −2 dBTP。
  由 @ffprobe-installer/win32-x64 5.1.0 的 ffprobe（2023-02-13）复核。
- 同机复现时在项目根目录运行下列命令。脚本、依赖、权重和样音仅存于本地忽略目录。

```powershell
$env:PYTHONIOENCODING = 'utf-8'
.\.venv\Scripts\python.exe .local\render.py
Get-FileHash .local\samples\*.mp3
```

## 分发核查

2026-12-20 核对原模型、量化仓库及三款普通话预设女声。模型及转换仓库标注 Apache-2.0，
三份音色取自同一仓库的 voices 目录。未发现针对这三个预设或本项目生成音频的另行收费、
强制成品署名或公开播放限制。拟采用核准的古诗和自写讲解，仅托管成品，保留合成来源与版本记录。
不含真人克隆或家庭录音。当前仅供本地试听，实际公开版本须按 T025 另行核准。

- [原始模型及训练说明](https://huggingface.co/hexgrad/Kokoro-82M) · [音色表](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md)
- [量化模型许可](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) · [音色文件](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/main/voices)
- 本地依赖元数据核对结果为 ONNX Runtime、jieba、pypinyin、cn2an 及 ordered-set 使用 MIT，
  Misaki 使用 Apache-2.0，NumPy、SoundFile 和 imageio-ffmpeg 使用 BSD 系列许可。
  制作工具只在本地运行。若后续分发软件或权重，另按各自许可核对版权声明与随附文件。
