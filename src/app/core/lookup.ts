import { Injectable, Signal, computed, inject, resource } from '@angular/core';
import { parseLink, ParsedLink } from '../domain/links';
import { Clip } from '../domain/types';

export interface LinkDetails {
  title?: string;
  creatorName?: string;
  creatorUrl?: string;
}

/** Asks YouTube or Facebook what a link is, through their official oEmbed endpoints. */
@Injectable({ providedIn: 'root' })
export class Lookup {
  private readonly cache = new Map<string, Promise<LinkDetails>>();

  details(link: Extract<ParsedLink, { kind: 'clip' }>): Promise<LinkDetails> {
    let found = this.cache.get(link.url);
    if (!found) {
      found = this.fetch(link).catch(() => {
        this.cache.delete(link.url);
        return {};
      });
      this.cache.set(link.url, found);
    }
    return found;
  }

  youtubeTitle(id: string): Promise<LinkDetails> {
    return this.details({ kind: 'clip', platform: 'youtube', mediaId: id, url: `https://www.youtube.com/shorts/${id}`, knownShort: true });
  }

  private async fetch(link: Extract<ParsedLink, { kind: 'clip' }>): Promise<LinkDetails> {
    if (link.platform === 'youtube') {
      const body = await this.json(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(link.url)}`);
      return { title: text(body['title']), creatorName: text(body['author_name']), creatorUrl: text(body['author_url']) };
    }
    if (link.platform === 'facebook') {
      const body = await this.json(`https://graph.facebook.com/oembed_video?url=${encodeURIComponent(link.url)}`);
      // Parsed in an inert document: nothing in it runs or loads, and only text and the page link are read.
      const quote = new DOMParser().parseFromString(text(body['html']) ?? '', 'text/html').querySelector('blockquote');
      const page = [...(quote?.querySelectorAll('a') ?? [])].find((a) => parseLink(a.href).kind === 'creator');
      return {
        title: quote?.querySelector('a')?.textContent?.trim() || undefined,
        creatorName: page?.textContent?.trim() || undefined,
        creatorUrl: page?.href,
      };
    }
    return {}; // Instagram's endpoint does not name the creator.
  }

  private async json(url: string): Promise<Record<string, unknown>> {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000), credentials: 'omit' });
    if (!response.ok) throw new Error(String(response.status));
    return (await response.json()) as Record<string, unknown>;
  }
}

/** Title of a video, looked up when it is not stored. Empty until it is known. */
export function injectTitle(clip: Signal<Clip | undefined>): Signal<string> {
  const lookup = inject(Lookup);
  const found = resource({
    params: () => (clip()?.platform === 'youtube' && !clip()?.title ? clip()?.mediaId : undefined),
    loader: ({ params }) => lookup.youtubeTitle(params),
  });
  return computed(() => clip()?.title ?? (found.hasValue() ? found.value().title : undefined) ?? '');
}

const text = (value: unknown): string | undefined => (typeof value === 'string' && value ? value.slice(0, 2000) : undefined);
