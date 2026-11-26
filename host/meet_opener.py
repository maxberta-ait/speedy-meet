#!/usr/bin/python3
"""Native messaging host: opens a Google Meet URL in the installed Google Meet app (Chrome PWA).

If a Meet app window is open on its home/landing page (not in a meeting), the meeting is
loaded there. Otherwise the Meet app is launched at the meeting URL in a new window.
"""
import datetime, json, os, struct, subprocess, sys

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PROFILE = "Default"
MEET_APP_ID = "kjgfgldnnfoeklkmfkjfagphfepbbdan"
LOG = os.path.expanduser("~/Tools/meet-app-opener/host.log")

# Extensions can't see installed-app windows, but AppleScript can. A Meet app window has a
# single tab; reuse one whose page is the Meet home/landing page.
REUSE_SCRIPT = '''
on run argv
  set target to item 1 of argv
  tell application "Google Chrome"
    repeat with w in windows
      if (count of tabs of w) is 1 then
        set u to URL of active tab of w
        if u starts with "https://meet.google.com/home" or u starts with "https://meet.google.com/landing" or u is "https://meet.google.com/" then
          set URL of active tab of w to target
          set index of w to 1
          activate
          return "reused"
        end if
      end if
    end repeat
  end tell
  return "none"
end run
'''

def log(text):
    try:
        with open(LOG, "a") as f:
            f.write(f"{datetime.datetime.now().isoformat(timespec='seconds')} {text}\n")
    except OSError:
        pass

def read_msg():
    raw = sys.stdin.buffer.read(4)
    if len(raw) < 4:
        return None
    return json.loads(sys.stdin.buffer.read(struct.unpack("<I", raw)[0]))

def send(obj):
    data = json.dumps(obj).encode()
    sys.stdout.buffer.write(struct.pack("<I", len(data)) + data)
    sys.stdout.buffer.flush()

def try_reuse(url):
    try:
        r = subprocess.run(["/usr/bin/osascript", "-e", REUSE_SCRIPT, url],
                           capture_output=True, text=True, timeout=5)
        if r.returncode != 0:
            log(f"reuse error: {r.stderr.strip()}")
        return r.stdout.strip() == "reused"
    except Exception as e:
        log(f"reuse error: {e}")
        return False

def launch(url):
    subprocess.Popen(
        [CHROME, f"--profile-directory={PROFILE}", f"--app-id={MEET_APP_ID}",
         f"--app-launch-url-for-shortcuts-menu-item={url}"],
        stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        start_new_session=True)

msg = read_msg() or {}
url = str(msg.get("url", ""))
if not url.startswith("https://meet.google.com/") or any(c in url for c in "\r\n\0\""):
    send({"ok": False, "error": "not a Meet URL"})
    sys.exit(0)
try:
    if try_reuse(url):
        log(f"reused window: {url}")
    else:
        launch(url)
        log(f"new window: {url}")
    send({"ok": True})
except Exception as e:
    log(f"failed: {url} {e}")
    send({"ok": False, "error": str(e)})
