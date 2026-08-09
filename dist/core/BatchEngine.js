import { PromptBuilder } from './PromptBuilder.js';
export class BatchEngine {
    queue;
    driver;
    config;
    isRunning = false;
    isPaused = false;
    constructor(queue, driver, config) {
        this.queue = queue;
        this.driver = driver;
        this.config = {
            delayBetweenTracksMs: 15000,
            maxRetries: 3,
            autoDownloadAudio: true,
            soundAlertOnComplete: true,
            customPromptPrefix: '',
            driverType: 'dom',
            ...config
        };
    }
    updateConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
    }
    getConfig() {
        return { ...this.config };
    }
    async start() {
        if (this.isRunning) {
            console.warn('[BatchEngine] Engine is already running.');
            return;
        }
        this.isRunning = true;
        this.isPaused = false;
        console.log('[BatchEngine] Starting batch processing engine...');
        const isDriverReady = await this.driver.initialize();
        if (!isDriverReady) {
            console.error('[BatchEngine] Driver failed to initialize. Aborting batch processing.');
            this.isRunning = false;
            return;
        }
        while (this.isRunning) {
            if (this.isPaused) {
                await this.sleep(1000);
                continue;
            }
            const item = this.queue.getNextPending();
            if (!item) {
                console.log('[BatchEngine] All pending tracks completed.');
                this.isRunning = false;
                break;
            }
            await this.processItem(item);
            if (this.isRunning && this.queue.getNextPending()) {
                console.log(`[BatchEngine] Waiting safety delay of ${this.config.delayBetweenTracksMs / 1000}s before next track...`);
                await this.sleep(this.config.delayBetweenTracksMs);
            }
        }
        this.isRunning = false;
    }
    pause() {
        this.isPaused = true;
        console.log('[BatchEngine] Engine paused.');
    }
    resume() {
        this.isPaused = false;
        console.log('[BatchEngine] Engine resumed.');
    }
    stop() {
        this.isRunning = false;
        this.isPaused = false;
        console.log('[BatchEngine] Engine stopped.');
    }
    isActive() {
        return this.isRunning;
    }
    async processItem(item) {
        this.queue.updateStatus(item.id, 'GENERATING', { progress: 10 });
        const compiledPrompt = PromptBuilder.compilePrompt(item.track, this.config);
        console.log(`[BatchEngine] Processing Track #${item.track.trackNumber}: "${item.track.title}"`);
        let attempts = 0;
        let success = false;
        let audioUrl = undefined;
        while (attempts < this.config.maxRetries && !success && this.isRunning) {
            attempts++;
            const submitResult = await this.driver.submitTrackPrompt(item.track, compiledPrompt);
            if (!submitResult.success) {
                console.warn(`[BatchEngine] Attempt ${attempts}/${this.config.maxRetries} failed: ${submitResult.errorMessage}`);
                if (attempts < this.config.maxRetries) {
                    await this.sleep(5000);
                    continue;
                }
                this.queue.updateStatus(item.id, 'FAILED', {
                    errorMessage: submitResult.errorMessage || 'Failed to submit prompt'
                });
                return;
            }
            this.queue.updateStatus(item.id, 'GENERATING', { progress: 50 });
            const completed = await this.driver.waitForCompletion(180000);
            if (completed) {
                audioUrl = (await this.driver.extractAudioUrl()) || undefined;
                success = true;
            }
            else {
                console.warn(`[BatchEngine] Generation timeout on attempt ${attempts}`);
            }
        }
        if (success) {
            if (audioUrl && typeof this.driver.saveAudioFile === 'function') {
                try {
                    const savedPath = await this.driver.saveAudioFile(item.track, audioUrl);
                    console.log(`[BatchEngine] Saved audio file to: ${savedPath}`);
                }
                catch (saveErr) {
                    console.warn(`[BatchEngine] Failed to save audio file:`, saveErr);
                }
            }
            this.queue.updateStatus(item.id, 'SUCCESS', { progress: 100, audioUrl });
            console.log(`[BatchEngine] Track "${item.track.title}" completed successfully!`);
        }
        else {
            this.queue.updateStatus(item.id, 'FAILED', {
                errorMessage: `Generation timed out after ${this.config.maxRetries} attempts`
            });
        }
    }
    sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
}
