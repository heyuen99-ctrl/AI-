import { Converter } from "opencc-js/cn2t";
import type {
  DictionaryEntry,
  ExportOptions,
  ProcessedSegment,
  ProcessingOptions,
  SubtitleSegment,
} from "../types/subtitle";

const cnToTwpConverter = Converter({ from: "cn", to: "twp" });

export function convertToTwTraditional(text: string): string {
  return cnToTwpConverter(text);
}

export function cleanTwSubtitleText(
  rawText: string,
  options: ProcessingOptions,
  dictionary: DictionaryEntry[]
): {
  displayText: string;
  wasConvertedByOpenCC: boolean;
  appliedDictionaryHits: string[];
} {
  let text = rawText ?? "";
  let wasConvertedByOpenCC = false;

  if (options.enableOpenCC) {
    const converted = cnToTwpConverter(text);
    if (converted !== text) {
      wasConvertedByOpenCC = true;
    }
    text = converted;
  }

  const hits: string[] = [];
  for (const entry of dictionary) {
    if (!entry.enabled || !entry.find) continue;
    if (text.includes(entry.find)) {
      hits.push(`${entry.find}→${entry.replace}`);
      text = text.split(entry.find).join(entry.replace);
    }
  }

  const spacer = options.spaceStyle === "full" ? "　" : " ";

  if (options.commaToSpace) {
    text = text.replace(/[，,、；;：]/g, spacer);
  }

  if (options.stripTrailingPeriod) {
    if (options.preserveQuestionAndExclamation) {
      text = text.replace(/[。．\.，,]+$/g, "");
      text = text.replace(/[。．]/g, spacer);
    } else {
      text = text.replace(/[。．\.，,！!？?]+$/g, "");
      text = text.replace(/[。．]/g, spacer);
    }
  }

  if (options.spaceStyle === "half") {
    text = text.replace(/\s+/g, " ").trim();
  } else {
    text = text.replace(/[ \t]+/g, " ").replace(/　+/g, "　").trim();
  }

  return {
    displayText: text,
    wasConvertedByOpenCC,
    appliedDictionaryHits: hits,
  };
}

export function parseTimeInput(str: string): number {
  const cleaned = str.trim();
  if (!cleaned) return 0;
  if (cleaned.includes(":")) {
    const parts = cleaned.split(":");
    if (parts.length === 2) {
      const m = parseFloat(parts[0]) || 0;
      const s = parseFloat(parts[1].replace(",", ".")) || 0;
      return Math.max(0, m * 60 + s);
    }
    if (parts.length === 3) {
      const h = parseFloat(parts[0]) || 0;
      const m = parseFloat(parts[1]) || 0;
      const s = parseFloat(parts[2].replace(",", ".")) || 0;
      return Math.max(0, h * 3600 + m * 60 + s);
    }
  }
  const val = parseFloat(cleaned);
  return Number.isNaN(val) ? 0 : Math.max(0, val);
}

export function parseSrtOrVtt(content: string): SubtitleSegment[] {
  const normalized = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!normalized) return [];

  const blocks = normalized
    .replace(/^WEBVTT[^\n]*\n+/i, "")
    .split(/\n{2,}/);

  const result: SubtitleSegment[] = [];
  blocks.forEach((block, idx) => {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const timeLineIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeLineIdx === -1) return;

    const [startRaw, endRaw] = lines[timeLineIdx].split("-->").map((s) => s.trim().split(/\s+/)[0]);
    const start = parseTimeInput(startRaw);
    const end = Math.max(start + 0.2, parseTimeInput(endRaw));
    const textLines = lines.slice(timeLineIdx + 1);
    if (textLines.length === 0) return;

    result.push({
      id: `imp-${Date.now()}-${idx}`,
      start: Number(start.toFixed(2)),
      end: Number(end.toFixed(2)),
      rawText: textLines[0],
      secondaryText: textLines.length > 1 ? textLines.slice(1).join(" ") : undefined,
    });
  });

  return result;
}

export function countVisualChars(text: string): number {
  return text.replace(/\s+/g, "").length;
}

