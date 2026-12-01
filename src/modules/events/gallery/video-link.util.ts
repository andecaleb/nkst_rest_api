import { BadRequestException } from '@nestjs/common';

export type SupportedVideoProvider = 'youtube' | 'dailymotion';

export interface ParsedVideoLink {
  provider: SupportedVideoProvider;
  providerMediaId: string;
  canonicalUrl: string;
  embedUrl: string;
  thumbnailUrl: string;
}

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const DAILYMOTION_ID_REGEX = /^[a-zA-Z0-9]{5,12}$/;

/**
 * Validates and normalizes external video URLs against an explicit allowlist
 * (YouTube and Dailymotion). Rejects raw HTML, scripts, and unsupported hosts.
 */
export function parseAndValidateVideoUrl(rawUrl: string): ParsedVideoLink {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || /[<>"'\s]/.test(trimmed)) {
    throw new BadRequestException('Invalid video URL format.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestException('Video URL must be a valid http(s) URL.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new BadRequestException('Only http(s) video URLs are supported.');
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

  // YouTube
  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtu.be' ||
    host === 'youtube-nocookie.com'
  ) {
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (parsed.pathname === '/watch') {
      videoId = parsed.searchParams.get('v') || '';
    } else if (
      parsed.pathname.startsWith('/shorts/') ||
      parsed.pathname.startsWith('/embed/') ||
      parsed.pathname.startsWith('/live/')
    ) {
      videoId = parsed.pathname.split('/').filter(Boolean)[1] || '';
    }

    if (!YOUTUBE_ID_REGEX.test(videoId)) {
      throw new BadRequestException('Invalid YouTube video URL or video ID.');
    }

    return {
      provider: 'youtube',
      providerMediaId: videoId,
      canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
      thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
    };
  }

  // Dailymotion
  if (host === 'dailymotion.com' || host === 'dai.ly') {
    let videoId = '';
    if (host === 'dai.ly') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (parsed.pathname.startsWith('/video/')) {
      videoId = (parsed.pathname.split('/').filter(Boolean)[1] || '').split('_')[0];
    } else if (parsed.pathname.startsWith('/embed/video/')) {
      videoId = parsed.pathname.split('/').filter(Boolean)[2] || '';
    }

    if (!DAILYMOTION_ID_REGEX.test(videoId)) {
      throw new BadRequestException('Invalid Dailymotion video URL or video ID.');
    }

    return {
      provider: 'dailymotion',
      providerMediaId: videoId,
      canonicalUrl: `https://www.dailymotion.com/video/${videoId}`,
      embedUrl: `https://www.dailymotion.com/embed/video/${videoId}`,
      thumbnailUrl: `https://www.dailymotion.com/thumbnail/video/${videoId}`,
    };
  }

  throw new BadRequestException(
    'Unsupported video provider. Only YouTube and Dailymotion URLs are currently supported.',
  );
}
