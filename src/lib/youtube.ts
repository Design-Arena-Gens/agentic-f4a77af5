import { cache } from "react";

const YOUTUBE_HOST = "https://www.youtube.com";

const DEFAULT_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

const STOP_WORDS = new Set(
  [
    "a",
    "an",
    "and",
    "are",
    "as",
    "at",
    "be",
    "by",
    "for",
    "from",
    "how",
    "in",
    "is",
    "it",
    "its",
    "new",
    "of",
    "on",
    "or",
    "over",
    "so",
    "that",
    "the",
    "this",
    "to",
    "with",
    "will",
    "what",
    "why",
    "vs",
    "vs.",
    "you",
    "your",
    "their",
    "our",
    "about",
    "into",
    "latest",
    "full",
    "update",
  ].map((word) => word.toLowerCase())
);

type YtRun = {
  text?: string;
};

type YtTitle = {
  runs?: YtRun[];
  simpleText?: string;
};

type YtVideoRenderer = {
  videoId?: string;
  title?: YtTitle;
  detailedMetadataSnippets?: unknown[];
};

type YtRichItem = {
  richItemRenderer?: {
    content?: {
      videoRenderer?: YtVideoRenderer;
      reelItemRenderer?: YtVideoRenderer;
    };
  };
};

type YtTabRenderer = {
  tabRenderer?: {
    title?: {
      runs?: YtRun[];
    };
    content?: {
      richGridRenderer?: {
        contents?: YtRichItem[];
      };
    };
  };
};

type YtInitialData = {
  contents?: {
    twoColumnBrowseResultsRenderer?: {
      tabs?: YtTabRenderer[];
    };
  };
  metadata?: {
    channelMetadataRenderer?: {
      title?: string;
    };
  };
};

type WatchContent = {
  videoSecondaryInfoRenderer?: {
    description?: {
      runs?: YtRun[];
    };
  };
  videoPrimaryInfoRenderer?: {
    dateText?: {
      simpleText?: string;
      runs?: YtRun[];
    };
    viewCount?: {
      videoViewCountRenderer?: {
        viewCount?: {
          simpleText?: string;
        };
      };
    };
  };
};

type WatchInitialData = {
  contents?: {
    twoColumnWatchNextResults?: {
      results?: {
        results?: {
          contents?: WatchContent[];
        };
      };
    };
  };
};

type PlayerResponse = {
  videoDetails?: {
    title?: string;
    shortDescription?: string;
    keywords?: string[] | string;
    author?: string;
  };
};

type Maybe<T> = T | null | undefined;

export interface ChannelVideoDetails {
  id: string;
  title: string;
  description: string;
  keywords: string[];
  hashtags: string[];
  emojis: string[];
  channelName: Maybe<string>;
  published: Maybe<string>;
  views: Maybe<string>;
}

export interface ChannelInsights {
  channelName: string;
  channelUrl: string;
  handle: string;
  videos: ChannelVideoDetails[];
  topKeywords: string[];
  topHashtags: string[];
  topTags: string[];
  topEmojis: string[];
  powerWords: string[];
  titleLength: {
    average: number;
    min: number;
    max: number;
  };
}

export interface CombinedInsights {
  channels: ChannelInsights[];
  aggregated: {
    keywords: string[];
    hashtags: string[];
    tags: string[];
    emojis: string[];
    powerWords: string[];
  };
}

export interface VideoSeoSource {
  id: string;
  url: string;
  title: string;
  description: string;
  keywords: string[];
  channelName: string;
  published: Maybe<string>;
}

interface CachedChannel {
  timestamp: number;
  data: ChannelInsights;
}

const CHANNEL_CACHE = new Map<string, CachedChannel>();
const CACHE_TTL_MS = 1000 * 60 * 15; // 15 minutes

function now(): number {
  return Date.now();
}

function cleanupCache() {
  const current = now();
  for (const [key, value] of CHANNEL_CACHE.entries()) {
    if (current - value.timestamp > CACHE_TTL_MS) {
      CHANNEL_CACHE.delete(key);
    }
  }
}

function normalizeWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, "")
    .trim();
}

function extractEmojis(text: string): string[] {
  return (
    text.match(
      /[\u{1F300}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu
    ) ?? []
  );
}

function extractHashtags(text: string): string[] {
  return (
    text
      .match(/#([0-9A-Za-z\p{L}_]+)/gu)
      ?.map((tag) => tag.replace("#", "").toLowerCase()) ?? []
  );
}

function toTitleCase(input: string): string {
  return input
    .split(" ")
    .map((part) =>
      part.length > 2
        ? part[0].toUpperCase() + part.slice(1).toLowerCase()
        : part.toUpperCase()
    )
    .join(" ");
}

function countWords(values: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const value of values) {
    const words = value
      .split(/[\s|:;,.!?()\[\]+-]+/)
      .map((word) => normalizeWord(word))
      .filter((word) => word.length >= 3 && !STOP_WORDS.has(word));
    for (const word of words) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  return counts;
}

function mapToSortedArray(
  counts: Map<string, number>,
  limit = 10
): string[] {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

function parseJsonVariable(html: string, marker: string): unknown {
  const index = html.indexOf(marker);
  if (index === -1) {
    throw new Error(`Could not locate ${marker} in response`);
  }
  const start = html.indexOf("{", index);
  if (start === -1) {
    throw new Error(`Could not find JSON start for ${marker}`);
  }

  let depth = 0;
  let inString = false;
  let escape = false;
  let end = start;
  for (; end < html.length; end++) {
    const char = html[end];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (char === "\\") {
        escape = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === "{") {
      depth++;
    } else if (char === "}") {
      depth--;
      if (depth === 0) {
        end++;
        break;
      }
    }
  }

  const json = html.slice(start, end);
  return JSON.parse(json) as unknown;
}

async function fetchHtml(url: string): Promise<string> {
  const response = await fetch(url, { headers: DEFAULT_HEADERS, cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`);
  }
  return response.text();
}

function ensureArray<T>(value: Maybe<T | T[]>): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function flattenRuns(runs?: YtRun[]): string {
  if (!runs) return "";
  return runs.map((run) => run.text ?? "").join("");
}

function extractVideoRendererData(ytInitialData: YtInitialData): {
  channelName: string;
  videos: { id: string; title: string }[];
} {
  const tabs =
    ytInitialData?.contents?.twoColumnBrowseResultsRenderer?.tabs ?? [];
  for (const tab of tabs) {
    const renderer = tab?.tabRenderer;
    const grid = renderer?.content?.richGridRenderer;
    if (!grid) continue;
    const videos: { id: string; title: string }[] = [];
    for (const item of grid.contents ?? []) {
      const videoRenderer =
        item?.richItemRenderer?.content?.videoRenderer ??
        item?.richItemRenderer?.content?.reelItemRenderer;
      if (!videoRenderer || !videoRenderer.videoId) continue;
      const title =
        flattenRuns(videoRenderer.title?.runs) ?? videoRenderer.title?.simpleText;
      if (!title) continue;
      videos.push({
        id: videoRenderer.videoId,
        title,
      });
    }
    const channelName =
      renderer?.title?.runs?.[0]?.text ??
      ytInitialData?.metadata?.channelMetadataRenderer?.title ??
      "Channel";
    return { channelName, videos };
  }
  throw new Error("Unable to locate video list for channel");
}

async function fetchVideoDetails(videoId: string): Promise<ChannelVideoDetails> {
  const url = `${YOUTUBE_HOST}/watch?v=${videoId}`;
  const html = await fetchHtml(url);
  const playerResponse = parseJsonVariable(html, "ytInitialPlayerResponse") as PlayerResponse;
  const initialData = parseJsonVariable(html, "ytInitialData") as WatchInitialData;
  const videoDetails = playerResponse?.videoDetails ?? {};

  const title: string = videoDetails.title ?? "Untitled";
  const description: string =
    videoDetails.shortDescription ??
    (() => {
      const watchContents =
        initialData?.contents?.twoColumnWatchNextResults?.results?.results?.contents ?? [];
      const secondary = watchContents.find(
        (content) =>
          content.videoSecondaryInfoRenderer?.description?.runs?.length
      );
      const runs = secondary?.videoSecondaryInfoRenderer?.description?.runs ?? [];
      return runs.map((run) => run.text ?? "").join("");
    })() ??
    "";

  const keywords: string[] = ensureArray<string>(videoDetails.keywords).map(
    (word) => word.trim()
  );

  const hashtags = [
    ...extractHashtags(description),
    ...extractHashtags(title),
  ];

  const emojis = extractEmojis(title);

  const overlay =
    initialData?.contents?.twoColumnWatchNextResults?.results?.results?.contents?.find(
      (entry) => entry.videoPrimaryInfoRenderer
    )?.videoPrimaryInfoRenderer;

  const published =
    overlay?.dateText?.simpleText ??
    overlay?.dateText?.runs?.map((run) => run.text ?? "").join("") ??
    null;

  const views =
    overlay?.viewCount?.videoViewCountRenderer?.viewCount?.simpleText ?? null;

  return {
    id: videoId,
    title,
    description,
    keywords,
    hashtags: Array.from(new Set(hashtags)),
    emojis,
    channelName: videoDetails.author ?? null,
    published,
    views,
  };
}

function computeTitleStats(videos: ChannelVideoDetails[]) {
  if (!videos.length) {
    return { average: 0, min: 0, max: 0 };
  }
  const lengths = videos.map((video) => video.title.length);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  return {
    average: Math.round(total / lengths.length),
    min: Math.min(...lengths),
    max: Math.max(...lengths),
  };
}

function extractPowerWords(keywords: string[]): string[] {
  const priority = [
    "breaking",
    "alert",
    "shocking",
    "massive",
    "exclusive",
    "urgent",
    "new",
    "update",
    "latest",
    "war",
    "crisis",
    "boom",
    "attack",
    "battle",
    "victory",
    "deal",
  ];

  const found = priority.filter((word) => keywords.includes(word));
  return found.length ? found : keywords.slice(0, 5);
}

function aggregateInsights(channels: ChannelInsights[]): CombinedInsights {
  const allKeywords = new Map<string, number>();
  const allHashtags = new Map<string, number>();
  const allTags = new Map<string, number>();
  const allEmojis = new Map<string, number>();
  const allPowerWords = new Map<string, number>();

  for (const channel of channels) {
    for (const word of channel.topKeywords) {
      allKeywords.set(word, (allKeywords.get(word) ?? 0) + 1);
    }
    for (const word of channel.topHashtags) {
      allHashtags.set(word, (allHashtags.get(word) ?? 0) + 1);
    }
    for (const word of channel.topTags) {
      allTags.set(word, (allTags.get(word) ?? 0) + 1);
    }
    for (const emoji of channel.topEmojis) {
      allEmojis.set(emoji, (allEmojis.get(emoji) ?? 0) + 1);
    }
    for (const word of channel.powerWords) {
      allPowerWords.set(word, (allPowerWords.get(word) ?? 0) + 1);
    }
  }

  const toSorted = (map: Map<string, number>, limit = 10) =>
    [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([value]) => value);

  return {
    channels,
    aggregated: {
      keywords: toSorted(allKeywords, 20),
      hashtags: toSorted(allHashtags, 20),
      tags: toSorted(allTags, 30),
      emojis: toSorted(allEmojis, 10),
      powerWords: toSorted(allPowerWords, 10),
    },
  };
}

function extractHandle(channelUrl: string): string {
  const trimmed = channelUrl.trim();
  const match = trimmed.match(/@([A-Za-z0-9_-]+)/);
  if (match) {
    return match[1];
  }
  const segments = trimmed.split("/").filter(Boolean);
  return segments[segments.length - 1] ?? trimmed;
}

const getChannelInsightsCached = cache(async (channelUrl: string) => {
  cleanupCache();
  const handle = extractHandle(channelUrl);
  const cached = CHANNEL_CACHE.get(handle);
  if (cached && now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const canonicalUrl = `${YOUTUBE_HOST}/@${handle}/videos`;
  const html = await fetchHtml(canonicalUrl);
  const initialData = parseJsonVariable(html, "ytInitialData") as YtInitialData;
  const { videos, channelName } = extractVideoRendererData(initialData);
  const limitedVideos = videos.slice(0, 12);

  const detailedVideos: ChannelVideoDetails[] = [];
  for (const video of limitedVideos) {
    try {
      const details = await fetchVideoDetails(video.id);
      detailedVideos.push(details);
    } catch (error) {
      console.error(`Failed to fetch video details for ${video.id}`, error);
    }
  }

  const titles = detailedVideos.map((video) => video.title);
  const wordCounts = countWords(titles);
  const topKeywords = mapToSortedArray(wordCounts, 20);

  const allHashtags = new Map<string, number>();
  const allTags = new Map<string, number>();
  const emojiCounts = new Map<string, number>();

  for (const video of detailedVideos) {
    for (const hashtag of video.hashtags) {
      allHashtags.set(hashtag, (allHashtags.get(hashtag) ?? 0) + 1);
    }
    for (const tag of video.keywords) {
      const normalized = normalizeWord(tag);
      if (normalized.length) {
        allTags.set(normalized, (allTags.get(normalized) ?? 0) + 1);
      }
    }
    for (const emoji of video.emojis) {
      emojiCounts.set(emoji, (emojiCounts.get(emoji) ?? 0) + 1);
    }
  }

  const topHashtags = mapToSortedArray(allHashtags, 15);
  const topTags = mapToSortedArray(allTags, 25);
  const topEmojis = mapToSortedArray(emojiCounts, 10);
  const powerWords = extractPowerWords(topKeywords);
  const titleLength = computeTitleStats(detailedVideos);

  const insights: ChannelInsights = {
    channelName,
    channelUrl: canonicalUrl,
    handle,
    videos: detailedVideos,
    topKeywords,
    topHashtags,
    topTags,
    topEmojis,
    powerWords,
    titleLength,
  };

  CHANNEL_CACHE.set(handle, { data: insights, timestamp: now() });
  return insights;
});

export async function getChannelInsights(channelUrl: string) {
  return getChannelInsightsCached(channelUrl);
}

export async function getCombinedInsights(
  channelUrls: string[]
): Promise<CombinedInsights> {
  const unique = Array.from(new Set(channelUrls.filter(Boolean)));
  if (!unique.length) {
    throw new Error("At least one channel URL is required");
  }
  const results = await Promise.all(unique.map((url) => getChannelInsights(url)));
  return aggregateInsights(results);
}

export async function getVideoSeoSource(videoUrl: string): Promise<VideoSeoSource> {
  const videoId = extractVideoId(videoUrl);
  const videoDetails = await fetchVideoDetails(videoId);
  return {
    id: videoId,
    url: `${YOUTUBE_HOST}/watch?v=${videoId}`,
    title: videoDetails.title,
    description: videoDetails.description,
    keywords: videoDetails.keywords,
    channelName: videoDetails.channelName ?? "",
    published: videoDetails.published,
  };
}

function extractVideoId(videoUrl: string): string {
  const trimmed = videoUrl.trim();
  const directMatch = trimmed.match(
    /(?:v=|\/v\/|youtu\.be\/|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{6,})/
  );
  if (directMatch) {
    return directMatch[1];
  }
  if (/^[A-Za-z0-9_-]{6,}$/.test(trimmed)) {
    return trimmed;
  }
  throw new Error("Unable to extract a YouTube video ID from the provided URL");
}

export interface GeneratedSeoPackage {
  title: string;
  description: string;
  hashtags: string[];
  tags: string[];
  keywordsUsed: string[];
  emojiPalette: string[];
}

export function generateSeoPackage(
  video: VideoSeoSource,
  insights: CombinedInsights
): GeneratedSeoPackage {
  const baseKeywords = extractTopVideoKeywords(video);
  const combinedKeywords = mergeUnique(
    baseKeywords,
    insights.aggregated.keywords
  );
  const powerWords = insights.aggregated.powerWords.length
    ? insights.aggregated.powerWords
    : combinedKeywords;
  const emojis = insights.aggregated.emojis.length
    ? insights.aggregated.emojis
    : ["🔥", "🚨"];

  const title = buildSeoTitle(video, combinedKeywords, powerWords, emojis);
  const description = buildSeoDescription(
    video,
    combinedKeywords,
    insights.aggregated.hashtags
  );
  const hashtags = buildHashtags(video, insights);
  const tags = mergeUnique(baseKeywords, insights.aggregated.tags).slice(0, 20);
  const keywordsUsed = combinedKeywords.slice(0, 12);
  const emojiPalette = emojis.slice(0, 5);

  return {
    title,
    description,
    hashtags,
    tags,
    keywordsUsed,
    emojiPalette,
  };
}

function mergeUnique(base: string[], extra: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const list of [base, extra]) {
    for (const item of list) {
      const normalized = item.toLowerCase();
      if (normalized && !seen.has(normalized)) {
        seen.add(normalized);
        result.push(item);
      }
    }
  }
  return result;
}

function extractTopVideoKeywords(video: VideoSeoSource): string[] {
  const text = `${video.title} ${video.description}`.toLowerCase();
  const words = text.split(/[\s|:;,.!?()\[\]+-]+/);
  const counts = new Map<string, number>();
  for (const word of words) {
    const normalized = normalizeWord(word);
    if (normalized.length < 3 || STOP_WORDS.has(normalized)) continue;
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  }
  return mapToSortedArray(counts, 20);
}

function buildSeoTitle(
  video: VideoSeoSource,
  keywords: string[],
  powerWords: string[],
  emojis: string[]
): string {
  const leadEmoji = emojis[0] ?? "🔥";
  const tailEmoji = emojis[1] ?? emojis[0] ?? "🚨";
  const videoKeywords = keywords.slice(0, 4).map(toTitleCase);
  const hook = (powerWords[0] ?? "Latest").toUpperCase();
  const supporting =
    powerWords.length > 1 ? toTitleCase(powerWords[1]) : "Full Update";

  const topic =
    videoKeywords.length > 1
      ? `${videoKeywords[0]} ${videoKeywords[1]}`
      : videoKeywords[0] ?? toTitleCase(video.title);

  return `${leadEmoji} ${hook} ${topic} ${tailEmoji} | ${supporting} Explained`;
}

function buildSeoDescription(
  video: VideoSeoSource,
  keywords: string[],
  channelHashtags: string[]
): string {
  const keyLines = keywords.slice(0, 6).map(toTitleCase);
  const bulletLines = keyLines
    .map((line) => `• ${line}`)
    .join("\n");

  const baseDescription = video.description
    ? sanitizeDescription(video.description)
    : "";

  const seoSummary = [
    `${toTitleCase(video.title)} — complete breakdown with verified facts and context inspired by top-performing news channels.`,
    "",
    "Key angles we cover:",
    bulletLines,
  ]
    .filter(Boolean)
    .join("\n");

  const callToAction =
    "\nSubscribe for rapid-fire geopolitical alerts and economic trend breakdowns.\nTurn on notifications so you never miss a critical update.";

  const hashtagLine = channelHashtags.length
    ? `\n\n#${channelHashtags.slice(0, 5).join(" #")}`
    : "";

  return [seoSummary, baseDescription, callToAction]
    .filter((segment) => segment && segment.trim().length)
    .join("\n\n")
    .concat(hashtagLine);
}

function sanitizeDescription(description: string): string {
  return description
    .split("\n")
    .slice(0, 6)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

function buildHashtags(
  video: VideoSeoSource,
  insights: CombinedInsights
): string[] {
  const videoTags = extractHashtags(video.description ?? "");
  const base = mergeUnique(videoTags, insights.aggregated.hashtags);
  const keywordBased = insights.aggregated.keywords
    .slice(0, 6)
    .map((word) => word.replace(/\s+/g, ""));
  return mergeUnique(base, keywordBased)
    .map((tag) => tag.replace(/^#/, ""))
    .slice(0, 12);
}
