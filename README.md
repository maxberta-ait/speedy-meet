# Meet App Opener

Chrome extension that opens Google Meet meeting links in the installed Google Meet app (Chrome PWA), keeping the meeting code.

- If a Meet app window is open on its home page, the meeting loads there.
- Otherwise the Meet app opens the meeting in a new window. A window that is in a call is never reused.
- The browser tab closes by itself (or goes back, if it was showing another page).
- Click the toolbar icon to turn it on or off. Add `?inbrowser` to a link to keep that meeting in the browser.

## How it works

Extensions can't open an installed app at a URL, and can't see app windows, so the extension hands each meeting link to a small native messaging helper (`host/meet_opener.py`). The helper uses AppleScript to find an idle Meet window, or runs:

```
Google Chrome --profile-directory=Default --app-id=kjgfgldnnfoeklkmfkjfagphfepbbdan --app-launch-url-for-shortcuts-menu-item=<meeting URL>
```

It logs each link to `host.log`.

## Setup (macOS)

1. Run `./install.sh` to register the helper with Chrome.
2. In `chrome://extensions`, turn on Developer mode, click **Load unpacked** and pick the `extension` folder. The ID should be `fjhomleenopcmjpamoinfideeliibbfk` (fixed by the `key` in the manifest).
3. In `chrome://app-settings/kjgfgldnnfoeklkmfkjfagphfepbbdan`, set supported links to **Open in Chrome browser**, so Chrome doesn't also open Meet links in the app itself.

The profile (`Default`) and Meet app ID are set at the top of `host/meet_opener.py`. `key.pem` (the private key behind the extension ID) is deliberately not in the repo.
