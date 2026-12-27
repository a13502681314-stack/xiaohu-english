# -*- coding: utf-8 -*-
"""
词库 -> Gemini 3.8 Flash TTS（Sulafat 温柔小学美音老师）录音 + 清单 + 离线单页版。
改完 data/units/*.json 后运行：python scripts/build_assets.py

音频结构：
  letters/   26 个标准独立单字母（通过 4 组完整字母表朗读精准切出，保证 A/I/O/Z 100% 读准且音高统一）
  spells/    整词逐字母清晰拼读（Gemini Sulafat 朗读 + 声学静音谷精准对齐 + 压缩多余静音至 150ms 黄金节拍）
  words/     整词清晰读音（Gemini Sulafat）
  meanings/  中文释义（Edge zh-CN-XiaoxiaoNeural）

data/audio_build.json 记录每段配方；没变就跳过，变了才重录。加 --force 全部重录。
"""
import asyncio
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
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
GEMINI_CLI = shutil.which("gemini-api") or r"C:\Users\86138\.local\bin\gemini-api.exe"

EN_ENGINE = "gemini-3.8-flash-tts"
EN_VOICE = "Sulafat"
EN_LANG = "en-US"
CN_VOICE = "zh-CN-XiaoxiaoNeural"
MEANING_RATE = "+5%"

STYLE_ALPHABET = (
    "Warm, patient, cheerful elementary school English teacher reciting the English alphabet "
    "to a 9-year-old child. Crisp standard American English. Pronounce each exact alphabet "
    "letter name clearly and distinctly with a clean short pause after every letter."
)
STYLE_SPELL = (
    "Warm, patient, cheerful elementary school English teacher spelling an English word "
    "letter by letter to a 9-year-old child. Crisp standard American English. Pronounce every "
    "letter name clearly and distinctly with a brief clean pause between every letter."
)
STYLE_WORD = (
    "Warm, patient, cheerful elementary school English teacher pronouncing one single English "
    "vocabulary word clearly to a 9-year-old child. Crisp standard American English, steady friendly tone."
)

ALPHABET_GROUPS = [
    ["a", "b", "c", "d", "e", "f", "g"],
    ["h", "i", "j", "k", "l", "m", "n"],
    ["o", "p", "q", "r", "s", "t"],
    ["u", "v", "w", "x", "y", "z"],
]

CONCURRENCY = 6
WORK_SR = 24000
MEASURE_SR = 48000
SPELL_GAP_SEC = 0.145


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
def decode_pcm(source: bytes | Path, sr: int = WORK_SR) -> np.ndarray:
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


