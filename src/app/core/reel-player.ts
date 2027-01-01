import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Store } from './store';
import { Player, YouTube } from './youtube';

const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;
const BUFFERING = 3;
/** Wrong id, broken video, removed or private, and two codes for "may not be embedded". */
const UNPLAYABLE = [2, 5, 100, 101, 150];
/** How long a video may take to start before it is tried again without sound. */
const PATIENCE = 2500;

const touched = () => navigator.userActivation?.hasBeenActive ?? true;

/**
 * The single YouTube player behind the feed. It stays alive and only changes video, so the
 * next one starts quickly and the sound, once allowed by the browser, stays on.
 */
@Injectable()
export class ReelPlayer implements OnDestroy {
  private readonly youtube = inject(YouTube);
  private readonly store = inject(Store);
  private player?: Player;
  private ready = false;
  private created = false;
  private destroyed = false;
  private wanted?: string;
  private held = false;
  /** The browser blocked sound even after a tap, so wait for the reader to ask for it. */
  private soundRefused = false;
  private watchdog?: ReturnType<typeof setTimeout>;

  private readonly phase = signal<'loading' | 'playing' | 'paused'>('loading');
  /** False until the current video really plays, so its still picture shows in the meantime. */
  readonly visible = computed(() => this.phase() !== 'loading');
  readonly muted = signal(!this.store.prefs().sound);
  /** Called when the current video was removed or may not be embedded. */
  onUnplayable: () => void = () => undefined;

  /** Plays a video. The element is replaced by the player the first time. */
  show(element: HTMLElement, videoId: string): void {
    this.wanted = videoId;
    this.phase.set('loading');
    if (!this.created) void this.create(element);
    else if (this.ready) this.load();
  }

  stop(): void {
    this.wanted = undefined;
    this.phase.set('loading');
    clearTimeout(this.watchdog);
    if (this.ready) this.player?.pauseVideo();
  }

  setSound(on: boolean): void {
    this.store.setPrefs({ sound: on });
    this.muted.set(!on);
    this.soundRefused = false;
    if (!this.ready) return;
    if (on) this.player?.unMute();
    else this.player?.mute();
  }

  /** Pauses while something covers the video or the app is in the background, then carries on. */
  hold(held: boolean): void {
    if (held === this.held) return;
    this.held = held;
    if (!this.ready || !this.wanted || this.phase() === 'paused') return;
    if (held) this.player?.pauseVideo();
    else this.player?.playVideo();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    clearTimeout(this.watchdog);
    try {
      this.player?.destroy();
    } catch {
      // The page may already have removed it.
    }
  }

  private async create(element: HTMLElement): Promise<void> {
    this.created = true;
    const api = await this.youtube.loadApi().catch(() => undefined);
    if (this.destroyed) return;
    if (!api) {
      this.created = false;
      return;
    }
    const first = this.wanted;
    this.player = new api.Player(element, {
      width: '100%',
      height: '100%',
      host: 'https://www.youtube-nocookie.com',
      videoId: first,
      playerVars: {
        autoplay: 1,
        mute: this.muted() ? 1 : 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        playsinline: 1,
        rel: 0,
      },
      events: {
        onReady: () => {
          this.ready = true;
          if (this.wanted === first) this.watch();
          else this.load();
        },
        onStateChange: ({ data }: { data: number }) => this.changed(data),
        onAutoplayBlocked: () => this.playMuted(),
        onError: ({ data }: { data: number }) => this.failed(data),
      },
    });
  }

  private load(): void {
    if (!this.wanted) return;
    // The first tap anywhere in the app lets the sound the reader wants come back on.
    if (this.muted() && this.store.prefs().sound && !this.soundRefused && touched()) {
      this.player?.unMute();
      this.muted.set(false);
    }
    this.player?.loadVideoById(this.wanted);
    this.watch();
  }

  private watch(): void {
    clearTimeout(this.watchdog);
    this.watchdog = setTimeout(() => {
      const state = this.player?.getPlayerState();
      if (!this.visible() && !this.held && this.wanted && state !== PLAYING && state !== BUFFERING) this.playMuted();
    }, PATIENCE);
  }

  /** Browsers may refuse sound before the first tap. Playing silently is better than not playing. */
  private playMuted(): void {
    if (touched()) this.soundRefused = true;
    this.player?.mute();
    this.muted.set(true);
    if (!this.held) this.player?.playVideo();
  }

  private failed(code: number): void {
    if (!this.wanted) return;
    if (UNPLAYABLE.includes(code) && navigator.onLine) this.onUnplayable();
    else this.phase.set('paused'); // Lets the player show its own message.
  }

  private changed(state: number): void {
    if (!this.wanted) return;
    if (state === PLAYING) {
      if (this.held) this.player?.pauseVideo();
      this.phase.set('playing');
    } else if (state === PAUSED && !this.held && this.visible()) {
      this.phase.set('paused');
    } else if (state === ENDED) {
      this.player?.seekTo(0, true);
      this.player?.playVideo();
    }
  }
}
