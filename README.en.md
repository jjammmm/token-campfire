<p align="center"><a href="README.md">한국어</a> · <b>English</b> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a></p>

<p align="center">
  <img src="images/hero.png" width="800" alt="A pixel campfire burning in a forest at night. The fire grows until it becomes a dragon, then a phoenix, and then shrinks again.">
</p>

<h1 align="center">Token Campfire (토큰멍)</h1>

<p align="center">A pixel-art campfire that burns as fast as your AI burns tokens</p>

A campfire to watch while your AI works. It floats on your Mac or Windows screen and flares up whenever Claude Code, Codex, Antigravity or Gemini CLI gets to work. The more tokens they use, the bigger the fire. When the work is done, it settles back down to embers.

<p align="center">
  <img src="images/desk.png" width="800" alt="A Mac screen with only the campfire floating over the window you are working in. The menu bar also shows a small fire and the current speed.">
</p>

There is no background, just the fire. Click where there is no fire, and the click goes to the window behind it.

On your computer the app is called 토큰멍 (*token-meong*). The name comes from 불멍 (*bul-meong*), the Korean word for gazing into a fire and thinking of nothing. **The app's menu is in Korean only for now**, so this page shows each Korean name together with what it means.

## Download

It's free.

| | File | You need | Tested on |
| --- | --- | --- | --- |
| Mac | [Download for Mac](https://github.com/jjammmm/token-campfire/releases/latest/download/token-campfire-mac.dmg) (87MB) | macOS 13 or later, Apple silicon (M1 or later) | macOS 26 |
| Windows | [Download for Windows](https://github.com/jjammmm/token-campfire/releases/latest/download/token-campfire-windows.zip) (142MB) | Windows 10 or later, 64-bit (x64) | Windows Server 2025 (same foundation as Windows 11) |

### Opening it for the first time

The app isn't signed yet (a signature is how a computer checks who made an app), so your computer blocks it the first time you open it. If you downloaded the file from this page, you can open it like this.

**Mac**

1. Open the downloaded file and drag 토큰멍 onto the "응용 프로그램" folder next to it. That is your Applications folder.
2. Open 토큰멍 from your Applications folder. When a window says it was not opened, click "Done".
3. In System Settings, go to "Privacy & Security", scroll down and click "Open Anyway". If a window asks once more whether to open it, click "Open Anyway" there too, then confirm with your password or Touch ID. The button in System Settings stays there for about an hour after step 2.

**Windows**

1. Unzip the downloaded file and put the unzipped folder somewhere you won't delete it. The app won't start if you open it from inside the zip file.
2. Open `토큰멍.exe` in that folder. If a blue window appears, click "More info" and then "Run anyway".

On a Mac managed by your company, or on Windows 11 with Smart App Control turned on, it may be blocked with no way to open it.

### Installing from the code

If you use a terminal, you can also get the code and build the app on your own computer. macOS doesn't block an app built this way. You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22.13 or later.

```bash
git clone https://github.com/jjammmm/token-campfire.git
cd token-campfire
npm install
npm run pack -- 설치
```

On a Mac, the app goes into your Applications folder and starts right away (설치 means "install"). On Windows, run `npm run pack` instead of the last line, move the new `dist\토큰멍` folder wherever you like, and open `토큰멍.exe`.

If you use Claude Code, you can also give it the address of this page and ask it to install the app.

## Reading the fire

<p align="center">
  <img src="images/speed.png" width="800" alt="Five campfires at 0, 50, 100, 200 and 400 tokens per second. The faster the speed, the bigger the fire.">
</p>

- The number in the speech bubble is how many tokens are being used per second. `1.4k/s` means 1,400 tokens per second.
- When the speed doubles, the area of the fire doubles too. The fire is biggest at 400/s, and you can change that number.
- When an answer is finished, a log flies in. The more tokens the answer took, the bigger the log.
- When several AIs work at once, the fire burns at their combined speed.

## What you might see now and then

| Dragon | Phoenix | Fire gone out | Ashes |
| :---: | :---: | :---: | :---: |
| <img src="images/dragon.png" width="168" alt="A dragon coiled around the campfire"> | <img src="images/phoenix.png" width="168" alt="A phoenix with its wings spread"> | <img src="images/out.png" width="168" alt="Logs with no fire and a zzz bubble"> | <img src="images/ash.png" width="168" alt="Ashes and a bubble with the time left"> |
| When the 20-second average<br>goes above 500/s | When the 20-second average<br>goes above 1k/s | After 5 hours<br>with no work | When you have used up<br>your usage limit |

A fire that has gone out comes back when work starts again. The ashes show how long until your limit resets. When it does, a phoenix rises from the ashes and fresh logs are stacked up.

## Supported AI tools

| AI | Where the fire reacts |
| --- | --- |
| Claude Code | Terminal, the Code tab in the Claude app, editor extensions |
| Codex | Terminal, Codex in the ChatGPT app, editor extensions |
| Antigravity | Checked with IDE 2.10. Conversations from older versions can't be read. |
| Gemini CLI | 0.39 or later. Still being tested. |

**It does not react to chats.** Chatting with Claude, ChatGPT or Gemini, in an app or on the web, leaves no token record on your computer. The same goes for work that runs in the cloud. When you use Claude Code through Remote Control, the fire burns on the computer that is doing the work, not on the device you are watching from. It doesn't react to AIs running inside WSL on Windows yet, either.

## How to use it

Drag the campfire to move it where you like. To open the menu, right-click the campfire, or click the small fire in the menu bar (Mac) or the taskbar (Windows).

On Windows, the small fire may be tucked away behind the `^` on the right side of the taskbar. Drag it onto the taskbar to keep it in view.

| Menu | Choices (the default is in bold) |
| --- | --- |
| 말풍선 숫자 (number in the bubble) | **항상 보기 (always show)**, 마우스를 올렸을 때만 (only when you point at it) |
| 말풍선 위치 (bubble position) | **모닥불 위 (above the fire)**, 모닥불 아래 (below the fire) |
| 메뉴 막대 숫자 (number in the menu bar, Mac) | **보이기 (show)**, 숨기기 (hide) |
| 크기 (size) | 작게 (small), **보통 (medium)**, 크게 (large), 최대 (largest) |
| 토큰 속도 기준 (token speed settings) | Type in the speeds that bring out the biggest fire (**400/s**), the dragon (**500/s**) and the phoenix (**1,000/s**). You can also stop it from turning into a dragon or a phoenix. |
| 장면 미리 보기 (preview a scene) | 가장 큰 불 (biggest fire), 용 (dragon), 불사조 (phoenix), 5시간 쉬어서 꺼진 불 (fire gone out), 한도를 다 써서 남은 재 (ashes) |
| 로그인할 때 자동으로 켜기 (start at login) | On, **off** |
| 새 버전 확인 (check for a new version) | Opens the download page in your browser. The version you are using is shown here too. |

## Privacy

To know how many tokens are used, the app has to read the work logs that AI tools leave on your computer, and those logs contain your conversations. So it is built to take out only the numbers it needs and to send nothing anywhere.

- **What it reads** (`~` is your home folder): `~/.claude/projects`, `~/.codex/sessions`, `~/.gemini/tmp`, `~/.gemini/antigravity*/conversations`
- **What it takes out**: token counts, when work starts and ends, when the AI last worked, when your limit resets
- **What it never takes out**: your conversations, file names, project names
- **What it changes**: nothing. It only reads the logs.
- **What it sends**: nothing. The app does not connect to the internet. Even "새 버전 확인" (check for a new version) just opens this repository in your browser.

All of the code is public so that you can check for yourself. The code that reads the logs is all in one file, [app/watch.js](app/watch.js), and the code that blocks the app's internet access is in [main.js](main.js). The comments in the code are in Korean.

## FAQ

### The fire isn't moving

It isn't supposed to move while you type in a chat. It burns only when one of the [supported AI tools](#supported-ai-tools) is working on this computer. `0/s` means no AI is working right now, and `zzz` means there has been no work for more than 5 hours.

### The fire looks choppy

If your computer is set to reduce motion, the fire changes only once every 1.5 seconds, no logs fly in, and it doesn't turn into a dragon or a phoenix. For a smooth fire, turn off "Reduce motion" on a Mac or turn on "Animation effects" on Windows.

### Does this app use tokens too?

No. It never asks an AI anything. It only reads numbers from the log files that AI tools have already left on your computer. It doesn't affect your usage limit, either.

### Is the number accurate?

The exact token count is recorded when an answer is finished. While the answer is being written, the fire burns at the recent speed. Once it is done, the fire burns on or dies down to match what was really used. What you type isn't counted, only the tokens the AI spends on thinking and answering.

### How do I hide it for a while, or quit?

Right-click the campfire and choose "모닥불 숨기기" (hide the campfire) or "종료" (quit).

### How do I update it?

Choose "새 버전 확인" (check for a new version) in the menu, and the download page opens. If there is a newer version than the one shown in the menu, download it, quit 토큰멍, and replace the old app with the new one. Your settings are kept.

### How do I remove it?

Turn off "로그인할 때 자동으로 켜기" (start at login) in the menu and quit. Then delete 토큰멍 from your Applications folder on a Mac, or the folder that contains `토큰멍.exe` on Windows. Your settings stay in `~/Library/Application Support/토큰멍` on a Mac and in `%APPDATA%\토큰멍` on Windows, and you can delete those too.

### I want to report a problem

Please leave it in this repository's [Issues](https://github.com/jjammmm/token-campfire/issues). The cause is easier to find if you say whether you use a Mac or Windows and which version the menu shows. Don't upload your work logs, because they contain your conversations.

## License

- Anyone may use it for free and share it unmodified. You may use it on a work computer too.
- The code is under [GPL-3.0](LICENSE). If you share a modified version of the code, you have to make the modified code public under the same terms too.
- The artwork and the names "토큰멍" and "Token Campfire" may not be used in other apps or products without permission. The details are in the [terms for the artwork and names](LICENSE-ART.md), which have an English section.

---

Token Campfire is made by one person and has nothing to do with Anthropic, OpenAI or Google. Product names are trademarks of their owners.
