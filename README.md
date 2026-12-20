# RepeatReader

## In Testing

- Quick speech language selection (Deutsch / English prominent, other languages collapsed) and manual PWA force-update button.

## Motivation

When practicing pronunciation, shadowing a foreign language, or memorizing text line by line, normal text-to-speech players keep rushing ahead before you are ready. RepeatReader loops a single sentence over and over until you tap **Next Sentence**, letting you focus at your own pace—even down to `0.1×` speed.

## Features

- **Sentence-by-sentence loop**: Repeats the active sentence automatically until you press **Next Sentence** (or **Prev** / tap any sentence in the list).
- **Wide speed range (`0.1×` – `2.0×`)**: Fine-tune playback speed with the slider or `−` / `+` buttons.
- **Configurable repeat pause (`0.0 s` – `3.0 s`)**: Add breathing room between repetitions.
- **Voice selection**: Choose from the voices installed on your device.
- **Offline-ready & local storage**: Texts, reading positions, and settings are stored locally in your browser's IndexedDB. Can be installed as a PWA on mobile home screens.

## How to Use

1. Open the **Texts** tab, paste or type your text, and tap **Save & Read**.
2. In the **Player** tab, tap **Play** to start looping the first sentence.
3. Adjust **Speed**, **Repeat pause**, or **Voice** anytime—changes apply immediately.
4. Tap **Next Sentence** when you are ready to move on and loop the next sentence.
5. On mobile browsers (Chrome/Safari), use **Add to Home Screen** / **Install App** for full-screen offline use.

## Live Demo

- [RepeatReader on GitHub Pages](https://silidev.github.io/repeatReader/)

## Tested Environment

- Tested on Windows 11 with Node.js v26.13.1, Vite 6, Vitest 3, and modern Chromium-based browsers supporting the Web Speech API (`speechSynthesis`) and IndexedDB.

## More Tools
- Browse all my open-source web, Windows & Antigravity tools at [silidev.github.io](https://silidev.github.io/).
