#!/usr/bin/env python3
"""在 Capacitor 生成的 AndroidManifest.xml 主 Activity 上锁定竖屏。"""
import re
import sys

path = sys.argv[1]
with open(path, 'r', encoding='utf-8') as f:
    text = f.read()

if 'android:screenOrientation=' in text:
    text = re.sub(r'android:screenOrientation="[^"]*"', 'android:screenOrientation="portrait"', text, count=1)
else:
    new_text, n = re.subn(
        r'(<activity\b[^>]*?)(/?>)',
        lambda m: m.group(1) + ' android:screenOrientation="portrait"' + m.group(2),
        text, count=1
    )
    if n != 1:
        raise SystemExit('未找到 <activity> 标签，无法锁定竖屏')
    text = new_text

with open(path, 'w', encoding='utf-8') as f:
    f.write(text)
print('locked portrait orientation ->', path)
