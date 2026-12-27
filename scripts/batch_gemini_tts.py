# -*- coding: utf-8 -*-
"""
超省额度批处理录音器：仅用 6 次 Gemini TTS API 请求（每次保存原始母带 WAV 防重复消耗配额），
用温柔小学美音老师 (Sulafat) 录完：
  - 全部 26 个标准单字母（1 次请求，A..Z 连贯朗读切出，音高极稳、发音 100% 标准）
  - 全部 111 个单词整词（4 次请求，每批 ~28 词）
  - 全部 19 句未录完的小狐英文陪练短句（1 次请求；前 5 句已由 3.8-flash-tts 落盘）
  - 全部 111 个整词逐字母拼读（由同一套 Sulafat 26 标准母带按 140ms 黄金节拍无缝拼接，marksMs 零误差）
"""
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

import numpy as np

import build_single_html

ROOT = Path(__file__).resolve().parent.parent
UNITS_DIR = ROOT / "data" / "units"
AUDIO_DIR = ROOT / "assets" / "audio"
BATCH_DIR = ROOT / "samples" / "_batches"
MANIFEST_PATH = ROOT / "data" / "deck_manifest.json"
BUILD_LOG_PATH = ROOT / "data" / "audio_build.json"
JS_DATA_PATH = ROOT / "js" / "deck_data.js"

FFMPEG = shutil.which("ffmpeg") or r"D:\nvzhuang\tools\ffmpeg.exe"
GEMINI_CLI = shutil.which("gemini-api") or r"C:\Users\86138\.local\bin\gemini-api.exe"

CANDIDATE_MODELS = [
    "gemini-3.8-flash-lite-tts",
    "gemini-3.1-flash-tts-preview",
    "gemini-2.5-flash-preview-tts",
    "gemini-3.8-flash-tts",
]
EN_VOICE = "Sulafat"
EN_LANG = "en-US"
WORK_SR = 24000
MEASURE_SR = 48000
SPELL_GAP_SEC = 0.135

STYLE_ALPHABET = (
    "Warm, patient, cheerful elementary school English teacher reciting the English alphabet "
    "to a 9-year-old child. Crisp standard American English. Pronounce each exact alphabet "
    "letter name clearly and evenly with a distinct one-second silent pause between every letter."
)
STYLE_WORDS = (
    "Warm, patient, cheerful elementary school English teacher reading a vocabulary word list "
    "to a 9-year-old child. Crisp standard American English. Pronounce each single vocabulary item "
    "clearly with a distinct one-second silent pause between every item."
)
STYLE_SENTENCES = (
    "Warm, patient, cheerful elementary school English teacher reading short simple sentences "
    "to a 9-year-old child. Crisp standard American English. Leave a distinct one-second silent pause "
    "after every sentence."
)

COACH_WORDS = (
    "cat dog rabbit bird fish panda apple banana cake eye ear hand "
    "tiger lion monkey tree flower sun elephant fox giraffe duck bear butterfly"
).split()


def slugify_word(word: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "_", word.strip().lower()).strip("_")
    h = hashlib.md5(word.strip().lower().encode("utf-8")).hexdigest()[:6]
    return f"{s}_{h}" if s else h


def hash_meaning(text: str) -> str:
    return f"m_{hashlib.md5(text.strip().encode('utf-8')).hexdigest()[:10]}"


def letters_of(word: str) -> list[str]:
    return [c.lower() for c in word if "a" <= c.lower() <= "z"]


