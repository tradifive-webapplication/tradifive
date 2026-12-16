#!/usr/bin/env python3
"""
TradiFive Reels Editing CLI
Renders Instagram-ready 1080x1920 H.264/AAC MP4 reels using bundled full FFmpeg,
Pillow title/hook overlays, optional Faster-Whisper auto-captions, and audio mix.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path
from typing import List, Optional, Tuple

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

PROJECT_DIR = Path(__file__).resolve().parent
DEFAULT_STYLE_PATH = PROJECT_DIR / "style" / "style_config.json"


def get_ffmpeg() -> str:
    return imageio_ffmpeg.get_ffmpeg_exe()


def load_style(path: Path) -> dict:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def resolve_project_path(rel_or_abs: str) -> Path:
    p = Path(rel_or_abs)
    if p.is_absolute():
        return p
    if (PROJECT_DIR / p).exists():
        return (PROJECT_DIR / p).resolve()
    return p.resolve()


def has_audio_stream(ffmpeg_exe: str, media_path: Path) -> bool:
    proc = subprocess.run(
        [ffmpeg_exe, "-hide_banner", "-i", str(media_path)],
        capture_output=True,
        text=True,
    )
    return bool(re.search(r"Stream #\d+:\d+.*Audio:", proc.stderr or ""))


def get_video_dimensions(ffmpeg_exe: str, media_path: Path) -> Tuple[int, int]:
    proc = subprocess.run(
        [ffmpeg_exe, "-hide_banner", "-i", str(media_path)],
        capture_output=True,
        text=True,
    )
    m = re.search(r"Video:.*?,\s*(\d{2,5})x(\d{2,5})", proc.stderr or "")
    if m:
        return int(m.group(1)), int(m.group(2))
    return 1080, 1920


def load_font(size: int, style_dir: Path) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates: List[Path] = []
    for ext in ("*.ttf", "*.otf"):
        candidates.extend(sorted(style_dir.glob(ext)))
    win_fonts = Path(os.environ.get("WINDIR", "C:\\Windows")) / "Fonts"
    candidates.extend([
        win_fonts / "arialbd.ttf",
        win_fonts / "segoeui.ttf",
        win_fonts / "calibrib.ttf",
        win_fonts / "arial.ttf",
    ])
    for fp in candidates:
        if fp.exists():
            try:
                return ImageFont.truetype(str(fp), size=size)
            except Exception:
                continue
    return ImageFont.load_default()


def render_hook_card(text: str, out_png: Path, style: dict) -> Path:
    hook_cfg = style.get("hook_banner", {})
    width = int(style["output"]["width"])
    font_size = int(hook_cfg.get("font_size", 46))
    font = load_font(font_size, PROJECT_DIR / "style")

    canvas = Image.new("RGBA", (width, 260), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    max_text_w = width - 160
    words = text.strip().split()
    lines: List[str] = []
    cur = ""
    for w in words:
        test = f"{cur} {w}".strip()
        bbox = draw.textbbox((0, 0), test, font=font)
        if bbox[2] - bbox[0] <= max_text_w or not cur:
            cur = test
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)

    line_heights = []
    max_line_w = 0
    for ln in lines:
        bb = draw.textbbox((0, 0), ln, font=font)
        max_line_w = max(max_line_w, bb[2] - bb[0])
        line_heights.append(bb[3] - bb[1])

    pad_x, pad_y = 38, 22
    line_gap = 12
    total_text_h = sum(line_heights) + max(0, len(lines) - 1) * line_gap
    box_w = min(width - 80, max_line_w + pad_x * 2)
    box_h = total_text_h + pad_y * 2
    box_x = (width - box_w) // 2
    box_y = max(10, (260 - box_h) // 2)

    bg_color = tuple(hook_cfg.get("bg_color", [11, 15, 25, 225]))
    border_color = tuple(hook_cfg.get("border_color", [59, 130, 246, 220]))
    text_color = tuple(hook_cfg.get("text_color", [255, 255, 255, 255]))

    draw.rounded_rectangle(
        [box_x, box_y, box_x + box_w, box_y + box_h],
        radius=26,
        fill=bg_color,
        outline=border_color,
        width=3,
    )

    ty = box_y + pad_y
    for idx, ln in enumerate(lines):
        bb = draw.textbbox((0, 0), ln, font=font)
        lw = bb[2] - bb[0]
        tx = (width - lw) // 2
        draw.text((tx, ty), ln, font=font, fill=text_color)
        ty += line_heights[idx] + line_gap

    canvas.save(out_png, "PNG")
    return out_png


def fmt_ass_time(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def generate_ass_captions(
    ffmpeg_exe: str,
    input_media: Path,
    out_ass: Path,
    style: dict,
    tmp_dir: Path,
) -> Path:
    from faster_whisper import WhisperModel

    cap_cfg = style.get("captions", {})
    wav_path = tmp_dir / "whisper_audio.wav"
    subprocess.run(
        [
            ffmpeg_exe,
            "-y",
            "-i",
            str(input_media),
            "-vn",
            "-ac",
            "1",
            "-ar",
            "16000",
            str(wav_path),
        ],
        check=True,
        capture_output=True,
    )

    model_name = cap_cfg.get("whisper_model", "base")
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    segments, _ = model.transcribe(str(wav_path), word_timestamps=True)

    max_words = int(cap_cfg.get("max_words_per_line", 4))
    dialogue_lines: List[str] = []

    for seg in segments:
        words = list(getattr(seg, "words", []) or [])
        if words:
            for i in range(0, len(words), max_words):
                chunk = words[i : i + max_words]
                start_t = fmt_ass_time(chunk[0].start)
                end_t = fmt_ass_time(chunk[-1].end)
                txt = " ".join(w.word.strip() for w in chunk).strip()
                txt = txt.replace("{", "(").replace("}", ")")
                if txt:
                    dialogue_lines.append(
                        f"Dialogue: 0,{start_t},{end_t},Default,,0,0,0,,{txt}"
                    )
        else:
            txt = (seg.text or "").strip().replace("{", "(").replace("}", ")")
            if txt:
                dialogue_lines.append(
                    f"Dialogue: 0,{fmt_ass_time(seg.start)},{fmt_ass_time(seg.end)},Default,,0,0,0,,{txt}"
                )

    w = int(style["output"]["width"])
    h = int(style["output"]["height"])
    font_name = cap_cfg.get("font_name", "Arial")
    font_size = int(cap_cfg.get("font_size", 62))
    bold_flag = -1 if cap_cfg.get("bold", True) else 0
    prim = cap_cfg.get("primary_color", "&H00FFFFFF")
    outl = cap_cfg.get("outline_color", "&H00000000")
    back = cap_cfg.get("back_color", "&H80000000")
    outl_w = int(cap_cfg.get("outline_width", 4))
    shad = int(cap_cfg.get("shadow_depth", 1))
    align = int(cap_cfg.get("alignment", 2))
    margin_v = int(cap_cfg.get("margin_v", 410))

    header = "\n".join(
        [
            "[Script Info]",
            "ScriptType: v4.00+",
            f"PlayResX: {w}",
            f"PlayResY: {h}",
            "WrapStyle: 2",
            "",
            "[V4+ Styles]",
            "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
            f"Style: Default,{font_name},{font_size},{prim},{prim},{outl},{back},{bold_flag},0,0,0,100,100,0,0,1,{outl_w},{shad},{align},60,60,{margin_v},1",
            "",
            "[Events]",
            "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
        ]
    )
    out_ass.write_text(header + "\n" + "\n".join(dialogue_lines) + "\n", encoding="utf-8")
    return out_ass


def concat_inputs(
    ffmpeg_exe: str, inputs: List[Path], out_path: Path, width: int, height: int, fps: int
) -> Path:
    list_file = out_path.parent / "concat_list.txt"
    norm_clips: List[Path] = []
    for idx, src in enumerate(inputs):
        norm = out_path.parent / f"norm_{idx}.mp4"
        audio_ok = has_audio_stream(ffmpeg_exe, src)
        cmd = [ffmpeg_exe, "-y", "-i", str(src)]
        if not audio_ok:
            cmd.extend(["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"])
        vf = f"scale={width}:{height}:force_original_aspect_ratio=decrease,pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:black,fps={fps},setsar=1"
        cmd.extend(["-vf", vf, "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p"])
        if audio_ok:
            cmd.extend(["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"])
        else:
            cmd.extend(["-map", "0:v:0", "-map", "1:a:0", "-shortest", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"])
        cmd.append(str(norm))
        subprocess.run(cmd, check=True)
        norm_clips.append(norm)

    list_file.write_text(
        "\n".join(f"file '{c.as_posix()}'" for c in norm_clips),
        encoding="utf-8",
    )
    subprocess.run(
        [ffmpeg_exe, "-y", "-f", "concat", "-safe", "0", "-i", str(list_file), "-c", "copy", str(out_path)],
        check=True,
    )
    return out_path


def escape_ffmpeg_filter_path(p: Path) -> str:
    s = p.resolve().as_posix()
    return s.replace(":", "\\:")


def render_reel(args: argparse.Namespace) -> Path:
    ffmpeg_exe = get_ffmpeg()
    style = load_style(resolve_project_path(args.style))
    out_cfg = style["output"]
    width = int(out_cfg["width"])
    height = int(out_cfg["height"])
    fps = int(args.fps or out_cfg["fps"])

    raw_inputs = [resolve_project_path(p) for p in (args.inputs or [args.input])]
    for p in raw_inputs:
        if not p.exists():
            raise FileNotFoundError(f"Input file not found: {p}")

    if args.output:
        output_path = resolve_project_path(args.output)
    else:
        output_path = PROJECT_DIR / "export" / f"{raw_inputs[0].stem}_reel.mp4"
    output_path.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="tradifive_reel_") as tmp_str:
        tmp_dir = Path(tmp_str)
        working_input = raw_inputs[0]
        if len(raw_inputs) > 1:
            working_input = concat_inputs(ffmpeg_exe, raw_inputs, tmp_dir / "merged.mp4", width, height, fps)

        if args.trim:
            trimmed = tmp_dir / "trimmed.mp4"
            start_s, end_s = args.trim
            subprocess.run(
                [ffmpeg_exe, "-y", "-ss", str(start_s), "-to", str(end_s), "-i", str(working_input), "-c", "copy", str(trimmed)],
                check=True,
            )
            working_input = trimmed

        input_has_audio = has_audio_stream(ffmpeg_exe, working_input)

        # Subtitle file (user SRT/ASS or auto-generated via Faster-Whisper)
        subtitle_path: Optional[Path] = None
        if args.captions:
            subtitle_path = resolve_project_path(args.captions)
        elif args.auto_captions:
            if not input_has_audio:
                raise RuntimeError("Cannot run --auto-captions on a silent video with no audio stream.")
            subtitle_path = generate_ass_captions(
                ffmpeg_exe, working_input, tmp_dir / "captions.ass", style, tmp_dir
            )

        # Build FFmpeg filtergraph
        cmd: List[str] = [ffmpeg_exe, "-y", "-i", str(working_input)]
        extra_inputs = 1

        logo_idx: Optional[int] = None
        if args.watermark:
            logo_file = resolve_project_path(style["branding"]["logo_path"])
            if logo_file.exists():
                cmd.extend(["-i", str(logo_file)])
                logo_idx = extra_inputs
                extra_inputs += 1

        hook_idx: Optional[int] = None
        if args.hook:
            hook_png = render_hook_card(args.hook, tmp_dir / "hook.png", style)
            cmd.extend(["-i", str(hook_png)])
            hook_idx = extra_inputs
            extra_inputs += 1

        music_idx: Optional[int] = None
        if args.music:
            music_file = resolve_project_path(args.music)
            if not music_file.exists():
                raise FileNotFoundError(f"Music file not found: {music_file}")
            cmd.extend(["-stream_loop", "-1", "-i", str(music_file)])
            music_idx = extra_inputs
            extra_inputs += 1

        filters: List[str] = []
        speed = float(args.speed or 1.0)
        pts_expr = f"setpts=PTS/{speed}," if abs(speed - 1.0) > 0.001 else ""

        if args.framing == "contain-blur":
            filters.append(
                f"[0:v]{pts_expr}fps={fps},split=2[bg][fg];"
                f"[bg]scale={width}:{height}:force_original_aspect_ratio=increase,"
                f"crop={width}:{height},boxblur=28:12[bg_blur];"
                f"[fg]scale={width}:{height}:force_original_aspect_ratio=decrease[fg_fit];"
                f"[bg_blur][fg_fit]overlay=(W-w)/2:(H-h)/2,setsar=1[v_base]"
            )
        else:
            filters.append(
                f"[0:v]{pts_expr}fps={fps},"
                f"scale={width}:{height}:force_original_aspect_ratio=increase,"
                f"crop={width}:{height},setsar=1[v_base]"
            )

        v_cur = "[v_base]"
        if logo_idx is not None:
            lw = int(style["branding"].get("logo_width_px", 180))
            lx = int(style["branding"].get("logo_margin_x_px", 56))
            ly = int(style["branding"].get("logo_margin_top_px", 96))
            filters.append(f"[{logo_idx}:v]scale={lw}:-1[logo_s]")
            filters.append(f"{v_cur}[logo_s]overlay={lx}:{ly}[v_wm]")
            v_cur = "[v_wm]"

        if hook_idx is not None:
            dur = float(style.get("hook_banner", {}).get("duration_sec", 3.2))
            hy = int(style.get("hook_banner", {}).get("top_px", 240))
            filters.append(
                f"{v_cur}[{hook_idx}:v]overlay=0:{hy}:enable='between(t,0,{dur:.2f})'[v_hook]"
            )
            v_cur = "[v_hook]"

        if subtitle_path is not None:
            esc = escape_ffmpeg_filter_path(subtitle_path)
            filters.append(f"{v_cur}subtitles='{esc}'[v_sub]")
            v_cur = "[v_sub]"

        # Audio pipeline
        a_out_label: Optional[str] = None
        if input_has_audio:
            atempo = f"atempo={speed}," if abs(speed - 1.0) > 0.001 else ""
            loud = f"loudnorm=I={out_cfg.get('target_lufs', -14)}:TP=-1.5:LRA=11," if args.loudnorm else ""
            filters.append(f"[0:a]{atempo}{loud}aformat=sample_rates=48000:channel_layouts=stereo[a_voice]")
            if music_idx is not None:
                mvol = float(style.get("audio", {}).get("bg_music_volume", 0.12))
                filters.append(f"[{music_idx}:a]volume={mvol:.3f},aformat=sample_rates=48000:channel_layouts=stereo[a_mus]")
                filters.append("[a_voice][a_mus]amix=inputs=2:duration=first:dropout_transition=2[a_out]")
                a_out_label = "[a_out]"
            else:
                a_out_label = "[a_voice]"
        elif music_idx is not None:
            mvol = float(style.get("audio", {}).get("bg_music_volume", 0.25))
            filters.append(f"[{music_idx}:a]volume={mvol:.3f},aformat=sample_rates=48000:channel_layouts=stereo[a_out]")
            a_out_label = "[a_out]"

        cmd.extend(["-filter_complex", ";".join(filters), "-map", v_cur])
        if a_out_label:
            cmd.extend(["-map", a_out_label, "-shortest", "-c:a", out_cfg["audio_codec"], "-b:a", out_cfg["audio_bitrate"]])
        else:
            cmd.append("-an")

        cmd.extend(
            [
                "-c:v",
                out_cfg["video_codec"],
                "-preset",
                out_cfg["preset"],
                "-crf",
                str(out_cfg["crf"]),
                "-pix_fmt",
                out_cfg["pixel_format"],
                "-movflags",
                "+faststart",
                str(output_path),
            ]
        )

        subprocess.run(cmd, check=True)
        return output_path


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="TradiFive Reels Video Editor")
    p.add_argument("--input", help="Single raw video path")
    p.add_argument("--inputs", nargs="+", help="Multiple raw clips to merge")
    p.add_argument("--output", help="Output MP4 path (defaults into export/)")
    p.add_argument("--style", default=str(DEFAULT_STYLE_PATH), help="Path to style_config.json")
    p.add_argument("--framing", choices=["cover", "contain-blur"], default="cover")
    p.add_argument("--trim", nargs=2, type=float, metavar=("START", "END"))
    p.add_argument("--speed", type=float, default=1.0)
    p.add_argument("--fps", type=int)
    p.add_argument("--hook", help="Hook headline banner for opening 3s")
    p.add_argument("--watermark", action="store_true", help="Overlay TradiFive logo watermark")
    p.add_argument("--captions", help="Path to existing .srt or .ass subtitles")
    p.add_argument("--auto-captions", action="store_true", help="Transcribe speech & burn subtitles")
    p.add_argument("--music", help="Background music audio file")
    p.add_argument("--loudnorm", action="store_true", help="Normalize voice audio to -14 LUFS")
    args = p.parse_args()
    if not args.input and not args.inputs:
        p.error("Provide --input or --inputs")
    return args


if __name__ == "__main__":
    out = render_reel(parse_args())
    print(f"Rendered Reel -> {out}")
