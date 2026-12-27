# -*- coding: utf-8 -*-
"""
词库 -> 录音 + 清单 + 离线单页版。改完 data/units/*.json 后运行：python scripts/build_assets.py

每个单词三段音频：
  spells/    整词的字母一口气念完（"O N E" 只合成一次），清单里带每个字母的起始毫秒，页面据此点亮字母
  words/     整词
  meanings/  中文释义
另有 letters/ 26 个单字母，给“单独点一个字母”和拼写闯关用。

为什么不把 26 个字母拼起来念单词：字母单独合成会句句下坠，放进逗号列表又会句句上扬，
拼在一起音调忽高忽低。整词一次合成，语调才是连贯的。

data/audio_build.json 记录每个文件是用什么文本、发音人、语速做的：没变就跳过，变了才重录。
加 --force 全部重录。
"""
import asyncio
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import edge_tts
import numpy as np

import build_single_html

ROOT = Path(__file__).resolve().parent.parent
UNITS_DIR = ROOT / "data" / "units"
AUDIO_DIR = ROOT / "assets" / "audio"
MANIFEST_PATH = ROOT / "data" / "deck_manifest.json"
BUILD_LOG_PATH = ROOT / "data" / "audio_build.json"
JS_DATA_PATH = ROOT / "js" / "deck_data.js"

FFMPEG = shutil.which("ffmpeg") or r"D:\nvzhuang\tools\ffmpeg.exe"
EN_VOICE = "en-US-AriaNeural"
CN_VOICE = "zh-CN-XiaoxiaoNeural"
SPELL_RATE = "-10%"  # 拼读语速，想再慢一点就改成 -20% 重新运行
LETTER_RATE = "-10%"
WORD_RATE = "-4%"
MEANING_RATE = "+5%"

# 这几个词单独合成时念不准（cat 像 Kate，cute 像 hute，mum 含糊），放进短句里念，再切出最后一个词
WORD_CARRIERS = {
    "cat": "cat, cat.",
    "cute": "so cute!",
    "mum": "mum, mum.",
}

# 合成服务给的字母时间戳比真正出声平均早这么多（对 279 处起音明确的字母实测的中位数）
TTS_MARK_EARLY_SEC = 0.077

CONCURRENCY = 12
WORK_SR = 24000
MEASURE_SR = 48000


def slugify_word(word: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "_", word.strip().lower()).strip("_")
    h = hashlib.md5(word.strip().lower().encode("utf-8")).hexdigest()[:6]
    return f"{s}_{h}" if s else h


def hash_meaning(text: str) -> str:
    return f"m_{hashlib.md5(text.strip().encode('utf-8')).hexdigest()[:10]}"


def letters_of(word: str) -> list[str]:
    return [c.lower() for c in word if "a" <= c.lower() <= "z"]


# ---------------------------------------------------------------------------
# 波形处理
# ---------------------------------------------------------------------------
def decode_pcm(source: bytes | Path, sr: int) -> np.ndarray:
    from_bytes = isinstance(source, bytes)
    res = subprocess.run(
        [FFMPEG, "-v", "error", "-i", "pipe:0" if from_bytes else str(source),
         "-f", "f32le", "-ac", "1", "-ar", str(sr), "pipe:1"],
        input=source if from_bytes else None,
        capture_output=True,
        check=True,
    )
    return np.frombuffer(res.stdout, dtype=np.float32)


def envelope(pcm: np.ndarray, win_sec: float) -> np.ndarray:
    win = max(1, int(win_sec * WORK_SR))
    return np.convolve(np.abs(pcm), np.ones(win, dtype=np.float32) / win, mode="same")


def silent_runs(env: np.ndarray, threshold: float) -> list[tuple[int, int]]:
    edges = np.flatnonzero(np.diff(np.r_[False, env < threshold, False].astype(np.int8)))
    return list(zip(edges[::2].tolist(), edges[1::2].tolist()))


def true_onsets(pcm: np.ndarray, starts_sec: list[float]) -> list[float]:
    """把合成服务给的时间戳校正到真正出声的位置：字母前有停顿就取停顿结束处，连着念的按平均值后移。"""
    env = envelope(pcm / max(float(np.max(np.abs(pcm))), 1e-4), 0.004)
    run_ends = np.array([e / WORK_SR for s, e in silent_runs(env, 0.02) if e - s >= 0.02 * WORK_SR])
    onsets = []
    for t in starts_sec:
        guess = t + TTS_MARK_EARLY_SEC
        near = run_ends[np.abs(run_ends - guess) <= 0.09]
        onsets.append(float(near[np.argmin(np.abs(near - guess))]) if near.size else guess)
    return onsets


