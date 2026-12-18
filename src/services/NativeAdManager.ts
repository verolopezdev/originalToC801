
import {
  NativeAdFeed,
  NativeAdTemplate,
  NativeAdPluginEvents,
} from '@capacitor-community/admob';

import type { PluginListenerHandle } from '@capacitor/core';
import { Capacitor } from '@capacitor/core';
import { initializeAdMob } from './Admob';

type FeedConfig = {
  feedId: string;
  template: NativeAdTemplate;
  isPremium: boolean;
  isTesting?: boolean;
};

export type NativeAdSlotStatus =
  | 'loading'
  | 'loaded'
  | 'failed';

type SlotListener = (status: NativeAdSlotStatus) => void;

type FeedListeners = {
  loaded: PluginListenerHandle;
  failed: PluginListenerHandle;
};

class NativeAdManager {
  private feeds = new Map<string, NativeAdFeed>();
  private pending = new Map<string, Promise<NativeAdFeed | null>>();
  private generations = new Map<string, number>();

  private feedListeners = new Map<string, FeedListeners>();

  private slotStatuses = new Map<string, NativeAdSlotStatus>();
  private slotSubscribers = new Map<string, Set<SlotListener>>();

  private activeOverlays = new Set<string>();
  private overlayPaused = false;

  private getSlotId(feedId: string, slotKey: string): string {
    return `${feedId}::${slotKey}`;
  }

  private setSlotStatus(
    feedId: string,
    slotKey: string,
    status: NativeAdSlotStatus
  ): void {
    const id = this.getSlotId(feedId, slotKey);

    this.slotStatuses.set(id, status);

    this.slotSubscribers.get(id)?.forEach(listener => {
      listener(status);
    });
  }

  getSlotStatus(
    feedId: string,
    slotKey: string
  ): NativeAdSlotStatus | undefined {
    return this.slotStatuses.get(this.getSlotId(feedId, slotKey));
  }

  subscribeToSlot(
    feedId: string,
    slotKey: string,
    listener: SlotListener
  ): () => void {
    const id = this.getSlotId(feedId, slotKey);

    let subscribers = this.slotSubscribers.get(id);

    if (!subscribers) {
      subscribers = new Set();
      this.slotSubscribers.set(id, subscribers);
    }

    subscribers.add(listener);

    const currentStatus = this.slotStatuses.get(id);

    if (currentStatus) {
      listener(currentStatus);
    }

    return () => {
      const current = this.slotSubscribers.get(id);

      current?.delete(listener);

      if (current?.size === 0) {
        this.slotSubscribers.delete(id);
      }
    };
  }

  setSlotLoading(feedId: string, slotKey: string): void {
    this.setSlotStatus(feedId, slotKey, 'loading');
  }

  async releaseSlot(feedId: string, slotKey: string): Promise<void> {
    const feed = this.feeds.get(feedId);

    if (!feed) return;

    try {
      await feed.release(slotKey);
      console.log(`[AdMob] Slot released: ${feedId}/${slotKey}`);
    } catch (error) {
      console.error(
        `[AdMob] Failed to release slot: ${feedId}/${slotKey}`,
        error
      );
    }
  }

  private async registerFeedListeners(
    feedId: string,
    feed: NativeAdFeed
  ): Promise<void> {
    const loaded = await feed.addListener(
      NativeAdPluginEvents.Loaded,
      event => {
        if (this.feeds.get(feedId) !== feed) return;

        console.log(
          `[AdMob] AD LOADED: ${event.feedId}/${event.slotKey}`
        );

        this.setSlotStatus(
          event.feedId,
          event.slotKey,
          'loaded'
        );
      }
    );

    try {
      const failed = await feed.addListener(
        NativeAdPluginEvents.FailedToLoad,
        event => {
          if (this.feeds.get(feedId) !== feed) return;

          console.warn(
            `[AdMob] Slot failed: ${event.feedId}/${event.slotKey}`,
            event
          );

          this.setSlotStatus(
            event.feedId,
            event.slotKey,
            'failed'
          );
        }
      );

      this.feedListeners.set(feedId, { loaded, failed });
    } catch (error) {
      await loaded.remove();
      throw error;
    }
  }

  private async removeFeedListeners(feedId: string): Promise<void> {
    const listeners = this.feedListeners.get(feedId);

    if (!listeners) return;

    this.feedListeners.delete(feedId);

    try {
      await Promise.all([
        listeners.loaded.remove(),
        listeners.failed.remove(),
      ]);
    } catch (error) {
      console.error(
        `[AdMob] Failed to remove listeners: ${feedId}`,
        error
      );
    }
  }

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
      let feed: NativeAdFeed | undefined;

      try {
        await initializeAdMob();

        if ((this.generations.get(feedId) ?? 0) !== generation) {
          return null;
        }

        feed = await NativeAdFeed.create({
          feedId,
          template,
          isTesting,
        });
        

        if ((this.generations.get(feedId) ?? 0) !== generation) {
          await feed.destroy();
          return null;
        }

        this.feeds.set(feedId, feed);

        await this.registerFeedListeners(feedId, feed);

        // Check again in case the feed was destroyed during listener setup.
        if (
          (this.generations.get(feedId) ?? 0) !== generation ||
          this.feeds.get(feedId) !== feed
        ) {
          await this.removeFeedListeners(feedId);
          await feed.destroy();
          return null;
        }

        console.log(`[AdMob] Feed created: ${feedId}`);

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

        if (feed && this.feeds.get(feedId) === feed) {
          this.feeds.delete(feedId);
          await this.removeFeedListeners(feedId);

          try {
            await feed.destroy();
          } catch (destroyError) {
            console.error(
              `[AdMob] Failed to destroy incomplete feed: ${feedId}`,
              destroyError
            );
          }
        }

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
    const generation = this.generations.get(feedId) ?? 0;

    this.generations.set(feedId, generation + 1);
    this.pending.delete(feedId);

    const feed = this.feeds.get(feedId);
    this.feeds.delete(feedId);

    await this.removeFeedListeners(feedId);

    // Clear statuses belonging to this feed.
    const prefix = `${feedId}::`;

    for (const id of this.slotStatuses.keys()) {
      if (id.startsWith(prefix)) {
        this.slotStatuses.delete(id);
      }
    }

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

  resumeAll(): void {
    this.feeds.forEach(feed => {
      try {
        feed.resume();
      } catch (error) {
        console.error('[AdMob] Failed to resume feed:', error);
      }
    });
  }

  openOverlay(id: string): void {
    const wasEmpty = this.activeOverlays.size === 0;

    this.activeOverlays.add(id);

    if (wasEmpty && this.activeOverlays.size > 0) {
      this.overlayPaused = true;
      void this.pauseAll();
    }
  }

  closeOverlay(id: string): void {
    this.activeOverlays.delete(id);

    if (this.activeOverlays.size === 0 && this.overlayPaused) {
      this.overlayPaused = false;
      this.resumeAll();
    }
  }

  hasOpenOverlays(): boolean {
    return this.activeOverlays.size > 0;
  }
}

export default new NativeAdManager();