def trim_pcm(pcm: np.ndarray, pad_head: float = 0.006, pad_tail: float = 0.028) -> np.ndarray:
    peak = float(np.max(np.abs(pcm))) if pcm.size else 0.0
    if peak < 1e-4:
        raise RuntimeError("音频静音或能量过低")
    norm = pcm / peak * 0.88
    env = envelope(norm, 0.003)
    nz_head = np.flatnonzero(env > 0.008)
    nz_tail = np.flatnonzero(env > 0.005)
    if not nz_head.size or not nz_tail.size:
        raise RuntimeError("未检测到有效语音段")
    start = max(0, int(nz_head[0]) - int(pad_head * WORK_SR))
    end = min(norm.size, int(nz_tail[-1]) + int(pad_tail * WORK_SR))
    clip = norm[start:end].copy()
    fi = min(int(0.004 * WORK_SR), clip.size // 4)
    fo = min(int(0.016 * WORK_SR), clip.size // 4)
    if fi > 1:
        clip[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)
    if fo > 1:
        clip[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)
    return clip


def encode_mp3(pcm: np.ndarray, out_mp3: Path) -> None:
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    tmp = out_mp3.with_suffix(".tmp.mp3")
    subprocess.run(
        [FFMPEG, "-y", "-v", "error", "-f", "f32le", "-ar", str(WORK_SR), "-ac", "1", "-i", "pipe:0",
         "-codec:a", "libmp3lame", "-b:a", "64k", "-write_xing", "1", str(tmp)],
        input=pcm.astype(np.float32).tobytes(),
        capture_output=True,
        check=True,
    )
    os.replace(tmp, out_mp3)


def segment_speech_islands(pcm: np.ndarray, expected: int) -> list[tuple[int, int]] | None:
    """在能量包络上检测 expected 个独立发声岛（字母）。"""
    peak = max(float(np.max(np.abs(pcm))), 1e-4)
    norm = pcm / peak
    for thresh, merge_ms, min_dur_ms in [
        (0.018, 65, 85),
        (0.025, 55, 75),
        (0.014, 75, 90),
        (0.032, 45, 70),
    ]:
        env = envelope(norm, 0.014)
        active = env > thresh
        edges = np.flatnonzero(np.diff(np.r_[False, active, False].astype(np.int8)))
        raw = list(zip(edges[::2].tolist(), edges[1::2].tolist()))
        merged = []
        gap_samples = int(merge_ms / 1000.0 * WORK_SR)
        for s, e in raw:
            if merged and (s - merged[-1][1]) < gap_samples:
                merged[-1] = (merged[-1][0], e)
            else:
                merged.append((s, e))
        min_samples = int(min_dur_ms / 1000.0 * WORK_SR)
        islands = [(s, e) for s, e in merged if (e - s) >= min_samples]
        if len(islands) == expected:
            return islands
    return None


def stitch_letter_clips(clips: list[np.ndarray], gap_sec: float = SPELL_GAP_SEC) -> tuple[np.ndarray, list[int]]:
    """将多个独立字母波形按黄金节拍无缝拼接，返回 (总波形, 每个字母精确起音毫秒 marksMs)。"""
    gap = np.zeros(int(gap_sec * WORK_SR), dtype=np.float32)
    parts = []
    marks_ms = []
    cursor = 0
    for idx, clip in enumerate(clips):
        c = trim_pcm(clip, pad_head=0.005, pad_tail=0.022)
        marks_ms.append(round(cursor / WORK_SR * 1000))
        parts.append(c)
        cursor += c.size
        if idx < len(clips) - 1:
            parts.append(gap)
            cursor += gap.size
    return np.concatenate(parts), marks_ms


# ---------------------------------------------------------------------------
# 合成后端：Gemini 3.8 Flash TTS（英文） + Edge TTS（中文）
# ---------------------------------------------------------------------------
def synth_gemini_sync(text: str, style: str) -> np.ndarray:
    last_err = None
    for attempt in range(1, 5):
        tmp_path = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
                tmp_path = Path(tf.name)
            res = subprocess.run(
                [
                    GEMINI_CLI, "tts", text,
                    "--model", EN_ENGINE,
                    "--voice", EN_VOICE,
                    "--language", EN_LANG,
                    "--style", style,
                    "--out", str(tmp_path),
                ],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=45,
            )
            if res.returncode != 0:
                raise RuntimeError(f"gemini-api exit {res.returncode}: {res.stderr.strip() or res.stdout.strip()}")
            pcm = decode_pcm(tmp_path, WORK_SR)
            if pcm.size < int(0.12 * WORK_SR):
                raise RuntimeError("返回音频过短")
            return pcm
        except Exception as exc:
            last_err = exc
            time.sleep(1.2 * attempt)
        finally:
            if tmp_path and tmp_path.exists():
                try:
                    tmp_path.unlink()
                except OSError:
                    pass
    raise RuntimeError(f"Gemini TTS 失败 {text!r}: {last_err}")


async def synth_edge_cn(text: str) -> np.ndarray:
    for attempt in range(1, 5):
        try:
            audio = bytearray()
            async for chunk in edge_tts.Communicate(text, CN_VOICE, rate=MEANING_RATE).stream():
                if chunk["type"] == "audio":
                    audio += chunk["data"]
            return await asyncio.to_thread(decode_pcm, bytes(audio), WORK_SR)
        except Exception as exc:
            if attempt == 4:
                raise RuntimeError(f"Edge 中文合成失败 {text!r}: {exc}") from exc
            await asyncio.sleep(0.8 * attempt)


# ---------------------------------------------------------------------------
# 26 个单字母：按 4 组完整字母表朗读精准切出，保证标准且音高一致
# ---------------------------------------------------------------------------
def build_alphabet_letters(log: dict, force: bool) -> None:
    recipe_base = f"alphabet-v2|{EN_ENGINE}|{EN_VOICE}|{EN_LANG}"
    need_groups = []
    for grp in ALPHABET_GROUPS:
        missing = any(
            force
            or not (AUDIO_DIR / "letters" / f"{ch}.mp3").is_file()
            or log.get(f"assets/audio/letters/{ch}.mp3", {}).get("recipe") != f"{recipe_base}|{ch}"
            for ch in grp
        )
        if missing:
            need_groups.append(grp)
    if not need_groups:
        return
    print(f"正在录制 26 个标准单字母（{len(need_groups)} 组字母表）...", flush=True)
    for grp in need_groups:
        prompt = ". ".join(ch.upper() for ch in grp) + "."
        islands = None
        pcm = None
        for attempt in range(1, 4):
            pcm = synth_gemini_sync(prompt, STYLE_ALPHABET)
            islands = segment_speech_islands(pcm, len(grp))
            if islands:
                break
            print(f"  字母组 {''.join(grp)} 第 {attempt} 次切分未对齐，重试...", flush=True)
        if not islands or pcm is None:
            raise RuntimeError(f"字母组 {grp} 切分失败")
        for ch, (s, e) in zip(grp, islands):
            pad_s = max(0, s - int(0.025 * WORK_SR))
            pad_e = min(pcm.size, e + int(0.045 * WORK_SR))
            clip = trim_pcm(pcm[pad_s:pad_e], pad_head=0.006, pad_tail=0.026)
            out_path = AUDIO_DIR / "letters" / f"{ch}.mp3"
            encode_mp3(clip, out_path)
            rel = out_path.relative_to(ROOT).as_posix()
            log[rel] = {"recipe": f"{recipe_base}|{ch}"}
        print(f"  已切出标准字母：{' '.join(c.upper() for c in grp)}", flush=True)


# ---------------------------------------------------------------------------
# 单任务执行
# ---------------------------------------------------------------------------
async def run_job(sem: asyncio.Semaphore, job: dict) -> dict:
    async with sem:
        kind = job["kind"]
        if kind == "meaning":
            pcm = await synth_edge_cn(job["text"])
            clip = trim_pcm(pcm)
            await asyncio.to_thread(encode_mp3, clip, job["path"])
            return {"recipe": job["recipe"]}

        if kind == "word":
            pcm = await asyncio.to_thread(synth_gemini_sync, job["text"], STYLE_WORD)
            clip = trim_pcm(pcm)
            await asyncio.to_thread(encode_mp3, clip, job["path"])
            return {"recipe": job["recipe"]}

        if kind == "spell":
            chars = job["letters"]
            prompt = ". ".join(c.upper() for c in chars) + "."
            islands = None
            pcm = None
            for attempt in range(1, 3):
                pcm = await asyncio.to_thread(synth_gemini_sync, prompt, STYLE_SPELL)
                islands = segment_speech_islands(pcm, len(chars))
                if islands:
                    break
            if islands and pcm is not None:
                sub_clips = []
                for s, e in islands:
                    pad_s = max(0, s - int(0.020 * WORK_SR))
                    pad_e = min(pcm.size, e + int(0.038 * WORK_SR))
                    sub_clips.append(pcm[pad_s:pad_e])
                stitched, marks_ms = stitch_letter_clips(sub_clips, gap_sec=SPELL_GAP_SEC)
            else:
                # 极少数长词未检出等量静音谷时，用同源 Sulafat 标准单字母波形无缝拼接兜底
                letter_clips = [decode_pcm(AUDIO_DIR / "letters" / f"{c}.mp3", WORK_SR) for c in chars]
                stitched, marks_ms = stitch_letter_clips(letter_clips, gap_sec=SPELL_GAP_SEC)
            await asyncio.to_thread(encode_mp3, stitched, job["path"])
            return {"recipe": job["recipe"], "marksMs": marks_ms}

        raise RuntimeError(f"未知任务类型：{kind}")


def describe_clip(path: Path, entry: dict) -> dict:
    data = path.read_bytes()
    duration_ms = round(decode_pcm(path, MEASURE_SR).size / MEASURE_SR * 1000, 2)
    if duration_ms <= 20:
        raise RuntimeError(f"音频过短：{path} {duration_ms}ms")
    meta = {
        "path": path.relative_to(ROOT).as_posix(),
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

    log = json.loads(BUILD_LOG_PATH.read_text(encoding="utf-8")) if BUILD_LOG_PATH.is_file() else {}

    # 1. 先保证 26 个标准单字母就绪
    build_alphabet_letters(log, force)
    BUILD_LOG_PATH.write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding="utf-8")

    # 2. 收集整词、整词拼读、中文释义任务
    jobs: dict[str, dict[str, dict]] = {"letters": {}, "spells": {}, "words": {}, "meanings": {}}
    for ch in "abcdefghijklmnopqrstuvwxyz":
        jobs["letters"][ch] = {
            "kind": "letter",
            "path": AUDIO_DIR / "letters" / f"{ch}.mp3",
            "recipe": f"alphabet-v2|{EN_ENGINE}|{EN_VOICE}|{EN_LANG}|{ch}",
        }

    for item in (w for u in units for w in u["words"]):
        word, meaning = item["word"].strip(), item["meaningSpeak"].strip()
        key, slug = word.lower(), slugify_word(word)
        chars = letters_of(word)
        jobs["spells"].setdefault(key, {
            "kind": "spell",
            "path": AUDIO_DIR / "spells" / f"{slug}.mp3",
            "letters": chars,
            "recipe": f"spell-v2|{EN_ENGINE}|{EN_VOICE}|{EN_LANG}|{''.join(chars)}",
        })
        jobs["words"].setdefault(key, {
            "kind": "word",
            "path": AUDIO_DIR / "words" / f"{slug}.mp3",
            "text": f"{word}.",
            "recipe": f"word-v2|{EN_ENGINE}|{EN_VOICE}|{EN_LANG}|{word}",
        })
        jobs["meanings"].setdefault(meaning, {
            "kind": "meaning",
            "path": AUDIO_DIR / "meanings" / f"{hash_meaning(meaning)}.mp3",
            "text": meaning,
            "recipe": f"whole|{CN_VOICE}|{MEANING_RATE}|{meaning}",
        })

    rel = lambda job: job["path"].relative_to(ROOT).as_posix()  # noqa: E731
    work_jobs = [j for grp in ("spells", "words", "meanings") for j in jobs[grp].values()]
    todo = [j for j in work_jobs
            if force or not j["path"].is_file() or log.get(rel(j), {}).get("recipe") != j["recipe"]]
    print(f"共 {len(work_jobs) + 26} 段音频，需要新录制 {len(todo)} 段 ...", flush=True)

    sem = asyncio.Semaphore(CONCURRENCY)
    done_cnt = 0
    failed = []

    async def tracked(j):
        nonlocal done_cnt
        try:
            res = await run_job(sem, j)
            log[rel(j)] = res
            done_cnt += 1
            if done_cnt % 20 == 0 or done_cnt == len(todo):
                print(f"  录制进度：{done_cnt} / {len(todo)}", flush=True)
                BUILD_LOG_PATH.write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding="utf-8")
        except Exception as exc:
            failed.append(f"{rel(j)}: {exc}")

    await asyncio.gather(*(tracked(j) for j in todo))

    all_jobs = [j for grp in jobs.values() for j in grp.values()]
    log = {rel(j): log[rel(j)] for j in all_jobs if rel(j) in log}
    BUILD_LOG_PATH.write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding="utf-8")
    if failed:
        raise RuntimeError(f"{len(failed)} 段失败，清单未更新：\n  " + "\n  ".join(failed[:15]))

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
            "theme": unit.get("theme", "#F97316"),
            "wordCount": len(words),
            "words": words,
        })

    clips = [m for group in audio.values() for m in group.values()]
    manifest = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S+0800"),
        "voices": {"en": f"{EN_ENGINE}:{EN_VOICE}", "zh": CN_VOICE},
        "summary": {
            "unitCount": len(out_units),
            "totalCards": sum(u["wordCount"] for u in out_units),
            "totalAudioFiles": len(clips),
            "totalAudioBytes": sum(c["bytes"] for c in clips),
        },
        "audio": audio,
        "units": out_units,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    JS_DATA_PATH.write_text(
        "// Generated by scripts/build_assets.py — do not edit by hand\n"
        f"window.SPELL_DECK_MANIFEST = {json.dumps(manifest, ensure_ascii=False, separators=(',', ':'))};\n",
        encoding="utf-8",
    )
    print(
        f"音频与清单更新完成：{manifest['summary']['totalAudioFiles']} 段，"
        f"{manifest['summary']['totalAudioBytes'] / 1048576:.2f} MB，耗时 {time.time() - t0:.1f}s",
        flush=True,
    )
    build_single_html.main()


if __name__ == "__main__":
    asyncio.run(build_all(force="--force" in sys.argv))