def cut_before_last_word(pcm: np.ndarray, words: list[tuple[float, str]]) -> np.ndarray:
    """切掉最后一个词之前的内容。词前有停顿就在停顿正中间切，没有停顿就按校正后的时间戳切。"""
    last = int((words[-1][0] + TTS_MARK_EARLY_SEC) * WORK_SR)
    env = envelope(pcm / max(float(np.max(np.abs(pcm))), 1e-4), 0.004)
    first = int(np.argmax(env > 0.015))  # 从真正出声处找起，否则会把开头的空白当成停顿
    pauses = silent_runs(env[first:last + int(0.05 * WORK_SR)], 0.012)
    longest = max(((e - s, (s + e) // 2) for s, e in pauses), default=(0, 0))
    cut = first + longest[1] if longest[0] >= 0.04 * WORK_SR else last
    return pcm[cut:]


def trim_and_encode(pcm: np.ndarray, out_mp3: Path) -> float:
    """统一峰值、剪掉首尾静音、加极短淡入淡出后编码。返回剪掉的开头有多少秒。"""
    peak = float(np.max(np.abs(pcm))) if pcm.size else 0.0
    if peak < 1e-4:
        raise RuntimeError(f"没有声音：{out_mp3}")
    pcm = pcm / peak * 0.86
    env = envelope(pcm, 0.002)
    start = max(0, int(np.flatnonzero(env > 0.006)[0]) - int(0.004 * WORK_SR))
    end = min(pcm.size, int(np.flatnonzero(env > 0.004)[-1]) + int(0.028 * WORK_SR))
    clip = pcm[start:end].copy()

    fade_in, fade_out = int(0.003 * WORK_SR), int(0.014 * WORK_SR)
    clip[:fade_in] *= np.linspace(0.0, 1.0, fade_in, dtype=np.float32)
    clip[-fade_out:] *= np.linspace(1.0, 0.0, fade_out, dtype=np.float32)

    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    tmp = out_mp3.with_suffix(".tmp.mp3")
    subprocess.run(
        [FFMPEG, "-y", "-v", "error", "-f", "f32le", "-ar", str(WORK_SR), "-ac", "1", "-i", "pipe:0",
         "-codec:a", "libmp3lame", "-b:a", "64k", "-write_xing", "1", str(tmp)],
        input=clip.tobytes(),
        capture_output=True,
        check=True,
    )
    os.replace(tmp, out_mp3)
    return start / WORK_SR


# ---------------------------------------------------------------------------
# 合成
# ---------------------------------------------------------------------------
async def synthesize(text: str, voice: str, rate: str) -> tuple[np.ndarray, list[tuple[float, str]]]:
    """返回 (波形, [(每个词的起始秒, 词)])，网络抖动时重试。"""
    for attempt in range(1, 5):
        try:
            audio, words = bytearray(), []
            async for chunk in edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary").stream():
                if chunk["type"] == "audio":
                    audio += chunk["data"]
                elif chunk["type"] == "WordBoundary":
                    words.append((chunk["offset"] / 1e7, chunk["text"]))
            return await asyncio.to_thread(decode_pcm, bytes(audio), WORK_SR), words
        except Exception as exc:
            if attempt == 4:
                raise RuntimeError(f"合成失败 {text!r}: {exc}") from exc
            await asyncio.sleep(0.7 * attempt)


def clip_job(kind: str, name: str, text: str, voice: str, rate: str) -> dict:
    """kind: spell 要逐字母时间戳；last 只留最后一个词；whole 整段都要。"""
    folder = {"spell": "spells", "letter": "letters", "word": "words", "carrier": "words", "meaning": "meanings"}[kind]
    mode = {"spell": "spell", "letter": "last", "carrier": "last"}.get(kind, "whole")
    return {
        "path": AUDIO_DIR / folder / f"{name}.mp3",
        "text": text, "voice": voice, "rate": rate, "mode": mode,
        "recipe": f"{mode}|{voice}|{rate}|{text}",
    }


async def run_job(sem: asyncio.Semaphore, job: dict) -> dict:
    async with sem:
        pcm, words = await synthesize(job["text"], job["voice"], job["rate"])
        if job["mode"] == "last":
            pcm = cut_before_last_word(pcm, words)
        trimmed_sec = await asyncio.to_thread(trim_and_encode, pcm, job["path"])
    entry = {"recipe": job["recipe"]}
    if job["mode"] == "spell":
        spoken = [w for _, w in words]
        if spoken != job["text"].split():
            raise RuntimeError(f"{job['text']!r} 没有按字母逐个念出来：{spoken}")
        onsets = true_onsets(pcm, [t for t, _ in words])
        entry["marksMs"] = [0] + [round((t - trimmed_sec) * 1000) for t in onsets[1:]]
    return entry


def describe_clip(path: Path, entry: dict) -> dict:
    data = path.read_bytes()
    duration_ms = round(decode_pcm(path, MEASURE_SR).size / MEASURE_SR * 1000, 2)
    if duration_ms <= 20:
        raise RuntimeError(f"音频过短：{path} {duration_ms}ms")
    meta = {
        "path": path.relative_to(ROOT).as_posix(),
        # 内容指纹。页面拿它拼在网址后面，音频一变网址就变，浏览器不会再放缓存里的旧录音
        "v": hashlib.md5(data).hexdigest()[:8],
        "bytes": len(data),
        "durationMs": duration_ms,
    }
    if "marksMs" in entry:
        meta["marksMs"] = entry["marksMs"]
    return meta


async def build_all(force: bool = False) -> None:
    t0 = time.time()
    units = [json.loads(p.read_text(encoding="utf-8")) for p in sorted(UNITS_DIR.glob("*.json"))]
    if not units:
        raise RuntimeError(f"{UNITS_DIR} 下没有单元文件")
    units.sort(key=lambda u: (u.get("order", 999), u["unitId"]))

    jobs: dict[str, dict[str, dict]] = {"letters": {}, "spells": {}, "words": {}, "meanings": {}}
    for ch in "abcdefghijklmnopqrstuvwxyz":
        jobs["letters"][ch] = clip_job("letter", ch, f"{ch.upper()}; {ch.upper()}.", EN_VOICE, LETTER_RATE)
    for item in (w for u in units for w in u["words"]):
        word, meaning = item["word"].strip(), item["meaningSpeak"].strip()
        key, slug = word.lower(), slugify_word(word)
        jobs["spells"][key] = clip_job("spell", slug, " ".join(letters_of(word)).upper(), EN_VOICE, SPELL_RATE)
        if key in WORD_CARRIERS:
            jobs["words"][key] = clip_job("carrier", slug, WORD_CARRIERS[key], EN_VOICE, WORD_RATE)
        else:
            jobs["words"].setdefault(key, clip_job("word", slug, word, EN_VOICE, WORD_RATE))
        jobs["meanings"][meaning] = clip_job("meaning", hash_meaning(meaning), meaning, CN_VOICE, MEANING_RATE)

    log = json.loads(BUILD_LOG_PATH.read_text(encoding="utf-8")) if BUILD_LOG_PATH.is_file() else {}
    rel = lambda job: job["path"].relative_to(ROOT).as_posix()  # noqa: E731
    all_jobs = [j for group in jobs.values() for j in group.values()]
    todo = [j for j in all_jobs
            if force or not j["path"].is_file() or log.get(rel(j), {}).get("recipe") != j["recipe"]]
    print(f"共 {len(all_jobs)} 段音频，需要录制 {len(todo)} 段 ...", flush=True)

    sem = asyncio.Semaphore(CONCURRENCY)
    results = await asyncio.gather(*(run_job(sem, j) for j in todo), return_exceptions=True)
    failed = []
    for job, res in zip(todo, results):
        if isinstance(res, BaseException):
            failed.append(str(res))
        else:
            log[rel(job)] = res
    # 先存下已录好的，失败重跑时不用从头来
    log = {rel(j): log[rel(j)] for j in all_jobs if rel(j) in log}
    BUILD_LOG_PATH.write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding="utf-8")
    if failed:
        raise RuntimeError(f"{len(failed)} 段失败，清单未更新：\n  " + "\n  ".join(failed))

    with ThreadPoolExecutor(8) as pool:
        audio = {
            name: dict(zip(group, pool.map(lambda j: describe_clip(j["path"], log[rel(j)]), group.values())))
            for name, group in jobs.items()
        }

    out_units = []
    for unit in units:
        words = []
        for idx, item in enumerate(unit["words"]):
            word, meaning = item["word"].strip(), item["meaningSpeak"].strip()
            key, letters = word.lower(), letters_of(word)
            words.append({
                "id": f"{unit['unitId']}__{idx:02d}_{re.sub(r'[^a-z0-9]+', '_', key).strip('_')}",
                "word": word,
                "wordKey": key,
                "ipa": item.get("ipa", ""),
                "syllables": item.get("syllables") or [word],
                "letters": letters,
                "letterCount": len(letters),
                "isLongWord": len(letters) >= 6,
                "meaningSpeak": meaning,
                "meaningFull": item.get("meaningFull", meaning),
                "page": item.get("page", ""),
                "example": item.get("example", ""),
                "exampleCn": item.get("exampleCn", ""),
                "spellAudio": audio["spells"][key],
                "wordAudio": audio["words"][key],
                "meaningAudio": audio["meanings"][meaning],
            })
        out_units.append({
            "unitId": unit["unitId"],
            "order": unit.get("order", 0),
            "badge": unit.get("badge", ""),
            "title": unit["title"],
            "subtitle": unit.get("subtitle", ""),
            "theme": unit.get("theme", "#2563EB"),
            "wordCount": len(words),
            "words": words,
        })

    clips = [m for group in audio.values() for m in group.values()]
    manifest = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "voices": {"en": EN_VOICE, "zh": CN_VOICE},
        "summary": {
            "unitCount": len(out_units),
            "totalCards": sum(u["wordCount"] for u in out_units),
            "totalAudioFiles": len(clips),
            "totalAudioBytes": sum(m["bytes"] for m in clips),
        },
        "audio": audio,
        "units": out_units,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    JS_DATA_PATH.write_text(
        "// 由 scripts/build_assets.py 生成，不要手改\n"
        f"window.SPELL_DECK_MANIFEST = {json.dumps(manifest, ensure_ascii=False, separators=(',', ':'))};\n",
        encoding="utf-8",
    )
    print(f"完成：{len(clips)} 段音频，{manifest['summary']['totalAudioBytes'] / 1048576:.1f} MB，用时 {time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    asyncio.run(build_all(force="--force" in sys.argv))
    build_single_html.main()
