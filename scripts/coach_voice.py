# -*- coding: utf-8 -*-
"""生成小狐陪练语音：英文短句用 Gemini 3.8 Flash TTS（Sulafat 温柔美音老师），中文引导用 XiaoxiaoNeural。"""
import asyncio
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

import edge_tts
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
FOLDER = ROOT / "assets" / "audio" / "coach"
FFMPEG = shutil.which("ffmpeg") or r"D:\nvzhuang\tools\ffmpeg.exe"
GEMINI_CLI = shutil.which("gemini-api") or r"C:\Users\86138\.local\bin\gemini-api.exe"
WORK_SR = 24000

CN_LINES = {
    "intro": "嗨，跟小狐听一听。",
    "find": "听音，找图片。",
    "help": "跟着星星，再听听。",
    "try": "找到啦！太棒了！",
    "say": "小声跟我说一句吧。",
    "done": "谢谢你陪我玩！下次见。",
}

WORDS = (
    "cat dog rabbit bird fish panda apple banana cake eye ear hand "
    "tiger lion monkey tree flower sun elephant fox giraffe duck bear butterfly"
).split()

EN_LINES = {
    w: (f"Touch your {w}." if 9 <= i < 12 else f"I see {'an ' if w in ('apple', 'elephant') else 'a '}{w}.")
    for i, w in enumerate(WORDS)
}

EN_STYLE = (
    "Warm, patient, cheerful elementary school English teacher reading a short simple "
    "English sentence to a 9-year-old child. Crisp standard American English, gentle encouraging tone."
)


def encode_trimmed_mp3(wav_path: pathlib.Path, out_mp3: pathlib.Path) -> None:
    res = subprocess.run(
        [FFMPEG, "-v", "error", "-i", str(wav_path), "-f", "f32le", "-ac", "1", "-ar", str(WORK_SR), "pipe:1"],
        capture_output=True,
        check=True,
    )
    pcm = np.frombuffer(res.stdout, dtype=np.float32)
    peak = max(float(np.max(np.abs(pcm))), 1e-4)
    pcm = pcm / peak * 0.88
    win = max(1, int(0.003 * WORK_SR))
    env = np.convolve(np.abs(pcm), np.ones(win, dtype=np.float32) / win, mode="same")
    s = max(0, int(np.flatnonzero(env > 0.008)[0]) - int(0.006 * WORK_SR))
    e = min(pcm.size, int(np.flatnonzero(env > 0.005)[-1]) + int(0.030 * WORK_SR))
    clip = pcm[s:e].copy()
    tmp = out_mp3.with_suffix(".tmp.mp3")
    subprocess.run(
        [FFMPEG, "-y", "-v", "error", "-f", "f32le", "-ar", str(WORK_SR), "-ac", "1", "-i", "pipe:0",
         "-codec:a", "libmp3lame", "-b:a", "64k", "-write_xing", "1", str(tmp)],
        input=clip.tobytes(),
        capture_output=True,
        check=True,
    )
    os.replace(tmp, out_mp3)


def synth_en_one(item: tuple[str, str]) -> str:
    k, text = item
    out_mp3 = FOLDER / f"{k}.mp3"
    for attempt in range(1, 5):
        tmp = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
                tmp = pathlib.Path(tf.name)
            r = subprocess.run(
                [
                    GEMINI_CLI, "tts", text,
                    "--model", "gemini-3.8-flash-tts",
                    "--voice", "Sulafat",
                    "--language", "en-US",
                    "--style", EN_STYLE,
                    "--out", str(tmp),
                ],
                capture_output=True,
                text=True,
                timeout=45,
            )
            if r.returncode != 0:
                raise RuntimeError(r.stderr.strip() or r.stdout.strip())
            encode_trimmed_mp3(tmp, out_mp3)
            return k
        except Exception as exc:
            if attempt == 4:
                raise RuntimeError(f"coach {k} failed: {exc}") from exc
            time.sleep(1.2 * attempt)
        finally:
            if tmp and tmp.exists():
                tmp.unlink(missing_ok=True)
    return k


async def ensure_cn(force_cn: bool = False) -> None:
    for k, text in CN_LINES.items():
        p = FOLDER / f"{k}.mp3"
        if p.exists() and not force_cn:
            continue
        raw = b"".join([
            v["data"]
            async for v in edge_tts.Communicate(text, "zh-CN-XiaoxiaoNeural", rate="+5%").stream()
            if v["type"] == "audio"
        ])
        p.write_bytes(raw)
        print(f"cn:{k}", flush=True)


def main() -> None:
    FOLDER.mkdir(parents=True, exist_ok=True)
    asyncio.run(ensure_cn(force_cn="--force-cn" in sys.argv))
    print(f"正在用 Gemini Sulafat 重录 {len(EN_LINES)} 句小狐英文陪练短句...", flush=True)
    with ThreadPoolExecutor(6) as pool:
        for done_k in pool.map(synth_en_one, EN_LINES.items()):
            print(f"en:{done_k}", flush=True)
    print("COACH_VOICE_OK", flush=True)


if __name__ == "__main__":
    main()
