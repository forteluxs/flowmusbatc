import fs from 'node:fs';
import path from 'node:path';
import { IDriver, DriverResult, ParsedTrack } from '../core/types.js';
import { SelectorRegistry } from '../core/SelectorRegistry.js';

export class FlowMusicPlaywrightDriver implements IDriver {
  public readonly name = 'FlowMusicPlaywrightDriver';
  private selectorRegistry: SelectorRegistry;
  private outputDir: string;
  private browser: any = null;
  private page: any = null;

  constructor(outputDir?: string, selectorRegistry?: SelectorRegistry) {
    this.outputDir = outputDir || '/home/aaa/flowmusicba/output';
    this.selectorRegistry = selectorRegistry || new SelectorRegistry();
  }

  public async initialize(): Promise<boolean> {
    console.log(`[PlaywrightDriver] Initializing browser engine...`);
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }

    try {
      const playwright = await import('playwright');
      const userDataDir = '/home/aaa/flowmusicba/.browser_session';

      // Default to headless: true unless explicit HEADLESS=false is passed
      const isHeadless = process.env.HEADLESS === 'false' ? false : true;

      console.log(`[PlaywrightDriver] Launching Chromium (headless: ${isHeadless}) context at ${userDataDir}`);
      this.browser = await playwright.chromium.launchPersistentContext(userDataDir, {
        headless: isHeadless,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu'
        ]
      });

      const pages = this.browser.pages();
      this.page = pages.length > 0 ? pages[0] : await this.browser.newPage();

      console.log(`[PlaywrightDriver] Navigating to https://flowmusic.app/ ...`);
      await this.page.goto('https://flowmusic.app/', {
        waitUntil: 'domcontentloaded',
        timeout: 60000
      });

      return true;
    } catch (err: any) {
      console.error(`[PlaywrightDriver] Initialization Error:`, err?.message || err);
      console.log(`[PlaywrightDriver] If running in headless environment, ensure HEADLESS=true (default).`);
      return false;
    }
  }

  public async isReady(): Promise<boolean> {
    if (!this.page) return false;
    const selectors = this.selectorRegistry.getSelectors('promptInput');
    for (const sel of selectors) {
      try {
        const el = await this.page.$(sel);
        if (el) return true;
      } catch (e) {}
    }
    return false;
  }

  public async submitTrackPrompt(track: ParsedTrack, compiledPrompt: string): Promise<DriverResult> {
    if (!this.page) {
      return { success: false, errorMessage: 'Browser page is not initialized' };
    }

    try {
      const selectors = this.selectorRegistry.getSelectors('promptInput');
      let filled = false;

      for (const sel of selectors) {
        try {
          const el = await this.page.$(sel);
          if (el && (await el.isVisible())) {
            await el.fill(compiledPrompt);
            filled = true;
            console.log(`[PlaywrightDriver] Filled prompt input using: ${sel}`);
            break;
          }
        } catch (e) {}
      }

      if (!filled) {
        return { success: false, errorMessage: 'Could not locate prompt input textarea.' };
      }

      await this.page.waitForTimeout(1000);

      const btnSelectors = this.selectorRegistry.getSelectors('generateButton');
      let clicked = false;

      for (const sel of btnSelectors) {
        try {
          const btn = await this.page.$(sel);
          if (btn && (await btn.isVisible())) {
            await btn.click();
            clicked = true;
            console.log(`[PlaywrightDriver] Clicked generate button via: ${sel}`);
            break;
          }
        } catch (e) {}
      }

      if (!clicked) {
        return { success: false, errorMessage: 'Could not locate generate button.' };
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, errorMessage: err.message || 'Error submitting track prompt' };
    }
  }

  public async waitForCompletion(timeoutMs: number = 180000): Promise<boolean> {
    if (!this.page) return false;
    const startTime = Date.now();

    while (Date.now() - startTime < timeoutMs) {
      const audioUrl = await this.extractAudioUrl();
      if (audioUrl) {
        return true;
      }
      await this.page.waitForTimeout(3000);
    }

    return false;
  }

  public async extractAudioUrl(): Promise<string | null> {
    if (!this.page) return null;
    try {
      const audioSelectors = this.selectorRegistry.getSelectors('audioElement');
      for (const sel of audioSelectors) {
        const audioEl = await this.page.$(sel);
        if (audioEl) {
          const src = await audioEl.getAttribute('src');
          if (src) return src;
        }
      }
    } catch (e) {}
    return null;
  }

  public async saveAudioFile(track: ParsedTrack, audioUrl: string): Promise<string> {
    const albumFolder = path.join(this.outputDir, track.albumName.replace(/[^a-zA-Z0-9_\-]/g, '_'));
    if (!fs.existsSync(albumFolder)) {
      fs.mkdirSync(albumFolder, { recursive: true });
    }

    const safeTitle = `Track_${track.trackNumber}_${track.title.replace(/[^a-zA-Z0-9_\-]/g, '_')}.wav`;
    const targetFile = path.join(albumFolder, safeTitle);

    console.log(`[PlaywrightDriver] Downloading audio for "${track.title}"...`);

    const response = await this.page.request.get(audioUrl);
    const buffer = await response.body();

    const tempFile = path.join(albumFolder, `temp_${Date.now()}.audio`);
    fs.writeFileSync(tempFile, buffer);

    try {
      const { execSync } = await import('node:child_process');
      execSync(`ffmpeg -y -i "${tempFile}" "${targetFile}"`, { stdio: 'ignore' });
      if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
      console.log(`[PlaywrightDriver] Converted and saved WAV file to: ${targetFile}`);
    } catch (err) {
      console.warn(`[PlaywrightDriver] ffmpeg conversion failed, saving raw buffer to ${targetFile}`, err);
      fs.renameSync(tempFile, targetFile);
    }

    return targetFile;
  }

  public async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
    }
  }
}
