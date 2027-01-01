import { Injectable, inject, signal } from '@angular/core';
import { readAll, write } from './db';
import { Store } from './store';

export interface Player {
  getPlaylist?(): string[] | null;
  loadVideoById(id: string): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  getPlayerState(): number;
  destroy(): void;
}
export interface PlayerApi {
  Player: new (element: HTMLElement, options: object) => Player;
}
declare global {
  interface Window {
    YT?: PlayerApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

type Lists = Record<string, { at: number; ids: string[] }>;

const DAY = 24 * 60 * 60 * 1000;
/** About one time in twelve the player gets ready but never hands over its list. A new one then does. */
const ATTEMPTS = 3;
const LIST_WAIT = 2500;
const VIDEO_ID = /^[\w-]{11}$/;

export type SyncState = { at: number; count: number } | { error: 'no-shorts' | 'offline' };

/**
 * Lists a channel's Shorts in the browser, without a key or a server.
 *
 * A player is created (never played) for the channel's Shorts playlist, and the official
 * IFrame API returns the ids in it, up to 200. The playlist id is the channel id with the
 * `UUSH` prefix. YouTube uses that prefix but does not document it, so a change on their
 * side would surface here as `no-shorts`; saved clips and everything else keep working.
 */
@Injectable({ providedIn: 'root' })
export class YouTube {
  private readonly store = inject(Store);
  private api?: Promise<PlayerApi>;
  private cache?: Promise<Lists>;
  /** Old lists are renewed one at a time, after the first video had time to start. */
  private refreshing: Promise<unknown> = new Promise((resolve) => setTimeout(resolve, 5000));
  /** What is known about each channel, by channel id. */
  readonly sync = signal<Record<string, SyncState>>({});

  /** Uses the stored list at once when there is one, and refreshes an old list for the next visit. */
  async shorts(channelId: string): Promise<string[]> {
    const cache = await (this.cache ??= this.readCache());
    const hit = cache[channelId];
    if (!hit) return this.refresh(channelId, cache);
    this.report(channelId, { at: hit.at, count: hit.ids.length });
    if (Date.now() - hit.at > DAY) this.refreshing = this.refreshing.then(() => this.refresh(channelId, cache));
    return hit.ids;
  }

  private async refresh(channelId: string, cache: Lists): Promise<string[]> {
    const known = cache[channelId]?.ids ?? [];
    if (!navigator.onLine) {
      if (!known.length) this.report(channelId, { error: 'offline' });
      return known;
    }
    let ids: string[] = [];
    for (let attempt = 0; attempt < ATTEMPTS && !ids.length; attempt++) {
      ids = await this.readPlaylist(`UUSH${channelId.slice(2)}`).catch(() => []);
    }
    if (!ids.length) {
      if (!known.length) this.report(channelId, { error: 'no-shorts' });
      return known;
    }
    cache[channelId] = { at: Date.now(), ids };
    write('ytLists', cache).catch(() => undefined);
    this.report(channelId, { at: Date.now(), count: ids.length });
    return ids;
  }

  /** Turns an @handle into a channel id. Needs the optional key from settings. */
  async channelId(handle: string): Promise<string | undefined> {
    const key = this.store.youtubeKey();
    if (!key) return undefined;
    const query = new URLSearchParams({ part: 'id', forHandle: handle, key });
    const response = await fetch(`https://www.googleapis.com/youtube/v3/channels?${query}`);
    if (!response.ok) throw new Error(String(response.status));
    const body = (await response.json()) as { items?: { id?: string }[] };
    return body.items?.[0]?.id;
  }

  private report(id: string, state: SyncState): void {
    this.sync.update((all) => ({ ...all, [id]: state }));
  }

  private async readCache(): Promise<Lists> {
    const stored = await readAll().catch(() => ({}) as Record<string, unknown>);
    return (stored['ytLists'] as Lists | undefined) ?? {};
  }

  loadApi(): Promise<PlayerApi> {
    return (this.api ??= new Promise((resolve, reject) => {
      const fail = () => {
        this.api = undefined;
        reject(new Error('YouTube player unavailable'));
      };
      window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.onerror = fail;
      setTimeout(fail, 15000);
      document.head.append(script);
    }));
  }

  private async readPlaylist(list: string): Promise<string[]> {
    const api = await this.loadApi();
    return new Promise((resolve) => {
      const host = document.createElement('div');
      host.className = 'yt-lister';
      host.inert = true;
      host.append(document.createElement('div'));
      document.body.append(host);
      const finish = (ids: string[]) => {
        clearInterval(poll);
        clearTimeout(timeout);
        try {
          player.destroy();
        } catch {
          // The player may already be gone.
        }
        host.remove();
        resolve(ids.filter((id) => VIDEO_ID.test(id)));
      };
      const poll = setInterval(() => {
        const ids = player.getPlaylist?.();
        if (ids?.length) finish(ids);
      }, 250);
      const timeout = setTimeout(() => finish([]), 12000);
      const player = new api.Player(host.firstElementChild as HTMLElement, {
        width: 200,
        height: 200,
        host: 'https://www.youtube-nocookie.com',
        playerVars: { listType: 'playlist', list },
        // Errors are about the first video, which may forbid embedding while the list itself is fine.
        events: { onReady: () => setTimeout(() => finish([]), LIST_WAIT) },
      });
    });
  }
}
