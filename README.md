# 人教 PEP 三年级英语上册 · 单词点读

点一下单词：先拼字母 O N E，再读 one，最后揭晓中文“一”。单独点某个字母只念那个字母。另有“拼写闯关”：听音补字母、打乱字母拼全词。

## 怎么打开

- **电脑**：双击 [启动点读系统.bat](启动点读系统.bat)，会自动打开扫码页。用的时候不要关那个黑色窗口。
- **手机 / 平板**：连同一个 Wi-Fi，扫码页上的二维码一扫就能用。
- **不联网**：把 `PEP三年级英语点读机_手机离线单页版.html` 发到手机，用浏览器打开。

点读和闯关记录存在各自设备的浏览器里，刷新不会丢；页面上的“清空记录”可以清掉当前单元的。

## 加单词、改单词

1. 改 `data/units/` 里的 `.json`，一个文件是一个单元。新单元照着现有文件抄一份再改。
2. 运行：

   ```powershell
   python scripts/build_assets.py
   ```

   只录新增和改过的词，录完会一起更新离线单页版。
3. 刷新页面。

想改声音，改 `scripts/build_assets.py` 开头的几行再运行同一条命令：

| 设置 | 作用 |
|---|---|
| `SPELL_RATE` | 拼字母的语速，想慢一点改成 `-20%` |
| `EN_VOICE` | 英文发音人，现在是美音；英音可以用 `en-GB-SoniaNeural` |
| `WORD_CARRIERS` | 单独念不准的词，放进短句里录再切出来 |

只改了页面或样式时，运行 `python scripts/build_single_html.py` 更新离线单页版。

## 测试

```powershell
python tests/verify_all.py
```

用真浏览器跑一遍点读、闯关、手机布局、重录后刷新、离线版等，约 40 秒，有问题会报哪一项失败。

网址后面加 `?debug`，页面底部会显示每个字母的播放时间，排查声音和画面对不上时用。

## 目录

| 位置 | 内容 |
|---|---|
| `index.html` `css/` `js/` | 页面 |
| `data/units/` | 词库，手工维护 |
| `assets/audio/`、`data/deck_manifest.json`、`data/audio_build.json`、`js/deck_data.js` | 由 `build_assets.py` 生成，不要手改 |
| `scripts/server.js` | 本机服务，启动脚本用的就是它 |

需要：Node；Python 装好 `edge-tts`、`numpy`（测试另需 `playwright`）；ffmpeg。录音时要联网。
