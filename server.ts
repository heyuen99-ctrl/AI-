import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(__dirname, "firebase-applet-config.json");
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, "utf-8")) as { projectId?: string };
    if (!raw.projectId || raw.projectId === "remixed-project-id") return null;
    return raw.projectId;
  } catch {
    return null;
  }
}

const firebaseProjectId = loadFirebaseProjectId();
const firebaseAdminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

async function requireGoogleAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (!firebaseAdminApp) {
    res.status(503).json({ error: "伺服器尚未完成 Firebase 驗證設定，請聯繫管理員。" });
    return;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "請先使用 Google 帳號登入後再使用 AI 字幕功能。" });
    return;
  }
  const idToken = authHeader.slice("Bearer ".length).trim();
  if (!idToken) {
    res.status(401).json({ error: "缺少登入驗證權杖，請重新登入 Google 帳號。" });
    return;
  }
  try {
    const decoded = await getAdminAuth(firebaseAdminApp).verifyIdToken(idToken);
    if (!decoded.uid || decoded.email_verified !== true) {
      res.status(403).json({ error: "請使用已完成信箱驗證的 Google 帳號登入。" });
      return;
    }
    next();
  } catch (err) {
    console.error("[auth] verifyIdToken failed:", err);
    res.status(401).json({ error: "Google 登入狀態已過期或無效，請重新登入後再試。" });
  }
}

const app = express();
app.use(express.json({ limit: "48mb" }));

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("伺服器尚未設定 GEMINI_API_KEY，請先於 Settings > Secrets 面板確認金鑰。");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function getErrorStatus(err: unknown): number {
  if (typeof err === "object" && err !== null && "status" in err) {
    const s = Number((err as { status: unknown }).status);
    if (s >= 400 && s < 600) return s;
  }
  return 500;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}

async function withBackoff<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let delayMs = 1000;
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const status = getErrorStatus(err);
      const isRetryable = status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
      if (!isRetryable || attempt === maxAttempts - 1) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      delayMs *= 2;
    }
  }
  throw lastErr;
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/transcribe", requireGoogleAuth, async (req, res) => {
  try {
    const { mediaBase64, mimeType, hotwords, contextPrompt, maxCharsPerLine } = req.body as {
      mediaBase64?: string;
      mimeType?: string;
      hotwords?: string;
      contextPrompt?: string;
      maxCharsPerLine?: number;
    };

    if (!mediaBase64 || !mimeType) {
      res.status(400).json({ error: "缺少音訊或影片資料 (mediaBase64 / mimeType)。" });
      return;
    }

    const ai = getAiClient();
    const charLimit = Math.min(Math.max(Number(maxCharsPerLine) || 16, 8), 40);
    const hotwordLine = hotwords && hotwords.trim().length > 0
      ? `專屬詞彙與人名提示（請優先正確辨識這些專有名詞）：${hotwords.trim()}。`
      : "";
    const themeLine = contextPrompt && contextPrompt.trim().length > 0
      ? `影片主題與背景提示：${contextPrompt.trim()}`
      : "";

    const prompt = [
      "你是專為台灣 YouTuber 與影音創作者服務的專業聽打字幕師（類似壹加壹 What'sub 工具）。",
      "請將這段音訊/影片中的語音內容，精準轉錄為「台灣繁體中文」時間軸字幕。",
      "規則如下：",
      "1. 必須使用台灣繁體中文與台灣日常口語詞彙（例如：軟體、影片、網路、水準、品質、螢幕、這樣、什麼、幹嘛），絕對不可輸出簡體字。",
      `2. 依據語氣停頓自然斷句，每條字幕盡量控制在 ${charLimit} 個中文字以內，避免一整段長話塞在同一條。`,
      "3. startSeconds 與 endSeconds 請以秒為單位（浮點數，精確到小數點後兩位），並嚴格對齊實際說話時間點。",
      "4. 過濾純背景音樂或長時間靜音片段，不要憑空編造沒說的話。",
      "5. 若語音中有夾雜英文單字，保留自然英文拼寫。",
      themeLine,
      hotwordLine,
    ]
      .filter(Boolean)
      .join("\n");

    const response = await withBackoff(() =>
      ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: mediaBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLanguage: {
                type: Type.STRING,
                description: "偵測到的主要語言代碼，例如 zh-TW",
              },
              segments: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    startSeconds: { type: Type.NUMBER, description: "字幕開始秒數" },
                    endSeconds: { type: Type.NUMBER, description: "字幕結束秒數" },
                    text: { type: Type.STRING, description: "該時段的台灣繁體中文字幕" },
                  },
                  required: ["startSeconds", "endSeconds", "text"],
                },
              },
            },
            required: ["detectedLanguage", "segments"],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? "{}").trim()) as {
      detectedLanguage?: string;
      segments?: Array<{ startSeconds: number; endSeconds: number; text: string }>;
    };

    const rawSegments = Array.isArray(parsed.segments) ? parsed.segments : [];
    const normalized = rawSegments
      .filter((seg) => seg && typeof seg.text === "string" && seg.text.trim().length > 0)
      .map((seg, idx) => {
        const start = Math.max(0, Number(seg.startSeconds) || 0);
        const end = Math.max(start + 0.3, Number(seg.endSeconds) || start + 1.5);
        return {
          id: `seg-${Date.now()}-${idx}`,
          start,
          end,
          rawText: seg.text.trim(),
        };
      });

    res.json({
      detectedLanguage: parsed.detectedLanguage || "zh-TW",
      segments: normalized,
    });
  } catch (err) {
    console.error("[/api/transcribe] error:", err);
    res.status(getErrorStatus(err)).json({ error: getErrorMessage(err) });
  }
});

