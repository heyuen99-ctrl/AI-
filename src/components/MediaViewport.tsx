import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Film,
  Pause,
  Play,
  RotateCcw,
  UploadCloud,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { MediaProjectState, ProcessedSegment } from "../types/subtitle";
import { DEMO_FRAME_IMAGE } from "../data/defaults";
import { formatCompactTime } from "../utils/subtitleEngine";

interface MediaViewportProps {
  media: MediaProjectState;
  segments: ProcessedSegment[];
  currentTime: number;
  isPlaying: boolean;
  onTimeUpdate: (time: number) => void;
  onDurationChange: (duration: number) => void;
  onPlayToggle: () => void;
  onSeek: (time: number) => void;
  onFileSelected: (file: File) => void;
  onLoadDemo: () => void;
  isProcessing: boolean;
  processingStage: string;
  processingPercent: number;
  errorMessage: string | null;
  onDismissError: () => void;
}

type OverlayStyle = "shadow" | "box" | "yellow";

export const MediaViewport: React.FC<MediaViewportProps> = ({
  media,
  segments,
  currentTime,
  isPlaying,
  onTimeUpdate,
  onDurationChange,
  onPlayToggle,
  onSeek,
  onFileSelected,
  onLoadDemo,
  isProcessing,
  processingStage,
  processingPercent,
  errorMessage,
  onDismissError,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [previewSize, setPreviewSize] = useState<"sm" | "md" | "lg">("md");
  const [overlayStyle, setOverlayStyle] = useState<OverlayStyle>("shadow");
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [demoImgFailed, setDemoImgFailed] = useState<boolean>(false);

  const activeSegment = segments.find(
    (s) => currentTime >= s.start && currentTime <= s.end
  );

  useEffect(() => {
    const el = media.mediaType === "video" ? videoRef.current : audioRef.current;
    if (!el || media.mediaType === "demo") return;

    el.playbackRate = playbackRate;
    el.muted = isMuted;

    if (isPlaying) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [isPlaying, playbackRate, isMuted, media.mediaType, media.mediaUrl]);

  useEffect(() => {
    if (media.mediaType !== "demo" || !isPlaying) return;
    let last = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const delta = ((now - last) / 1000) * playbackRate;
      last = now;
      onTimeUpdate(
        currentTime + delta >= media.duration ? 0 : currentTime + delta
      );
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [media.mediaType, media.duration, isPlaying, playbackRate, currentTime, onTimeUpdate]);

  const handleScrub = (targetTime: number) => {
    const clamped = Math.max(0, Math.min(media.duration || 1, targetTime));
    const el = media.mediaType === "video" ? videoRef.current : audioRef.current;
    if (el && media.mediaType !== "demo") {
      el.currentTime = clamped;
    }
    onSeek(clamped);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;
    ctx.clearRect(0, 0, width, height);

    const peaks = media.waveformPeaks;
    const duration = Math.max(0.1, media.duration);
    const progressRatio = Math.min(1, Math.max(0, currentTime / duration));

    for (const seg of segments) {
      const x1 = (seg.start / duration) * width;
      const x2 = (seg.end / duration) * width;
      const isCurrent = currentTime >= seg.start && currentTime <= seg.end;
      ctx.fillStyle = isCurrent
        ? "rgba(250, 204, 21, 0.42)"
        : seg.isOverLimit
        ? "rgba(245, 158, 11, 0.28)"
        : "rgba(148, 163, 184, 0.2)";
      ctx.fillRect(x1, height - 9, Math.max(2, x2 - x1 - 1), 7);
    }

    const barCount = peaks.length;
    const step = width / Math.max(1, barCount);
    const barWidth = Math.max(1.5, step - 1.5);
    const waveHeight = height - 14;

    for (let i = 0; i < barCount; i++) {
      const x = i * step;
      const barRatio = i / barCount;
      const barH = Math.max(4, peaks[i] * waveHeight * 0.85);
      const y = (waveHeight - barH) / 2 + 2;
      ctx.fillStyle =
        barRatio <= progressRatio
          ? "#FACC15"
          : "rgba(148, 163, 184, 0.35)";
      ctx.fillRect(x, y, barWidth, barH);
    }

    const playheadX = progressRatio * width;
    ctx.fillStyle = "#FACC15";
    ctx.fillRect(playheadX - 1, 0, 2, height);
  }, [media.waveformPeaks, media.duration, currentTime, segments]);

  const handleCanvasPointer = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    handleScrub(ratio * (media.duration || 1));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  const sizeClass =
    previewSize === "sm"
      ? "text-sm sm:text-base"
      : previewSize === "lg"
      ? "text-lg sm:text-2xl"
      : "text-base sm:text-xl";

  const overlayClass =
    overlayStyle === "box"
      ? "text-white bg-black/80 backdrop-blur-xs px-3.5 py-1.5 rounded-lg"
      : overlayStyle === "yellow"
      ? "text-yellow-400 subtitle-stroke"
      : "text-white subtitle-stroke";

  return (
    <section
      aria-label="影片與波形預覽區"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className="border border-slate-200 dark:border-[#2E3440] rounded-xl bg-white dark:bg-[#181B21] overflow-hidden"
    >
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-2.5 bg-red-50 dark:bg-red-950/60 border-b border-red-200 dark:border-red-900 text-red-700 dark:text-red-200 text-xs sm:text-sm"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="text-xs font-medium underline shrink-0 cursor-pointer"
          >
            關閉
          </button>
        </div>
      )}

      {/* 16:9 Stage */}
      <div className="relative aspect-video bg-black flex items-center justify-center overflow-hidden">
        {media.mediaType === "video" && media.mediaUrl ? (
          <video
            ref={videoRef}
            src={media.mediaUrl}
            className="w-full h-full object-contain"
            onTimeUpdate={(e) => onTimeUpdate(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => onDurationChange(e.currentTarget.duration)}
            onClick={onPlayToggle}
            playsInline
          />
        ) : media.mediaType === "audio" && media.mediaUrl ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3 px-6 text-center bg-gradient-to-b from-[#181B21] to-[#0F1115]">
            <audio
              ref={audioRef}
              src={media.mediaUrl}
              onTimeUpdate={(e) => onTimeUpdate(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => onDurationChange(e.currentTarget.duration)}
            />
            <Film className="w-10 h-10 text-yellow-400" />
            <div className="text-sm font-medium text-slate-200">{media.fileName}</div>
            <div className="text-xs text-slate-400">純音訊預覽模式 · 字幕已同步疊加於下方</div>
          </div>
        ) : !demoImgFailed ? (
          <img
            src={DEMO_FRAME_IMAGE}
            alt="台南美食 Vlog 示範畫面"
            referrerPolicy="no-referrer"
            onError={() => setDemoImgFailed(true)}
            onClick={onPlayToggle}
            className="w-full h-full object-cover cursor-pointer select-none"
          />
        ) : (
          <div
            onClick={onPlayToggle}
            className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#181B21] via-[#0F1115] to-[#181B21] text-slate-300 cursor-pointer"
          >
            <Film className="w-10 h-10 text-slate-500" />
            <span className="text-sm font-medium">示範預覽模式 · 台南美食 Vlog</span>
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/80 via-black/35 to-transparent"
        />

        {activeSegment && (
          <div className="pointer-events-none absolute inset-x-4 bottom-5 sm:bottom-6 flex flex-col items-center text-center gap-1">
            <p
              className={`font-bold tracking-wide leading-snug max-w-[92%] ${sizeClass} ${overlayClass}`}
            >
              {activeSegment.displayText}
            </p>
            {activeSegment.secondaryText && (
              <p className="text-xs sm:text-sm font-medium text-slate-200 subtitle-stroke max-w-[88%]">
                {activeSegment.secondaryText}
              </p>
            )}
          </div>
        )}

        {isDragging && (
          <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-xs flex flex-col items-center justify-center gap-3 text-white border-2 border-dashed border-yellow-400 m-3 rounded-lg">
            <UploadCloud className="w-10 h-10 text-yellow-400" />
            <p className="text-base font-semibold">放開即可載入影片／音訊或 .srt 字幕檔</p>
            <p className="text-xs text-slate-300">支援 MP4、MOV、WebM、MP3、WAV 及 .srt / .vtt</p>
          </div>
        )}

        {isProcessing && (
          <div className="absolute inset-0 bg-black/85 backdrop-blur-xs flex flex-col items-center justify-center gap-3 px-6 text-center text-white">
            <div className="w-8 h-8 rounded-full border-2 border-yellow-400 border-t-transparent animate-spin" />
            <p className="text-sm sm:text-base font-medium">{processingStage || "正在進行 AI 台灣語境語音辨識..."}</p>
            <div className="w-full max-w-xs space-y-1">
              <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-yellow-400 h-full transition-all duration-300"
                  style={{ width: `${processingPercent}%` }}
                />
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-300">
                {processingPercent}%
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Waveform Scrubber */}
      <div className="px-4 pt-2.5 pb-2 border-t border-slate-200 dark:border-[#2E3440] bg-slate-50 dark:bg-[#0F1115]">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasPointer}
          className="w-full h-12 cursor-pointer block rounded"
          aria-label="音訊波形時間軸，點擊可跳轉時間"
        />
      </div>

      {/* Transport & Overlay Style Bar */}
      <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200 dark:border-[#2E3440]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPlayToggle}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
            aria-label={isPlaying ? "暫停" : "播放"}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5 fill-current" />}
          </button>

          <button
            type="button"
            onClick={() => handleScrub(0)}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-[#2E3440] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#22262F] transition-colors cursor-pointer"
            aria-label="回到開頭"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {media.mediaType !== "demo" && (
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-[#2E3440] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#22262F] transition-colors cursor-pointer"
              aria-label={isMuted ? "開啟聲音" : "靜音"}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          )}

          <div className="ml-1 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
            <span>{formatCompactTime(currentTime)}</span>
            <span className="text-slate-400 mx-1">/</span>
            <span className="text-slate-500 dark:text-slate-400">
              {formatCompactTime(media.duration)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            aria-label="預覽字幕樣式"
            value={overlayStyle}
            onChange={(e) => setOverlayStyle(e.target.value as OverlayStyle)}
            className="bg-slate-100 dark:bg-[#22262F] border border-slate-200 dark:border-[#2E3440] text-slate-700 dark:text-slate-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-yellow-400 cursor-pointer"
          >
            <option value="shadow">白字黑邊 (YT 經典)</option>
            <option value="box">半透明黑底白字</option>
            <option value="yellow">黃字黑邊 (綜藝強調)</option>
          </select>

          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2E3440]">
            {[0.75, 1, 1.25, 1.5].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setPlaybackRate(rate)}
                className={`px-1.5 py-1 text-[11px] font-mono tabular-nums rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  playbackRate === rate
                    ? "bg-white dark:bg-[#22262F] text-slate-900 dark:text-yellow-400 font-semibold shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>

          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-[#0F1115] border border-slate-200 dark:border-[#2E3440]">
            {(
              [
                { id: "sm", label: "小" },
                { id: "md", label: "中" },
                { id: "lg", label: "大" },
              ] as const
            ).map((sz) => (
              <button
                key={sz.id}
                type="button"
                onClick={() => setPreviewSize(sz.id)}
                className={`px-1.5 py-1 text-[11px] rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  previewSize === sz.id
                    ? "bg-white dark:bg-[#22262F] text-slate-900 dark:text-yellow-400 font-semibold shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                {sz.label}
              </button>
            ))}
          </div>

          {media.mediaType !== "demo" && (
            <button
              type="button"
              onClick={onLoadDemo}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-yellow-400 underline cursor-pointer whitespace-nowrap"
            >
              切回範例
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
