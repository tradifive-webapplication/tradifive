# TradiFive Reels Editing Workspace

## Folder Structure
- `raw/` — Put your raw camera clips, screen recordings, and voiceovers here.
- `style/` — Style presets (`style_config.json`), TradiFive logos, fonts (`.ttf`/`.otf`), reference style reels, and background music (`.mp3`/`.wav`).
- `export/` — Rendered Instagram Reels (`1080x1920`, H.264/AAC `.mp4`) are saved here.

## Quick Commands (run from workspace root)

1. **Format a screen recording with blurred backdrop + watermark + hook:**
```powershell
& "Reels Project\.venv\Scripts\python.exe" "Reels Project\edit_reel.py" `
  --input "Reels Project\raw\my_clip.mp4" `
  --framing contain-blur `
  --hook "Day 8: Building TradiFive" `
  --watermark
```

2. **Full Reel with Auto-Captions + Loudness Normalization:**
```powershell
& "Reels Project\.venv\Scripts\python.exe" "Reels Project\edit_reel.py" `
  --input "Reels Project\raw\my_clip.mp4" `
  --framing cover `
  --auto-captions `
  --watermark `
  --loudnorm
```

3. **Concatenate Multiple Clips + Trim + Add Music:**
```powershell
& "Reels Project\.venv\Scripts\python.exe" "Reels Project\edit_reel.py" `
  --inputs "Reels Project\raw\clip1.mp4" "Reels Project\raw\clip2.mp4" `
  --music "Reels Project\style\bg.mp3" `
  --output "Reels Project\export\final_reel.mp4"
```

## HyperFrames Motion Graphics (`hyperframes`)
- Installed locally in `Reels Project/node_modules` with `run-hyperframes.mjs` automatically wiring `HYPERFRAMES_FFMPEG_PATH` and `HYPERFRAMES_FFPROBE_PATH` to the global `Gyan.FFmpeg` (`9.1-full_build`) binaries.
- Preview a composition:
```powershell
npm --prefix "Reels Project" run preview -- "Reels Project\style\my-composition"
```
- Render a composition to MP4:
```powershell
npm --prefix "Reels Project" run render -- "Reels Project\style\my-composition" --output "Reels Project\export\reel.mp4"
```
- Check installed engines:
```powershell
node "Reels Project\run-hyperframes.mjs" --version
ffmpeg -version
ffprobe -version
```

## Edge TTS AI Voiceovers (`edge-tts`)
- Installed inside `Reels Project\.venv` (`edge-tts`) and built into `edit_reel.py`.
- List available voices (e.g. Indian English or US English):
```powershell
& "Reels Project\.venv\Scripts\python.exe" "Reels Project\edit_reel.py" --list-voices en-IN
```
- Generate a standalone MP3 + SRT voiceover:
```powershell
& "Reels Project\.venv\Scripts\python.exe" "Reels Project\edit_reel.py" `
  --tts-only `
  --voice en-IN-PrabhatNeural `
  --tts-text "Day 8 of building TradiFive. Today we cleaned up live journal sync." `
  --output "Reels Project\raw\day8_voice.mp3"
```
- Render a Reel with Edge TTS voiceover + timed auto-captions directly:
```powershell
& "Reels Project\.venv\Scripts\python.exe" "Reels Project\edit_reel.py" `
  --input "Reels Project\raw\my_clip.mp4" `
  --framing contain-blur `
  --tts-text "Here is how TradiFive tracks your disciplined trading streaks." `
  --voice en-IN-PrabhatNeural `
  --replace-audio `
  --auto-captions `
  --watermark `
  --loudnorm
```
