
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

  async createFeed(config: FeedConfig): Promise<NativeAdFeed | null> {
    const { feedId, template, isPremium, isTesting = true } = config;

    if (isPremium || !Capacitor.isNativePlatform()) return null;

    const existing = this.feeds.get(feedId);
    if (existing) return existing;

    const pending = this.pending.get(feedId);
    if (pending) return pending;

    const task = (async () => {
      try {
        await initializeAdMob();

        // Another request may have created the feed meanwhile.
        const current = this.feeds.get(feedId);
        if (current) return current;

        const feed = await NativeAdFeed.create({
          feedId,
          template,
          isTesting,
        });

        this.feeds.set(feedId, feed);

        console.log(`[AdMob] Feed created: ${feedId}`);

        return feed;
      } catch (error) {
        console.error(`[AdMob] Feed creation failed: ${feedId}`, error);
        return null;
      } finally {
        this.pending.delete(feedId);
      }
    })();

    this.pending.set(feedId, task);

    return task;
  }

  getFeed(feedId: string): NativeAdFeed | undefined {
    return this.feeds.get(feedId);
  }

  async destroyFeed(feedId: string): Promise<void> {
    const feed = this.feeds.get(feedId);
    if (!feed) return;

    this.feeds.delete(feedId);

    try {
      await feed.destroy();
      console.log(`[AdMob] Feed destroyed: ${feedId}`);
    } catch (error) {
      console.error(`[AdMob] Feed destruction failed: ${feedId}`, error);
    }
  }

  async destroyAll(): Promise<void> {
    await Promise.all(
      Array.from(this.feeds.keys()).map(id => this.destroyFeed(id))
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
