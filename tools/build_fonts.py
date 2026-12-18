#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
重新生成前端使用的中文字体子集（static/fonts/*.woff2）。
当你在 HTML / JS / CSS / server.py 里新增了界面文案，且希望新字也用上手写字体时运行：

    python tools/build_fonts.py

需要：pip install fonttools brotli
首次运行会从 jsDelivr 下载两款开源字体（ZCOOL XiaoWei、LXGW WenKai Lite）到系统临时目录。
"""
from __future__ import annotations

import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FONTS = {
    "xiaowei": (
        "ZCOOLXiaoWei-Regular.ttf",
        "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/zcoolxiaowei/ZCOOLXiaoWei-Regular.ttf",
    ),
    "wenkai": (
        "LXGWWenKaiLite-Regular.ttf",
        "https://cdn.jsdelivr.net/gh/lxgw/LxgwWenKai-Lite@v1.520/fonts/TTF/LXGWWenKaiLite-Regular.ttf",
    ),
}

EXTRA = (
    "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
    "，。！？：；、“”‘’「」『』（）《》【】〈〉—…·～→←↑↓✦✧★☆♥♡✓×÷＋－＝％"
    "年月日时分秒天小时以后前第共个条位朋友祝福愿望新年快乐元旦解封保密已挂满谢谢大家辛苦啦"
)


def collect_chars() -> str:
    files = [ROOT / "server.py"]
    files += sorted((ROOT / "static").glob("*.html"))
    files += sorted((ROOT / "static" / "js").glob("*.js"))
    files += sorted((ROOT / "static" / "css").glob("*.css"))
    files += sorted((ROOT / "private").glob("*.html"))
    chars: set[str] = set(EXTRA)
    for path in files:
        if path.exists():
            chars.update(path.read_text(encoding="utf-8"))
    return "".join(sorted(c for c in chars if ord(c) >= 32 and c != "\x7f"))


def main() -> None:
    cache = Path(tempfile.gettempdir()) / "wish_tree_fonts"
    cache.mkdir(parents=True, exist_ok=True)
    chars_file = cache / "chars.txt"
    text = collect_chars()
    chars_file.write_text(text, encoding="utf-8")
    out_dir = ROOT / "static" / "fonts"
    out_dir.mkdir(parents=True, exist_ok=True)
    print(f"收集到 {len(text)} 个字符")
    for name, (filename, url) in FONTS.items():
        src = cache / filename
        if not src.exists():
            print(f"下载字体 {filename} …")
            urllib.request.urlretrieve(url, src)
        out = out_dir / f"{name}.woff2"
        cmd = [
            sys.executable, "-m", "fontTools.subset", str(src),
            f"--text-file={chars_file}", "--flavor=woff2",
            f"--output-file={out}", "--layout-features=*", "--no-hinting",
        ]
        subprocess.run(cmd, check=True)
        print(f"生成 {out.relative_to(ROOT)} ({out.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
