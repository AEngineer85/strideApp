#!/usr/bin/env python3
"""What the release workflow needs to know about a version. Standard library only.

  update_manifest.py version          is there something new to publish? (GITHUB_OUTPUT lines)
  update_manifest.py approval         stop unless the release environment (JSON on stdin) needs a reviewer
  update_manifest.py manifest X.apk   check a signed APK, and print its update.json
  update_manifest.py notes            the release notes, as Markdown

Anything wrong stops it with an error, which stops the release.
"""
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "console/stride"
PACKAGE = "dev.stride.hud"
MAX_BYTES = 64 * 1024 * 1024   # the same limit as Updates.kt


def die(why):
    sys.exit(f"::error::{why}")


def gradle_version():
    text = (APP / "app/build.gradle.kts").read_text()
    code = re.search(r"^\s*versionCode = (\d+)\s*$", text, re.M)
    name = re.search(r'^\s*versionName = "([0-9]+(?:\.[0-9]+)*)"\s*$', text, re.M)
    if not code or not name:
        die("Can't find versionCode and versionName in build.gradle.kts.")
    return int(code[1]), name[1]


def notes_for(code):
    d = json.loads((APP / "update-notes.json").read_text())
    if d.get("versionCode") != code:
        die(f"update-notes.json describes {d.get('versionCode')}, but this is {code}.")
    notes = []
    for n in d["notes"]:
        title, text = n["title"].strip(), n.get("text", "").strip()
        if not title or len(title) > 80 or len(text) > 240:
            die(f"A note needs a title of up to 80 characters and a text of up to 240: {title!r}")
        notes.append({"title": title, "text": text, "moves": bool(n.get("moves", False))})
    if not 1 <= len(notes) <= 8:
        die("update-notes.json needs one to eight notes.")
    return notes


def published():
    """The newest published versionCode, or 0 if there has never been one."""
    repo = os.environ["GITHUB_REPOSITORY"]
    tags = subprocess.run(
        ["gh", "api", f"repos/{repo}/releases?per_page=100", "--jq", ".[].tag_name"],
        check=True, capture_output=True, text=True).stdout.split()
    codes = [int(m[1]) for m in (re.fullmatch(r"stride-.+-(\d+)", t) for t in tags) if m]
    return max(codes, default=0)


def tools(name):
    found = sorted((Path(os.environ["ANDROID_HOME"]) / "build-tools").glob(f"*/{name}"),
                   key=lambda p: [int(x) for x in re.findall(r"\d+", p.parent.name)])
    return str(found[-1]) if found else die(f"No {name} in the Android SDK.")


def version():
    code, name = gradle_version()
    notes_for(code)
    newest = published()
    print(f"publish={'true' if code > newest else 'false'}")
    print(f"name={name}")
    print(f"tag=stride-{name}-{code}")


def approval():
    try:
        rules = json.load(sys.stdin).get("protection_rules") or []
    except ValueError:
        rules = []
    if not any(r.get("type") == "required_reviewers" and r.get("reviewers") for r in rules):
        die("The release environment has no required reviewer, so this would publish without asking. See docs/RELEASING.md.")


def manifest(apk):
    code, name = gradle_version()
    notes = notes_for(code)
    path = Path(apk)
    badging = subprocess.run([tools("aapt2"), "dump", "badging", apk],
                             check=True, capture_output=True, text=True).stdout
    head = re.search(r"^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", badging, re.M)
    if not head or (head[1], int(head[2]), head[3]) != (PACKAGE, code, name):
        die(f"This APK is {head.groups() if head else 'unreadable'}, not {(PACKAGE, code, name)}.")
    if "application-debuggable" in badging:
        die("This is a debug build.")
    min_sdk = re.search(r"^(?:minSdkVersion|sdkVersion):'(\d+)'", badging, re.M)
    if not min_sdk:
        die("Can't read the APK's minimum Android version.")
    # The simulator has its own package name. This reads the code as well,
    # with the script that came with it, if it is in this version.
    script = APP / "check-apk.sh"
    if script.exists():
        kind = subprocess.run([str(script), apk], check=True, capture_output=True, text=True).stdout.strip()
        if kind != "treadmill":
            die(f"check-apk.sh says this is the {kind}.")
    subprocess.run([tools("apksigner"), "verify", apk], check=True, stdout=sys.stderr)
    data = path.read_bytes()
    if len(data) > MAX_BYTES:
        die("The APK is bigger than STRIDE will download.")
    json.dump({
        "versionCode": code, "versionName": name, "minSdk": int(min_sdk[1]),
        "tag": path.stem, "file": path.name, "size": len(data),
        "sha256": hashlib.sha256(data).hexdigest(), "notes": notes,
    }, sys.stdout, indent=2)


def release_notes():
    for n in notes_for(gradle_version()[0]):
        moves = " *(changes the belt or the deck)*" if n["moves"] else ""
        print(f"- **{n['title']}**{moves}  \n  {n['text']}")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a == ["version"]: version()
    elif a == ["approval"]: approval()
    elif a == ["notes"]: release_notes()
    elif len(a) == 2 and a[0] == "manifest": manifest(a[1])
    else: sys.exit(__doc__)