def decode_pcm(path: Path, sr: int = WORK_SR) -> np.ndarray:
    res = subprocess.run(
        [FFMPEG, "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(sr), "pipe:1"],
        capture_output=True,
        check=True,
    )
    return np.frombuffer(res.stdout, dtype=np.float32)


def envelope(pcm: np.ndarray, win_sec: float) -> np.ndarray:
    win = max(1, int(win_sec * WORK_SR))
    return np.convolve(np.abs(pcm), np.ones(win, dtype=np.float32) / win, mode="same")


def trim_pcm(pcm: np.ndarray, pad_head: float = 0.008, pad_tail: float = 0.028) -> np.ndarray:
    peak = float(np.max(np.abs(pcm))) if pcm.size else 0.0
    if peak < 1e-4:
        raise RuntimeError("音频静音")
    norm = pcm / peak * 0.88
    env = envelope(norm, 0.003)
    nz_h = np.flatnonzero(env > 0.008)
    nz_t = np.flatnonzero(env > 0.005)
    start = max(0, int(nz_h[0]) - int(pad_head * WORK_SR)) if nz_h.size else 0
    end = min(norm.size, int(nz_t[-1]) + int(pad_tail * WORK_SR)) if nz_t.size else norm.size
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


def synth_batch(batch_name: str, text: str, style: str) -> tuple[Path, str]:
    """合成一批音频并缓存 WAV 母带；若已存在则直接复用，绝不重复消耗 API 额度。"""
    BATCH_DIR.mkdir(parents=True, exist_ok=True)
    wav_path = BATCH_DIR / f"{batch_name}.wav"
    meta_path = BATCH_DIR / f"{batch_name}.json"
    if wav_path.is_file() and wav_path.stat().st_size > 10000 and meta_path.is_file():
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        if meta.get("text") == text:
            print(f"[复用母带] {batch_name} ({meta.get('model')})", flush=True)
            return wav_path, meta.get("model", "cached")

    last_err = None
    for model in CANDIDATE_MODELS:
        print(f"[合成母带] {batch_name} -> {model} ({EN_VOICE}) ...", flush=True)
        r = subprocess.run(
            [
                GEMINI_CLI, "tts", text,
                "--model", model,
                "--voice", EN_VOICE,
                "--language", EN_LANG,
                "--style", style,
                "--out", str(wav_path),
            ],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=120,
        )
        if r.returncode == 0 and wav_path.is_file() and wav_path.stat().st_size > 10000:
            meta_path.write_text(json.dumps({"model": model, "voice": EN_VOICE, "text": text}, ensure_ascii=False), encoding="utf-8")
            print(f"  OK: {wav_path.name} ({wav_path.stat().st_size // 1024} KB)", flush=True)
            return wav_path, model
        err = (r.stderr or r.stdout or "").strip()
        last_err = f"{model}: {err[:220]}"
        print(f"  跳过 {model}: {err[:140]}", flush=True)
        time.sleep(0.5)
    raise RuntimeError(f"所有候选模型均失败 ({batch_name}): {last_err}")


def segment_exact(pcm: np.ndarray, expected: int, min_gap_hint_ms: int = 240, min_dur_ms: int = 110) -> list[tuple[int, int]]:
    """
    自适应静音谷精准切片：扫描不同阈值与合并窗口，找出恰好等于 expected 的最干净切分；
    若多词短语（如 good morning / red panda）内部有短气口，自动取最长的 expected-1 处静音谷作为分割边界！
    """
    peak = max(float(np.max(np.abs(pcm))), 1e-4)
    norm = pcm / peak
    env = envelope(norm, 0.015)

    # 先找主语音起止
    nz = np.flatnonzero(env > 0.014)
    g_start, g_end = int(nz[0]), int(nz[-1])

    # 策略 1：直接通过合并阈值精确匹配 expected 个岛
    for merge_ms in [min_gap_hint_ms, 320, 420, 200, 160, 520, 620, 120]:
        for thresh in [0.018, 0.024, 0.014, 0.030]:
            active = env > thresh
            edges = np.flatnonzero(np.diff(np.r_[False, active, False].astype(np.int8)))
            raw = list(zip(edges[::2].tolist(), edges[1::2].tolist()))
            merged = []
            gap_s = int(merge_ms / 1000.0 * WORK_SR)
            for s, e in raw:
                if merged and (s - merged[-1][1]) < gap_s:
                    merged[-1] = (merged[-1][0], e)
                else:
                    merged.append((s, e))
            islands = [(s, e) for s, e in merged if (e - s) >= int(min_dur_ms / 1000.0 * WORK_SR)]
            if len(islands) == expected:
                print(f"  切分命中(精确): {expected} 段 (merge={merge_ms}ms, th={thresh})", flush=True)
                return islands

    # 策略 2：取内部所有静音谷，按静音长度从大到小选出最长的 (expected - 1) 处分割点！
    silent = env[g_start:g_end] < 0.018
    edges = np.flatnonzero(np.diff(np.r_[False, silent, False].astype(np.int8)))
    valleys = []
    for s, e in zip(edges[::2].tolist(), edges[1::2].tolist()):
        dur = e - s
        if dur >= int(0.08 * WORK_SR):
            valleys.append((dur, g_start + (s + e) // 2))
    valleys.sort(key=lambda x: x[0], reverse=True)
    if len(valleys) < expected - 1:
        raise RuntimeError(f"静音谷不足：需要 {expected - 1}，仅找到 {len(valleys)}")
    cuts = sorted(pos for _, pos in valleys[: expected - 1])
    bounds = [g_start] + cuts + [g_end]
    islands = []
    for a, b in zip(bounds[:-1], bounds[1:]):
        sub_nz = np.flatnonzero(env[a:b] > 0.012)
        if sub_nz.size:
            islands.append((a + int(sub_nz[0]), a + int(sub_nz[-1])))
        else:
            islands.append((a, b))
    print(f"  切分命中(Top-{expected-1}静音谷): {len(islands)} 段", flush=True)
    return islands


def stitch_spell(letter_pcms: dict[str, np.ndarray], chars: list[str]) -> tuple[np.ndarray, list[int]]:
    gap = np.zeros(int(SPELL_GAP_SEC * WORK_SR), dtype=np.float32)
    parts = []
    marks = []
    cursor = 0
    for idx, ch in enumerate(chars):
        c = letter_pcms[ch]
        marks.append(round(cursor / WORK_SR * 1000))
        parts.append(c)
        cursor += c.size
        if idx < len(chars) - 1:
            parts.append(gap)
            cursor += gap.size
    return np.concatenate(parts), marks


def describe_clip(path: Path, marks_ms: list[int] | None = None) -> dict:
    data = path.read_bytes()
    dur_ms = round(decode_pcm(path, MEASURE_SR).size / MEASURE_SR * 1000, 2)
    if dur_ms <= 20:
        raise RuntimeError(f"音频过短：{path} {dur_ms}ms")
    meta = {
        "path": path.relative_to(ROOT).as_posix(),
        "v": hashlib.md5(data).hexdigest()[:8],
        "bytes": len(data),
        "durationMs": dur_ms,
    }
    if marks_ms is not None:
        meta["marksMs"] = marks_ms
    return meta


def alphabet_clips(alpha_pcm: np.ndarray) -> dict[str, np.ndarray]:
    islands = segment_exact(alpha_pcm, 26, min_gap_hint_ms=260, min_dur_ms=110)
    letters = {}
    for i, (s, e) in enumerate(islands):
        ch = chr(97 + i)
        # F 的轻擦音在粗切分阈值以下，保留足够的尾音交给精裁，且不越过下个字母。
        limit = (e + islands[i + 1][0]) // 2 if i + 1 < len(islands) else alpha_pcm.size
        pad_s = max(0, s - int(0.025 * WORK_SR))
        pad_e = min(limit, e + int((0.350 if ch == 'f' else 0.045) * WORK_SR))
        letters[ch] = trim_pcm(alpha_pcm[pad_s:pad_e], pad_head=0.006, pad_tail=0.024)
    return letters


def main() -> None:
    t0 = time.time()
    units = [json.loads(p.read_text(encoding="utf-8")) for p in sorted(UNITS_DIR.glob("*.json"))]
    units.sort(key=lambda u: (u.get("order", 999), u["unitId"]))

    # 1. 录制并切分 26 个标准单字母（1 次 API 请求）
    alpha_chars = list("abcdefghijklmnopqrstuvwxyz")
    alpha_prompt = " ... ".join(c.upper() for c in alpha_chars) + "."
    alpha_wav, used_model = synth_batch("batch_00_alphabet", alpha_prompt, STYLE_ALPHABET)
    alpha_pcm = decode_pcm(alpha_wav, WORK_SR)
    letter_pcms = alphabet_clips(alpha_pcm)
    letter_meta: dict[str, dict] = {}
    for ch, clip in letter_pcms.items():
        out_p = AUDIO_DIR / "letters" / f"{ch}.mp3"
        encode_mp3(clip, out_p)
        letter_meta[ch] = describe_clip(out_p)
    print(f"26 个标准单字母完成（时长范围：{min(m['durationMs'] for m in letter_meta.values()):.0f}~{max(m['durationMs'] for m in letter_meta.values()):.0f}ms）", flush=True)

    # 2. 收集全部唯一单词，分 4 批录制并精准切分（4 次 API 请求）
    unique_words: list[tuple[str, str]] = []
    seen = set()
    for u in units:
        for item in u["words"]:
            w = item["word"].strip()
            k = w.lower()
            if k not in seen:
                seen.add(k)
                unique_words.append((k, w))

    batch_size = 28
    word_meta: dict[str, dict] = {}
    for bi in range(0, len(unique_words), batch_size):
        chunk = unique_words[bi : bi + batch_size]
        bname = f"batch_words_{bi // batch_size + 1:02d}"
        # 用 "... " 作为清晰大停顿标记
        prompt = " ... ".join(w for _, w in chunk) + "."
        wav_p, _ = synth_batch(bname, prompt, STYLE_WORDS)
        pcm = decode_pcm(wav_p, WORK_SR)
        islands = segment_exact(pcm, len(chunk), min_gap_hint_ms=320, min_dur_ms=120)
        for (k, w), (s, e) in zip(chunk, islands):
            pad_s = max(0, s - int(0.025 * WORK_SR))
            pad_e = min(pcm.size, e + int(0.045 * WORK_SR))
            clip = trim_pcm(pcm[pad_s:pad_e], pad_head=0.007, pad_tail=0.028)
            out_p = AUDIO_DIR / "words" / f"{slugify_word(w)}.mp3"
            encode_mp3(clip, out_p)
            word_meta[k] = describe_clip(out_p)
    print(f"{len(word_meta)} 个单词整词录制切分完成", flush=True)

    # 3. 合成剩余 19 句小狐英文陪练短句（前 5 句已由 3.8-flash-tts Sulafat 录好，1 次 API 请求搞定剩余 19 句）
    remaining_coach = COACH_WORDS[5:]  # panda..butterfly
    coach_sentences = []
    for w in remaining_coach:
        idx = COACH_WORDS.index(w)
        sent = f"Touch your {w}." if 9 <= idx < 12 else f"I see {'an ' if w in ('apple', 'elephant') else 'a '}{w}."
        coach_sentences.append((w, sent))
    coach_prompt = " ... ".join(s for _, s in coach_sentences)
    coach_wav, _ = synth_batch("batch_coach_sentences", coach_prompt, STYLE_SENTENCES)
    coach_pcm = decode_pcm(coach_wav, WORK_SR)
    coach_islands = segment_exact(coach_pcm, len(coach_sentences), min_gap_hint_ms=420, min_dur_ms=450)
    for (w, _), (s, e) in zip(coach_sentences, coach_islands):
        pad_s = max(0, s - int(0.025 * WORK_SR))
        pad_e = min(coach_pcm.size, e + int(0.050 * WORK_SR))
        clip = trim_pcm(coach_pcm[pad_s:pad_e], pad_head=0.008, pad_tail=0.030)
        encode_mp3(clip, AUDIO_DIR / "coach" / f"{w}.mp3")
    print(f"小狐陪练全部 {len(COACH_WORDS)} 句英文短句更新完成", flush=True)

    # 4. 用同一套 Sulafat 26 标准母带无缝生成全部 111 个单词的逐字母拼读 + 0ms 误差 marksMs
    spell_meta: dict[str, dict] = {}
    for k, w in unique_words:
        chars = letters_of(w)
        stitched, marks_ms = stitch_spell(letter_pcms, chars)
        out_p = AUDIO_DIR / "spells" / f"{slugify_word(w)}.mp3"
        encode_mp3(stitched, out_p)
        spell_meta[k] = describe_clip(out_p, marks_ms=marks_ms)
    print(f"{len(spell_meta)} 个整词拼读（精准时间戳）生成完成", flush=True)

    # 5. 复用现有中文释义音频并重新生成 deck_manifest.json + js/deck_data.js + 离线单页版
    meaning_meta: dict[str, dict] = {}
    for u in units:
        for item in u["words"]:
            m = item["meaningSpeak"].strip()
            if m not in meaning_meta:
                mp = AUDIO_DIR / "meanings" / f"{hash_meaning(m)}.mp3"
                meaning_meta[m] = describe_clip(mp)

    audio = {
        "letters": letter_meta,
        "spells": spell_meta,
        "words": word_meta,
        "meanings": meaning_meta,
    }

    out_units = []
    for unit in units:
        words_out = []
        for idx, item in enumerate(unit["words"]):
            w = item["word"].strip()
            m = item["meaningSpeak"].strip()
            key = w.lower()
            chars = letters_of(w)
            words_out.append({
                "id": f"{unit['unitId']}__{idx:02d}_{re.sub(r'[^a-z0-9]+', '_', key).strip('_')}",
                "word": w,
                "wordKey": key,
                "ipa": item.get("ipa", ""),
                "syllables": item.get("syllables") or [w],
                "letters": chars,
                "letterCount": len(chars),
                "isLongWord": len(chars) >= 6,
                "meaningSpeak": m,
                "meaningFull": item.get("meaningFull", m),
                "page": item.get("page", ""),
                "example": item.get("example", ""),
                "exampleCn": item.get("exampleCn", ""),
                "spellAudio": spell_meta[key],
                "wordAudio": word_meta[key],
                "meaningAudio": meaning_meta[m],
            })
        out_units.append({
            "unitId": unit["unitId"],
            "order": unit.get("order", 0),
            "badge": unit.get("badge", ""),
            "title": unit["title"],
            "subtitle": unit.get("subtitle", ""),
            "theme": unit.get("theme", "#F97316"),
            "wordCount": len(words_out),
            "words": words_out,
        })

    clips = [m for grp in audio.values() for m in grp.values()]
    manifest = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%S+0800"),
        "voices": {"en": f"{used_model}:{EN_VOICE}", "zh": "zh-CN-XiaoxiaoNeural"},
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
        "// Generated by scripts/batch_gemini_tts.py — do not edit by hand\n"
        f"window.SPELL_DECK_MANIFEST = {json.dumps(manifest, ensure_ascii=False, separators=(',', ':'))};\n",
        encoding="utf-8",
    )
    print(
        f"ALL_AUDIO_DONE: {manifest['summary']['totalAudioFiles']} 段, "
        f"{manifest['summary']['totalAudioBytes'] / 1048576:.2f} MB, 耗时 {time.time() - t0:.1f}s",
        flush=True,
    )
    build_single_html.main()


if __name__ == "__main__":
    main()
