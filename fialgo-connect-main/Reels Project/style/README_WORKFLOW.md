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
