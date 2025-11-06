"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "./page.module.css";
import type {
  CombinedInsights,
  GeneratedSeoPackage,
  VideoSeoSource,
} from "@/lib/youtube";

const DEFAULT_CHANNELS = [
  "https://www.youtube.com/@Top5News4",
  "https://www.youtube.com/@TazaHalaat",
];

interface ApiError {
  error: string;
}

export default function Home() {
  const [channelInsights, setChannelInsights] = useState<CombinedInsights | null>(
    null
  );
  const [videoUrl, setVideoUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [seoPackage, setSeoPackage] = useState<GeneratedSeoPackage | null>(null);
  const [videoSource, setVideoSource] = useState<VideoSeoSource | null>(null);

  useEffect(() => {
    let active = true;
    const fetchInsights = async () => {
      try {
        setLoading(true);
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channelUrls: DEFAULT_CHANNELS }),
        });

        if (!response.ok) {
          const payload = (await response.json()) as ApiError;
          throw new Error(payload.error ?? "Failed to analyze channels");
        }

        const payload = (await response.json()) as { insights: CombinedInsights };
        if (active) {
          setChannelInsights(payload.insights);
          setErrorMessage(null);
        }
      } catch (error) {
        console.error("Failed to load channel insights", error);
        if (active) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Unexpected error while loading channel insights"
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    fetchInsights();
    return () => {
      active = false;
    };
  }, []);

  const aggregatedKeywords = useMemo(() => {
    if (!channelInsights) return [];
    return channelInsights.aggregated.keywords.slice(0, 12);
  }, [channelInsights]);

  const aggregatedHashtags = useMemo(() => {
    if (!channelInsights) return [];
    return channelInsights.aggregated.hashtags.slice(0, 10);
  }, [channelInsights]);

  const aggregatedEmojis = useMemo(() => {
    if (!channelInsights) return [];
    return channelInsights.aggregated.emojis.slice(0, 6);
  }, [channelInsights]);

  const handleGenerate = async () => {
    if (!videoUrl.trim()) {
      setErrorMessage("Please provide a YouTube video URL.");
      return;
    }
    try {
      setGenerating(true);
      setErrorMessage(null);
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelUrls: DEFAULT_CHANNELS,
          videoUrl,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json()) as ApiError;
        throw new Error(payload.error ?? "Failed to generate SEO package");
      }
      const payload = (await response.json()) as {
        seo: GeneratedSeoPackage;
        insights: CombinedInsights;
        video: VideoSeoSource;
      };
      setChannelInsights(payload.insights);
      setSeoPackage(payload.seo);
      setVideoSource(payload.video);
    } catch (error) {
      console.error("Failed to generate SEO package", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unexpected error while generating SEO recommendations"
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setErrorMessage("Copied to clipboard!");
      setTimeout(() => setErrorMessage(null), 2500);
    } catch (error) {
      console.error("Copy failed", error);
      setErrorMessage("Unable to copy. Please copy manually.");
    }
  };

  const renderPills = (items: string[], className: string) =>
    items.map((item) => (
      <span key={item} className={className}>
        {item}
      </span>
    ));

  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <header className={styles.header}>
          <div>
            <h1>Channel-Trained YouTube SEO Builder</h1>
            <p>
              We continuously profile{" "}
              <a href={DEFAULT_CHANNELS[0]} target="_blank" rel="noreferrer">
                Top5News4
              </a>{" "}
              and{" "}
              <a href={DEFAULT_CHANNELS[1]} target="_blank" rel="noreferrer">
                TazaHalaat
              </a>{" "}
              to recreate their title, description, and hashtag strategy for any
              video you provide.
            </p>
          </div>
          <div className={styles.statusBlock}>
            <span
              className={`${styles.statusDot} ${
                loading ? styles.statusPending : styles.statusReady
              }`}
            />
            <span>
              {loading ? "Profiling channels..." : "Channel insights updated"}
            </span>
          </div>
        </header>

        {errorMessage && (
          <div className={styles.toast} role="alert">
            {errorMessage}
          </div>
        )}

        <section className={styles.section}>
          <h2>Style DNA Overview</h2>
          <div className={styles.summaryGrid}>
            <div className={styles.summaryCard}>
              <h3>Keyword Signatures</h3>
              <div className={styles.pillsRow}>
                {renderPills(aggregatedKeywords, styles.pill)}
              </div>
            </div>
            <div className={styles.summaryCard}>
              <h3>Power Emojis</h3>
              <div className={styles.pillsRow}>
                {renderPills(aggregatedEmojis, styles.emojiPill)}
              </div>
            </div>
            <div className={styles.summaryCard}>
              <h3>High-Performing Hashtags</h3>
              <div className={styles.pillsRow}>
                {renderPills(
                  aggregatedHashtags.map((tag) => `#${tag}`),
                  styles.pillAccent
                )}
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <h2>Channel Forensics</h2>
          <div className={styles.channelGrid}>
            {channelInsights?.channels.map((channel) => (
              <article key={channel.handle} className={styles.channelCard}>
                <header>
                  <h3>{channel.channelName}</h3>
                  <a
                    href={`https://www.youtube.com/@${channel.handle}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    @{channel.handle}
                  </a>
                </header>
                <dl className={styles.stats}>
                  <div>
                    <dt>Avg. Title Size</dt>
                    <dd>
                      {channel.titleLength.average} chars (
                      {channel.titleLength.min} - {channel.titleLength.max})
                    </dd>
                  </div>
                  <div>
                    <dt>Power Words</dt>
                    <dd>{channel.powerWords.slice(0, 4).join(", ")}</dd>
                  </div>
                </dl>
                <div className={styles.cardSection}>
                  <h4>Hot Keywords</h4>
                  <div className={styles.pillsRow}>
                    {renderPills(channel.topKeywords.slice(0, 8), styles.pill)}
                  </div>
                </div>
                <div className={styles.cardSection}>
                  <h4>Trending Tags</h4>
                  <div className={styles.pillsRow}>
                    {renderPills(
                      channel.topTags.slice(0, 12).map((tag) => `#${tag}`),
                      styles.pillAccent
                    )}
                  </div>
                </div>
                <div className={styles.cardSection}>
                  <h4>Emojis</h4>
                  <div className={styles.pillsRow}>
                    {renderPills(channel.topEmojis.slice(0, 6), styles.emojiPill)}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.section}>
          <h2>Generate SEO Blueprint</h2>
          <div className={styles.formRow}>
            <label htmlFor="videoUrl">YouTube video link</label>
            <input
              id="videoUrl"
              type="url"
              placeholder="https://www.youtube.com/watch?v=..."
              value={videoUrl}
              onChange={(event) => setVideoUrl(event.target.value)}
            />
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
            >
              {generating ? "Generating..." : "Generate SEO"}
            </button>
          </div>
        </section>

        {seoPackage && videoSource && (
          <section className={styles.section}>
            <h2>Ready-to-Publish Assets</h2>
            <div className={styles.outputGrid}>
              <div className={styles.outputCard}>
                <header>
                  <h3>Optimized Title</h3>
                  <button
                    type="button"
                    onClick={() => handleCopy(seoPackage.title)}
                  >
                    Copy
                  </button>
                </header>
                <p className={styles.outputText}>{seoPackage.title}</p>
              </div>

              <div className={styles.outputCardWide}>
                <header>
                  <h3>SEO Description</h3>
                  <button
                    type="button"
                    onClick={() => handleCopy(seoPackage.description)}
                  >
                    Copy
                  </button>
                </header>
                <pre className={styles.descriptionBlock}>
                  {seoPackage.description}
                </pre>
              </div>

              <div className={styles.outputCard}>
                <header>
                  <h3>Hashtags</h3>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(seoPackage.hashtags.map((tag) => `#${tag}`).join(" "))
                    }
                  >
                    Copy
                  </button>
                </header>
                <div className={styles.pillsRow}>
                  {renderPills(
                    seoPackage.hashtags.map((tag) => `#${tag}`),
                    styles.pillAccent
                  )}
                </div>
              </div>

              <div className={styles.outputCard}>
                <header>
                  <h3>Upload Tags</h3>
                  <button
                    type="button"
                    onClick={() => handleCopy(seoPackage.tags.join(", "))}
                  >
                    Copy
                  </button>
                </header>
                <div className={styles.pillsRow}>
                  {renderPills(seoPackage.tags, styles.pill)}
                </div>
              </div>

              <div className={styles.outputCard}>
                <header>
                  <h3>Keyword Focus</h3>
                </header>
                <div className={styles.pillsRow}>
                  {renderPills(seoPackage.keywordsUsed, styles.pill)}
                </div>
              </div>

              <div className={styles.outputCard}>
                <header>
                  <h3>Emoji Palette</h3>
                </header>
                <div className={styles.pillsRow}>
                  {renderPills(seoPackage.emojiPalette, styles.emojiPill)}
                </div>
              </div>
            </div>
            <footer className={styles.videoMeta}>
              <div>
                <span className={styles.metaLabel}>Source video:</span>
                <a href={videoSource.url} target="_blank" rel="noreferrer">
                  {videoSource.title}
                </a>
              </div>
              {videoSource.published && (
                <div>
                  <span className={styles.metaLabel}>Published:</span>
                  <span>{videoSource.published}</span>
                </div>
              )}
            </footer>
          </section>
        )}
      </main>
    </div>
  );
}