export function processSegments(
  segments: SubtitleSegment[],
  options: ProcessingOptions,
  dictionary: DictionaryEntry[]
): ProcessedSegment[] {
  return segments.map((seg) => {
    const baseText = seg.customText !== undefined ? seg.customText : seg.rawText;
    const { displayText, wasConvertedByOpenCC, appliedDictionaryHits } =
      cleanTwSubtitleText(baseText, options, dictionary);
    const charCount = countVisualChars(displayText);
    return {
      ...seg,
      displayText,
      charCount,
      isOverLimit: charCount > options.maxCharsPerLine,
      wasConvertedByOpenCC,
      appliedDictionaryHits,
    };
  });
}

function findBestSplitIndex(text: string, maxChars: number): number {
  const separators = new Set([" ", "　", "，", "、", "。", "？", "！", ",", "."]);
  const target = Math.min(maxChars, Math.ceil(text.length / 2));

  for (let offset = 0; offset <= Math.floor(maxChars * 0.45); offset++) {
    const right = target + offset;
    if (right < text.length - 1 && separators.has(text[right])) {
      return right + 1;
    }
    const left = target - offset;
    if (left > 2 && separators.has(text[left])) {
      return left + 1;
    }
  }

  return Math.min(maxChars, text.length - 1);
}

export function smartSegmentSubtitles(
  segments: SubtitleSegment[],
  options: ProcessingOptions,
  dictionary: DictionaryEntry[]
): SubtitleSegment[] {
  const result: SubtitleSegment[] = [];
  let counter = 0;

  for (const seg of segments) {
    const baseText = seg.customText !== undefined ? seg.customText : seg.rawText;
    const { displayText } = cleanTwSubtitleText(baseText, options, dictionary);
    const visualLen = countVisualChars(displayText);

    if (visualLen <= options.maxCharsPerLine || displayText.length <= 2) {
      result.push({ ...seg });
      continue;
    }

    const chunks: string[] = [];
    let remaining = displayText;
    while (countVisualChars(remaining) > options.maxCharsPerLine && remaining.length > 4) {
      const splitIdx = findBestSplitIndex(remaining, options.maxCharsPerLine);
      const head = remaining.slice(0, splitIdx).trim();
      const tail = remaining.slice(splitIdx).trim();
      if (!head || !tail) break;
      chunks.push(head);
      remaining = tail;
    }
    if (remaining.trim()) {
      chunks.push(remaining.trim());
    }

    if (chunks.length <= 1) {
      result.push({ ...seg });
      continue;
    }

    const totalWeight = chunks.reduce((sum, c) => sum + Math.max(1, countVisualChars(c)), 0);
    const totalDuration = Math.max(0.5, seg.end - seg.start);
    let cursor = seg.start;

    chunks.forEach((chunk, idx) => {
      const weight = Math.max(1, countVisualChars(chunk));
      const sliceDuration =
        idx === chunks.length - 1
          ? Math.max(0.25, seg.end - cursor)
          : Math.max(0.3, (totalDuration * weight) / totalWeight);
      const nextEnd = idx === chunks.length - 1 ? seg.end : Math.min(seg.end, cursor + sliceDuration);

      result.push({
        id: `seg-split-${Date.now()}-${counter++}`,
        start: Number(cursor.toFixed(2)),
        end: Number(Math.max(cursor + 0.25, nextEnd).toFixed(2)),
        rawText: chunk,
        secondaryText: idx === 0 ? seg.secondaryText : undefined,
      });

      cursor = nextEnd;
    });
  }

  return result;
}

