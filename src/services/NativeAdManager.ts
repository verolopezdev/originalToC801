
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

  async pauseAll(): Promise<void> {
    await Promise.all(
      Array.from(this.feeds.values()).map(feed => feed.pause())
    );
  }

  resumeAll(): void {
    this.feeds.forEach(feed => feed.resume());
  }
}

export default new NativeAdManager();
