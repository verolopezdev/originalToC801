
import {
  NativeAdFeed,
  NativeAdTemplate,
} from '@capacitor-community/admob';

import { Capacitor } from '@capacitor/core';
import { initializeAdMob } from './Admob';

type FeedConfig = {
  feedId: string;
  template: NativeAdTemplate;
  isPremium: boolean;
  isTesting?: boolean;
};

class NativeAdManager {
  private feeds = new Map<string, NativeAdFeed>();
  private pending = new Map<string, Promise<NativeAdFeed | null>>();
  private generations = new Map<string, number>();

  // Tracks all currently open menus and modals.
  private activeOverlays = new Set<string>();

  // Prevents unnecessary pause/resume calls.
  private overlayPaused = false;

  async createFeed(config: FeedConfig): Promise<NativeAdFeed | null> {
    const {
      feedId,
      template,
      isPremium,
      isTesting = true,
    } = config;

    if (isPremium || !Capacitor.isNativePlatform()) {
      return null;
    }

    const existing = this.feeds.get(feedId);
    if (existing) return existing;

    const pending = this.pending.get(feedId);
    if (pending) return pending;

    const generation = this.generations.get(feedId) ?? 0;

    const task = Promise.resolve().then(async () => {
      try {
        await initializeAdMob();

        // Check whether this request was cancelled.
        if ((this.generations.get(feedId) ?? 0) !== generation) {
          return null;
        }

        const feed = await NativeAdFeed.create({
          feedId,
          template,
          isTesting,
        });

        // If the page was left while creating the feed, destroy it.
        if ((this.generations.get(feedId) ?? 0) !== generation) {
          await feed.destroy();
          return null;
        }

        this.feeds.set(feedId, feed);

        console.log(`[AdMob] Feed created: ${feedId}`);

        // Pause newly created feeds if an overlay is open.
        if (this.activeOverlays.size > 0) {
          try {
            await feed.pause();
          } catch (error) {
            console.error(
              `[AdMob] Failed to pause new feed: ${feedId}`,
              error
            );
          }
        }

        return feed;
      } catch (error) {
        console.error(`[AdMob] Feed creation failed: ${feedId}`, error);
        return null;
      } finally {
        if (this.pending.get(feedId) === task) {
          this.pending.delete(feedId);
        }
      }
    });

    this.pending.set(feedId, task);

    return task;
  }

  getFeed(feedId: string): NativeAdFeed | undefined {
    return this.feeds.get(feedId);
  }

  async destroyFeed(feedId: string): Promise<void> {
    // Invalidate any creation currently in progress.
    const generation = this.generations.get(feedId) ?? 0;
    this.generations.set(feedId, generation + 1);

    this.pending.delete(feedId);

    const feed = this.feeds.get(feedId);
    this.feeds.delete(feedId);

    if (!feed) return;

    try {
      await feed.destroy();
      console.log(`[AdMob] Feed destroyed: ${feedId}`);
    } catch (error) {
      console.error(`[AdMob] Feed destruction failed: ${feedId}`, error);
    }
  }

  async destroyAll(): Promise<void> {
    const feedIds = new Set([
      ...this.feeds.keys(),
      ...this.pending.keys(),
    ]);

    await Promise.all(
      Array.from(feedIds).map(id => this.destroyFeed(id))
    );
  }

  // Pause all currently existing feeds.
  async pauseAll(): Promise<void> {
    await Promise.all(
      Array.from(this.feeds.values()).map(async feed => {
        try {
          await feed.pause();
        } catch (error) {
          console.error('[AdMob] Failed to pause feed:', error);
        }
      })
    );
  }

  // Resume all currently existing feeds.
  resumeAll(): void {
    this.feeds.forEach(feed => {
      try {
        feed.resume();
      } catch (error) {
        console.error('[AdMob] Failed to resume feed:', error);
      }
    });
  }

  // Register an open overlay.
  openOverlay(id: string): void {
    const wasEmpty = this.activeOverlays.size === 0;

    this.activeOverlays.add(id);

    if (wasEmpty && this.activeOverlays.size > 0) {
      this.overlayPaused = true;
      void this.pauseAll();
    }
  }

  // Register a closed overlay.
  closeOverlay(id: string): void {
    this.activeOverlays.delete(id);

    if (this.activeOverlays.size === 0 && this.overlayPaused) {
      this.overlayPaused = false;
      this.resumeAll();
    }
  }

  // Useful for checking overlay state.
  hasOpenOverlays(): boolean {
    return this.activeOverlays.size > 0;
  }
}

export default new NativeAdManager();