export function formatSrtTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const totalMillis = Math.round(clamped * 1000);
  const hours = Math.floor(totalMillis / 3_600_000);
  const minutes = Math.floor((totalMillis % 3_600_000) / 60_000);
  const secs = Math.floor((totalMillis % 60_000) / 1000);
  const millis = totalMillis % 1000;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(
    secs
  ).padStart(2, "0")},${String(millis).padStart(3, "0")}`;
}

export function formatVttTime(seconds: number): string {
  return formatSrtTime(seconds).replace(",", ".");
}

export function formatCompactTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped % 1) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

export function generateSrt(
  segments: ProcessedSegment[],
  includeSecondary: boolean
): string {
  return segments
    .filter((s) => s.displayText.trim().length > 0)
    .map((seg, idx) => {
      const lines = [
        String(idx + 1),
        `${formatSrtTime(seg.start)} --> ${formatSrtTime(seg.end)}`,
        seg.displayText,
      ];
      if (includeSecondary && seg.secondaryText?.trim()) {
        lines.push(seg.secondaryText.trim());
      }
      return lines.join("\n");
    })
    .join("\n\n");
}

export function generateVtt(
  segments: ProcessedSegment[],
  includeSecondary: boolean
): string {
  const body = segments
    .filter((s) => s.displayText.trim().length > 0)
    .map((seg) => {
      const lines = [
        `${formatVttTime(seg.start)} --> ${formatVttTime(seg.end)}`,
        seg.displayText,
      ];
      if (includeSecondary && seg.secondaryText?.trim()) {
        lines.push(seg.secondaryText.trim());
      }
      return lines.join("\n");
    })
    .join("\n\n");

  return `WEBVTT\n\n${body}`;
}

export function generatePlainText(
  segments: ProcessedSegment[],
  includeTimestamps: boolean
): string {
  return segments
    .filter((s) => s.displayText.trim().length > 0)
    .map((seg) =>
      includeTimestamps
        ? `[${formatCompactTime(seg.start)}] ${seg.displayText}`
        : seg.displayText
    )
    .join("\n");
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toFcpxmlTime(seconds: number, fps: number): string {
  const frames = Math.max(0, Math.round(seconds * fps));
  return `${frames}/${fps}s`;
}

export function generateFcpxml(
  segments: ProcessedSegment[],
  options: ExportOptions
): string {
  const fps = options.frameRate;
  const maxEnd = segments.reduce((m, s) => Math.max(m, s.end), 10);
  const totalDuration = toFcpxmlTime(maxEnd + 1, fps);
  const frameDur = `1/${fps}s`;
  const titleSafeName = escapeXml(options.projectTitle || "SubTW_Project");
  const fontSafe = escapeXml(options.fcpxmlFontFamily || "Noto Sans TC");

  const titlesXml = segments
    .filter((s) => s.displayText.trim().length > 0)
    .map((seg, idx) => {
      const offset = toFcpxmlTime(seg.start, fps);
      const duration = toFcpxmlTime(Math.max(0.2, seg.end - seg.start), fps);
      const textBody =
        options.includeSecondary && seg.secondaryText?.trim()
          ? `${seg.displayText}\n${seg.secondaryText.trim()}`
          : seg.displayText;

      return `            <title ref="r2" lane="1" name="Subtitle ${idx + 1}" offset="${offset}" duration="${duration}" start="3600s">
              <param name="Position" key="9999/999166631/999166633/1/100/101" value="0 ${options.fcpxmlPositionY}"/>
              <text>
                <text-style ref="ts${idx + 1}">${escapeXml(textBody)}</text-style>
              </text>
              <text-style-def id="ts${idx + 1}">
                <text-style font="${fontSafe}" fontSize="${options.fcpxmlFontSize}" fontFace="Medium" fontColor="1 1 1 1" strokeColor="0 0 0 1" strokeWidth="${options.fcpxmlOutlineWidth}" shadowColor="0 0 0 0.75" shadowOffset="2 315" alignment="center"/>
              </text-style-def>
            </title>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE fcpxml>
<fcpxml version="1.9">
  <resources>
    <format id="r1" name="FFVideoFormat1080p${fps}" frameDuration="${frameDur}" width="1920" height="1080" colorSpace="1-1-1 (Rec. 709)"/>
    <effect id="r2" name="Basic Title" uid=".../Titles.localized/Bumper:Opener.localized/Basic Title.localized/Basic Title.moti"/>
  </resources>
  <library>
    <event name="${titleSafeName}">
      <project name="${titleSafeName}_Subtitles">
        <sequence format="r1" duration="${totalDuration}" tcStart="0s" tcFormat="NDF" audioLayout="stereo" audioRate="48k">
          <spine>
            <gap name="Subtitle Track Base" offset="0s" duration="${totalDuration}" start="3600s">
${titlesXml}
            </gap>
          </spine>
        </sequence>
      </project>
    </event>
  </library>
</fcpxml>`;
}
