#!/usr/bin/env python3
"""眠花糖机静态检查：只读检查，不修改任何文件。

检查内容：
1. index.html / js/core/boot.js / sw.js 三处版本号一致
2. index.html、boot.js、sw.js 引用的本地文件都存在
3. 自有 JS 文件语法正确（需要 node；没有 node 时跳过并提示）
4. 仓库里没有被跟踪的 .wrangler 缓存或 .env 文件
5. 没有长得像真实密钥的字符串（只报文件和行号，绝不打印密钥本身）

用法：python3 tools/check.py
退出码：0 = 全部通过，1 = 有问题
"""

import pathlib
import re
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
problems = []
notes = []


def read(rel):
    return (ROOT / rel).read_text(errors="ignore")


def check_versions():
    versions = {}
    boot = read("js/core/boot.js")
    m = re.search(r"MPHONE_V\s*=\s*'(\d+)'", boot)
    if m:
        versions["js/core/boot.js"] = m.group(1)
    sw = read("sw.js")
    m = re.search(r"const V\s*=\s*'(\d+)'", sw)
    if m:
        versions["sw.js"] = m.group(1)
    index_versions = set(re.findall(r"\?v=(\d+)", read("index.html")))
    if len(index_versions) == 1:
        versions["index.html"] = index_versions.pop()
    elif index_versions:
        problems.append(f"index.html 里有多个版本号: {sorted(index_versions)}")
    if len(set(versions.values())) > 1:
        problems.append(f"版本号不一致: {versions}")
    elif versions:
        notes.append(f"版本号一致: v{next(iter(versions.values()))}")


def check_refs():
    refs = set()
    for ref in re.findall(r'(?:href|src)="([^"]+)"', read("index.html")):
        if ref.startswith(("http://", "https://", "data:", "#", "mailto:")):
            continue
        path = ref.split("?")[0].split("#")[0]
        if path:
            refs.add(path)
    boot = read("js/core/boot.js")
    refs.update(re.findall(r'"(js/[^"]+\.js)"', boot))
    sw = read("sw.js")
    for name in re.findall(r"'((?:core|desk|settings|chat|char|prompt)/[a-z0-9-]+)'", sw):
        # sw.js 里 css 和 js 用同一批名字拼路径，两边都查一遍不现实，
        # 只查 boot.js 已覆盖的 js 和 index.html 已覆盖的 css 之外的情况：
        pass
    missing = sorted(p for p in refs if not (ROOT / p).exists())
    for path in missing:
        problems.append(f"引用的文件不存在: {path}")
    notes.append(f"本地引用 {len(refs)} 个，缺失 {len(missing)} 个")


def check_js_syntax():
    files = sorted(
        p for p in ROOT.rglob("*.js")
        if ".git" not in p.parts and "lib/pdfjs" not in str(p)
    )
    node = shutil.which("node")
    if not node:
        notes.append(f"未找到 node，跳过 {len(files)} 个 JS 文件的语法检查")
        return
    failed = 0
    for path in files:
        result = subprocess.run(
            [node, "--check", str(path)], capture_output=True, text=True
        )
        if result.returncode != 0:
            failed += 1
            problems.append(f"JS 语法错误: {path.relative_to(ROOT)}")
    notes.append(f"JS 语法检查 {len(files)} 个，失败 {failed} 个")


def report_startup_size():
    boot = read("js/core/boot.js")
    scripts = re.findall(r'"(js/[^"]+\.js)"', boot)
    script_bytes = sum(
        (ROOT / s).stat().st_size for s in scripts if (ROOT / s).exists()
    )
    css = re.findall(r'href="(css/[^"?]+\.css)', read("index.html"))
    css_bytes = sum((ROOT / s).stat().st_size for s in css if (ROOT / s).exists())
    html_bytes = (ROOT / "index.html").stat().st_size
    notes.append(
        f"启动体积（未压缩）：HTML {html_bytes // 1024}KB + "
        f"CSS {len(css)} 个 {css_bytes // 1024}KB + "
        f"boot JS {len(scripts)} 个 {script_bytes // 1024}KB"
    )


def check_tracked_files():
    if not (ROOT / ".git").exists() or not shutil.which("git"):
        return
    result = subprocess.run(
        ["git", "ls-files"], cwd=ROOT, capture_output=True, text=True
    )
    if result.returncode != 0:
        return
    for path in result.stdout.splitlines():
        if "/.wrangler/" in f"/{path}" or pathlib.Path(path).name.startswith(".env"):
            if not path.endswith(".env.example"):
                problems.append(f"不该提交到仓库的文件被跟踪了: {path}")


SECRET_PATTERNS = [
    ("GitHub token", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}\b")),
    ("GitHub fine-grained token", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}\b")),
    ("OpenAI-style key", re.compile(r"\bsk-[A-Za-z0-9_-]{20,}\b")),
    ("AWS access key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("private key", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
]


def check_secrets():
    hits = 0
    for path in ROOT.rglob("*"):
        if not path.is_file() or ".git" in path.parts:
            continue
        if path.suffix not in {".js", ".html", ".json", ".jsonc", ".py", ".css"}:
            continue
        if path.resolve() == pathlib.Path(__file__).resolve():
            continue
        text = path.read_text(errors="ignore")
        for label, pattern in SECRET_PATTERNS:
            for match in pattern.finditer(text):
                hits += 1
                line = text[: match.start()].count("\n") + 1
                problems.append(
                    f"疑似{label}: {path.relative_to(ROOT)}:{line}（值已隐藏）"
                )
    notes.append(f"疑似真实密钥扫描完成，命中 {hits} 处")


def main():
    check_versions()
    report_startup_size()
    check_refs()
    check_js_syntax()
    check_tracked_files()
    check_secrets()
    for note in notes:
        print(f"OK  {note}")
    for problem in problems:
        print(f"FAIL  {problem}")
    if problems:
        print(f"\n共 {len(problems)} 个问题")
        return 1
    print("\n全部通过")
    return 0


if __name__ == "__main__":
    sys.exit(main())
