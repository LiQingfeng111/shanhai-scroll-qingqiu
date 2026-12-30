#!/usr/bin/env python3
"""Key hero action frames, register onto a shared canvas, and export ASF animation.json 3.0 +
PNG atlas + Godot 4 SpriteFrames / Aseprite JSON, plus card face PNGs."""
from __future__ import annotations
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path("E:/桌面/游戏/shanhai-card-game")
ASF = Path("E:/桌面/游戏/agent-sprite-forge")
ART = ROOT / "art"
EXPORT = ROOT / "godot_export"
FRAMES = EXPORT / "frames"
CANVAS_W, CANVAS_H = 768, 1024
BODY_H = 640
GROUND_Y = 960
ANCHOR = [CANVAS_W // 2, GROUND_Y]
CLIPS = {
    "idle": {"frames": ["idle_1", "idle_2", "idle_3"], "durations_ms": [420, 420, 420], "loop": "cycle", "events": []},
    "attack": {"frames": ["attack_1", "attack_2", "attack_3"], "durations_ms": [120, 110, 180], "loop": "oneshot",
               "events": [{"atMs": 120, "name": "impact"}]},
    "hurt": {"frames": ["hurt_1", "hurt_2", "hurt_3"], "durations_ms": [110, 110, 200], "loop": "oneshot",
             "events": [{"atMs": 0, "name": "hit"}]}
}


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def key_and_register(src: Path, dst: Path) -> None:
    im = Image.open(src).convert("RGBA")
    arr = np.asarray(im, dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    magenta = np.minimum(r, b) - g  # 255 on pure #FF00FF, ~0 on neutral art
    alpha = np.clip((165.0 - magenta) / 165.0 * 255.0, 0, 255)
    # Gently despill residual magenta from semi-transparent edge pixels
    spill = np.clip(magenta / 255.0, 0, 1)[:, :, None]
    rgb = arr[:, :, :3] * (1 - spill * 0.55)
    out = np.dstack([rgb, alpha]).astype(np.uint8)
    clean = Image.fromarray(out, "RGBA")
    bbox = clean.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
    if not bbox:
        raise RuntimeError(f"no visible subject after keying: {src.name}")
    crop = clean.crop(bbox)
    scale = BODY_H / crop.height
    nw = max(1, int(round(crop.width * scale)))
    crop = crop.resize((nw, BODY_H), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    canvas.paste(crop, ((CANVAS_W - nw) // 2, GROUND_Y - BODY_H), crop)
    canvas.save(dst)


def run(cmd: list[str]) -> str:
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        raise RuntimeError(" ".join(map(str, cmd)) + "\n" + (r.stdout + r.stderr)[-1200:])
    return (r.stdout or "").strip()


def main() -> int:
    EXPORT.mkdir(parents=True, exist_ok=True)
    FRAMES.mkdir(parents=True, exist_ok=True)

    # 1. Key + register frames
    frame_files = {}
    for clip, spec in CLIPS.items():
        for name in spec["frames"]:
            src = ART / "hero_frames" / (name + ".png")
            if not src.is_file():
                print(f"MISSING hero frame: {src}", file=sys.stderr)
                return 1
            dst = FRAMES / (name + ".png")
            key_and_register(src, dst)
            frame_files[name] = dst
    print(f"keyed & registered {len(frame_files)} frames")

    # 2. Per-clip animation.json 3.0 packages (ASF video2dsprite engine_export)
    for clip, spec in CLIPS.items():
        clean_dir = EXPORT / ("clean_" + clip)
        if clean_dir.exists():
            shutil.rmtree(clean_dir)
        clean_dir.mkdir()
        hashes = []
        for i, name in enumerate(spec["frames"]):
            dst = clean_dir / f"clean_{i:03d}.png"
            shutil.copy2(frame_files[name], dst)
            hashes.append(sha(dst))
        sel = {
            "schema": "forge-frame-selection/v2",
            "status": "accepted",
            "sourceDirectory": clean_dir.name,
            "start": 0,
            "endExclusive": len(spec["frames"]),
            "sourceFiles": [f"clean_{i:03d}.png" for i in range(len(spec["frames"]))],
            "sourceHashes": hashes,
            "sourceIndices": list(range(len(spec["frames"]))),
            "durations_ms": spec["durations_ms"],
            "loopPolicy": spec["loop"],
            "events": spec["events"],
            "selectionMethod": "manual-key-pose"
        }
        sel_path = EXPORT / f"selection_{clip}.json"
        sel_path.write_text(json.dumps(sel, ensure_ascii=False, indent=2), encoding="utf-8")
        out_dir = EXPORT / ("anim3_" + clip)
        if out_dir.exists():
            shutil.rmtree(out_dir)
        cmd = [sys.executable, str(ASF / "skills/video2dsprite/scripts/engine_export.py"), "package",
               "--clean-dir", str(clean_dir), "--output-dir", str(out_dir),
               "--name", "qingqiu_fox_" + clip, "--selection", str(sel_path),
               "--formats", "png", "--key", "magenta", "--allow-key-residue",
               "--loop-policy", spec["loop"], "--source-size", f"{CANVAS_W},{CANVAS_H}",
               "--source-anchor", f"{ANCHOR[0]},{ANCHOR[1]}", "--body-height-px", str(BODY_H),
               "--art-source", "api"]
        print("package", clip, run(cmd)[:220])

    # 3. Combined clips manifest -> Godot SpriteFrames / Aseprite JSON atlas (ASF generate2dsprite)
    manifest_frames = []
    clips_v2 = {}
    idx = 0
    for clip, spec in CLIPS.items():
        ids = []
        for k, name in enumerate(spec["frames"]):
            manifest_frames.append({"name": name, "file": "frames/" + name + ".png"})
            ids.append(name)
            idx += 1
        clips_v2[clip] = {
            "frames": ids,
            "duration_ms": spec["durations_ms"],
            "loop_policy": spec["loop"],
            "events": [{"at": 1 if e["name"] == "impact" else 0, "name": e["name"]} for e in spec["events"]],
            "role": "player"
        }
    manifest = {
        "schema": "generate2dsprite.animation_clips.v2",
        "frames": manifest_frames,
        "anchor_px": ANCHOR,
        "clips": clips_v2,
        "states": {"idle": "idle", "move": "idle", "attack": "attack", "hurt": "hurt"},
        "art_source": "api",
        "body_height_px": BODY_H,
        "sampling": "linear",
        "pixel_art": False
    }
    mpath = EXPORT / "clips_manifest.json"
    mpath.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    built = EXPORT / "clips_build"
    if built.exists():
        shutil.rmtree(built)
    print("clips", run([sys.executable, str(ASF / "skills/generate2dsprite/scripts/build_animation_clips.py"),
                        "--manifest", str(mpath), "--output-dir", str(built)])[:220])
    engine_out = EXPORT / "godot_engine"
    if engine_out.exists():
        shutil.rmtree(engine_out)
    print("engine", run([sys.executable, str(ASF / "skills/generate2dsprite/scripts/export_engine.py"),
                         "--clips", str(built / "animation-clips.json"), "--target", "all",
                         "--output-dir", str(engine_out), "--name", "qingqiu_fox"])[:220])

    # 4. Card faces (resized to 512x682 for Godot/engine import)
    cards_dir = EXPORT / "cards"
    cards_dir.mkdir(parents=True, exist_ok=True)
    count = 0
    for src in sorted((ART / "cards").glob("*.png")):
        dst = cards_dir / src.name
        im = Image.open(src).convert("RGB")
        im.thumbnail((512, 682), Image.Resampling.LANCZOS)
        im.save(dst, optimize=True)
        count += 1
    print(f"cards exported: {count}")
    print("EXPORT OK:", EXPORT)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
