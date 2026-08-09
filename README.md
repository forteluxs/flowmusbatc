# 🎵 FlowMusic Batch Song Generator Pro

A robust, enterprise-grade batch song generator for [FlowMusic.app](https://flowmusic.app/) engineered adhering to clean architecture standards: **Separation of Concerns (SoC)**, **Dependency Inversion Principle (DIP)**, **DRY**, and **Resilient Selector Drift Protection**.

---

## 🏛️ Architectural Highlights

```
                       ┌─────────────────────────┐
                       │  .txt Album File / UI   │
                       └────────────┬────────────┘
                                    │
                                    ▼
                         ┌────────────────────┐
                         │   TrackParser.ts   │
                         └──────────┬─────────┘
                                    │
                                    ▼
                         ┌────────────────────┐
                         │   BatchQueue.ts    │
                         └──────────┬─────────┘
                                    │
                                    ▼
                         ┌────────────────────┐
                         │   BatchEngine.ts   │
                         └──────────┬─────────┘
                                    │
                         ┌──────────┴──────────┐
                         │  IDriver Interface  │ (DIP Abstraction)
                         └──────────┬──────────┘
                                    │
             ┌──────────────────────┴──────────────────────┐
             ▼                                             ▼
┌─────────────────────────┐                   ┌─────────────────────────┐
│  FlowMusicDOMDriver.ts  │                   │ FlowMusicPlaywright...  │
│   (Chrome Extension)    │                   │       (CLI / Node)      │
└────────────┬────────────┘                   └─────────────────────────┘
             │
             ▼
 ┌───────────────────────┐
 │ SelectorRegistry.ts   │ (Heuristic & Fallback Selector engine against UI drift)
 └───────────────────────┘
```

1. **Separation of Concerns (SoC)**:
   - `TrackParser`: Responsible solely for parsing raw `.txt` album files into domain objects (`ParsedTrack`).
   - `BatchQueue`: Manages item states, ordering, status transitions (`IDLE`, `GENERATING`, `SUCCESS`, `FAILED`), and event subscriptions.
   - `BatchEngine`: Orchestrates queue processing, safety delays, retries, and driver invocations.
   - `SelectorRegistry`: Isolates DOM selection logic and fallback chains to prevent failure when FlowMusic updates HTML/CSS selectors.

2. **Dependency Inversion Principle (DIP)**:
   - High-level business logic (`BatchEngine`, `BatchQueue`) depends strictly on the `IDriver` abstraction, never on specific browser APIs or CSS selectors.
   - Low-level drivers (`FlowMusicDOMDriver`, `FlowMusicPlaywrightDriver`) implement `IDriver`.

3. **Future Drift Protection**:
   - Multi-tier CSS selector fallbacks (ARIA labels, placeholder patterns, DOM structure).
   - Configurable delay (5s - 120s) and automatic retries to avoid rate limits or transient DOM timeouts.

---

## 🚀 Quick Start

### 1. Compile Code & Run Unit Tests

```bash
cd /home/aaa/flowmusicba/flowmusic-batch-generator
npm run build
npm test
```

### 2. Test CLI Parser on Sample Files

Run the parser on sample album files in `/home/aaa/flowmusicba/uraklining`:

```bash
npm run parse:cli /home/aaa/flowmusicba/uraklining
```

This will parse files like `saya akan lawan_flow.txt` or `A Place to Remain_flow.txt` and display structured track information & compiled prompt previews.

---

## 🧩 Installing Chrome Extension

1. Build the TypeScript bundle:
   ```bash
   npm run build
   ```
2. Open Chrome/Edge and navigate to `chrome://extensions`.
3. Enable **Developer mode** (toggle in top-right corner).
4. Click **Load unpacked** and select the folder:
   `/home/aaa/flowmusicba/flowmusic-batch-generator`
5. Navigate to [https://flowmusic.app/](https://flowmusic.app/).
6. Click the floating **🎵 Flow Batch AI** button in bottom-right corner to open the control panel.
7. Drag & drop `.txt` files directly into the panel and click **▶ Start Batch**.
