export interface ExtractedAudioResult {
  audioBase64: string;
  mimeType: string;
  durationSec: number;
  sizeMB: number;
  waveformPeaks: number[];
  method: "wav-16k-mono" | "direct-media";
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function encodeWav16kMono(samples: Float32Array, sampleRate = 16000): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}

export function computeWaveformPeaks(channelData: Float32Array, bars = 140): number[] {
  const blockSize = Math.max(1, Math.floor(channelData.length / bars));
  const peaks: number[] = [];
  let maxPeak = 0.01;

  for (let i = 0; i < bars; i++) {
    const start = i * blockSize;
    const end = Math.min(channelData.length, start + blockSize);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(channelData[j]);
      if (abs > peak) peak = abs;
    }
    peaks.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }

  return peaks.map((p) => Number((p / maxPeak).toFixed(3)));
}

export async function extract16kAudioFromFile(
  file: File,
  onProgress?: (stage: string) => void
): Promise<ExtractedAudioResult> {
  onProgress?.("正在從影片抽取音軌並壓縮為 16kHz 語音...");
  const arrayBuffer = await file.arrayBuffer();

  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioCtx = new AudioCtx();
    const decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
    const durationSec = decoded.duration;

    const targetRate = durationSec > 420 ? 8000 : 16000;
    const targetLength = Math.max(1, Math.ceil(durationSec * targetRate));
    const offlineCtx = new OfflineAudioContext(1, targetLength, targetRate);
    const source = offlineCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(offlineCtx.destination);
    source.start(0);

    const rendered = await offlineCtx.startRendering();
    const monoSamples = rendered.getChannelData(0);
    const waveformPeaks = computeWaveformPeaks(monoSamples, 140);
    const wavBuffer = encodeWav16kMono(monoSamples, targetRate);
    await audioCtx.close();

    const sizeMB = wavBuffer.byteLength / (1024 * 1024);
    if (sizeMB > 15) {
      throw new Error(
        `抽取後的音訊仍達 ${sizeMB.toFixed(1)}MB（影片過長），建議分段剪輯為 15 分鐘內再上傳辨識。`
      );
    }

    return {
      audioBase64: arrayBufferToBase64(wavBuffer),
      mimeType: "audio/wav",
      durationSec,
      sizeMB,
      waveformPeaks,
      method: "wav-16k-mono",
    };
  } catch (decodeErr) {
    if (decodeErr instanceof Error && decodeErr.message.includes("MB")) {
      throw decodeErr;
    }
    const sizeMB = arrayBuffer.byteLength / (1024 * 1024);
    if (sizeMB <= 15) {
      return {
        audioBase64: arrayBufferToBase64(arrayBuffer),
        mimeType: file.type || "video/mp4",
        durationSec: 0,
        sizeMB,
        waveformPeaks: generateFallbackPeaks(140),
        method: "direct-media",
      };
    }
    throw new Error(
      decodeErr instanceof Error
        ? `無法從此檔案抽取音訊（${decodeErr.message}），請改用 MP4/MP3/WAV 或 15MB 以下片段。`
        : "無法解析此影片音軌，請確認格式為 MP4 / MOV / MP3 / WAV。"
    );
  }
}

export function generateFallbackPeaks(count = 140): number[] {
  const peaks: number[] = [];
  for (let i = 0; i < count; i++) {
    const wave =
      0.35 +
      0.32 * Math.abs(Math.sin(i * 0.27)) +
      0.22 * Math.abs(Math.cos(i * 0.63));
    peaks.push(Number(Math.min(1, wave).toFixed(3)));
  }
  return peaks;
}