app.post("/api/refine", requireGoogleAuth, async (req, res) => {
  try {
    const { segments, hotwords, maxCharsPerLine } = req.body as {
      segments?: Array<{ id: string; start: number; end: number; text: string }>;
      hotwords?: string;
      maxCharsPerLine?: number;
    };

    if (!Array.isArray(segments) || segments.length === 0) {
      res.status(400).json({ error: "沒有可潤飾的字幕條目。" });
      return;
    }

    const ai = getAiClient();
    const charLimit = Math.min(Math.max(Number(maxCharsPerLine) || 18, 10), 30);

    const prompt = [
      "你是台灣資深影片後期字幕校對師，熟悉 YouTube 頻道（如壹加壹 What'sub）的字幕風格。",
      "請校對以下 JSON 字幕陣列：",
      "1. 修正語音辨識常見錯別字與同音字（例如：的/得/地、在/再、應該/因該、什麼/甚麼）。",
      "2. 將大陸用語或生硬書面語自然轉為台灣日常口語（維持原意與語氣，不要過度改寫創作者口頭禪）。",
      `3. 若單條字數明顯超過 ${charLimit} 字且可自然切分，可依原時間區間按字數比例拆分為兩條；否則保持原 id 與時間軸。`,
      hotwords ? `4. 專有名詞/口頭禪參考：${hotwords}` : "",
      "輸入字幕資料：",
      JSON.stringify(segments),
    ]
      .filter(Boolean)
      .join("\n");

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            segments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  start: { type: Type.NUMBER },
                  end: { type: Type.NUMBER },
                  text: { type: Type.STRING },
                },
                required: ["start", "end", "text"],
              },
            },
          },
          required: ["segments"],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? "{}").trim()) as {
      segments?: Array<{ start: number; end: number; text: string }>;
    };

    const refined = (parsed.segments || []).map((seg, idx) => ({
      id: `seg-ref-${Date.now()}-${idx}`,
      start: Math.max(0, Number(seg.start) || 0),
      end: Math.max((Number(seg.start) || 0) + 0.3, Number(seg.end) || 1),
      rawText: String(seg.text || "").trim(),
    }));

    res.json({ segments: refined });
  } catch (err) {
    console.error("[/api/refine] error:", err);
    res.status(getErrorStatus(err)).json({ error: getErrorMessage(err) });
  }
});

app.post("/api/translate", requireGoogleAuth, async (req, res) => {
  try {
    const { segments, targetLang } = req.body as {
      segments?: Array<{ id: string; text: string }>;
      targetLang?: "en" | "ja";
    };

    if (!Array.isArray(segments) || segments.length === 0) {
      res.status(400).json({ error: "沒有可翻譯的字幕條目。" });
      return;
    }

    const ai = getAiClient();
    const langLabel = targetLang === "ja" ? "自然口語日文" : "自然口語英文";

    const prompt = [
      `請將以下台灣繁體中文影片字幕逐條翻譯為簡潔、適合影片雙語字幕顯示的${langLabel}。`,
      "務必保留每條的 id，不要合併或刪減條目。",
      JSON.stringify(segments),
    ].join("\n");

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            translations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  secondaryText: { type: Type.STRING },
                },
                required: ["id", "secondaryText"],
              },
            },
          },
          required: ["translations"],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? "{}").trim()) as {
      translations?: Array<{ id: string; secondaryText: string }>;
    };

    res.json({ translations: parsed.translations || [] });
  } catch (err) {
    console.error("[/api/translate] error:", err);
    res.status(getErrorStatus(err)).json({ error: getErrorMessage(err) });
  }
});

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "找不到對應的 API 端點。" });
});

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error("[server] middleware error:", err);
    const status = getErrorStatus(err);
    const message =
      status === 413
        ? "上傳的音訊資料超過伺服器傳輸上限，請縮短影片片段後再試。"
        : getErrorMessage(err);
    res.status(status).json({ error: message });
  }
);

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SubTW server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
