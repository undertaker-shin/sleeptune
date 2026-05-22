import express from "express";
import path from "path";
import multer from "multer";
import fs from "fs";
import os from "os";
import { GoogleGenAI, Type } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Use a temporary upload directory
  const uploadDir = path.join(os.tmpdir(), 'uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  const upload = multer({ dest: uploadDir });

  // Express error handler at the end of all routes
  app.post("/api/analyze-audio", (req, res, next) => {
    upload.single("audio")(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || "File upload error" });
      }
      next();
    });
  }, async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      if (!process.env.GEMINI_API_KEY) {
        throw new Error("GEMINI_API_KEY is missing");
      }

      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const fileData = fs.readFileSync(file.path).toString("base64");
      
      console.log(`Analyzing file: ${file.originalname} (${file.mimetype})`);

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: {
          parts: [
            {
              inlineData: {
                data: fileData,
                mimeType: file.mimetype,
              },
            },
            {
              text: "Listen to this audio track. Identify the song title and artist if you can. Then extract or transcribe the lyrics, providing precise timestamps in seconds for when each line is sung. For each lyric line, also provide a Vietnamese translation.",
            },
          ],
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: "The name of the song, or 'Unknown' if not recognized",
              },
              artist: {
                type: Type.STRING,
                description: "The artist or creator of the song, or 'Unknown'",
              },
              lyrics: {
                type: Type.ARRAY,
                description: "Array of lyric lines with their start times",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    time: {
                      type: Type.NUMBER,
                      description: "Time in seconds (e.g. 15.5)",
                    },
                    text: {
                      type: Type.STRING,
                      description: "The lyric line",
                    },
                    translation: {
                      type: Type.STRING,
                      description: "The Vietnamese translation of the lyric line",
                    },
                  },
                  required: ["time", "text"],
                },
              },
            },
            required: ["title", "artist"],
          },
        },
      });

      // Format response
      let result;
      try {
        result = JSON.parse(response.text || "{}");
      } catch (parseError) {
        console.error("Error parsing Gemini JSON response:", parseError);
        result = { error: "Failed to parse AI response" };
      }

      // Cleanup
      fs.unlinkSync(file.path);

      res.json(result);
    } catch (error: any) {
      console.error("Audio analysis error:", error);
      res.status(500).json({ error: error.message || "Failed to analyze audio" });
    }
  });

  // API Route for translating lyrics
  app.post("/api/translate-lyrics", express.json(), async (req, res) => {
    try {
      const { lyrics } = req.body;
      if (!lyrics) return res.status(400).json({ error: "No lyrics provided" });

      if (!process.env.GEMINI_API_KEY) {
        throw new Error("GEMINI_API_KEY is missing");
      }

      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
      
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Translate the following song lyrics to Vietnamese line by line. Provide ONLY a JSON array of objects with the translated text in a 'translation' field, corresponding exactly to the input lines. Input: ${JSON.stringify(lyrics.map((l: any) => l.text))}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                translation: { type: Type.STRING }
              }
            }
          }
        }
      });
      
      const result = JSON.parse(response.text || "[]");
      res.json(result);
    } catch (e: any) {
      console.error(e);
      res.status(500).json({ error: e.message || "Failed to translate lyrics" });
    }
  });

  // YouTube API Integration
  app.get("/api/youtube/search", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q) return res.status(400).json({ error: "No query provided" });
      
      const apiKey = process.env.YOUTUBE_API_KEY;
      if (apiKey) {
        // use official YouTube API
        const yRes = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=10&q=${encodeURIComponent(q)}&type=video&videoCategoryId=10&key=${apiKey}`);
        const result = await yRes.json();
        
        if (result.error) throw new Error(result.error.message);
        
        const tracks = result.items.map((item: any) => ({
          id: item.id.videoId,
          title: item.snippet.title.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'),
          artist: item.snippet.channelTitle,
          coverUrl: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.default?.url,
          url: `/api/youtube/audio?id=${item.id.videoId}`
        }));
        return res.json(tracks);
      } else {
        // use fallback unofficial youtube-search-api
        const ytSearch = await import("youtube-search-api");
        const result = await ytSearch.GetListByKeyword(q, false, 10, [{type: "video"}]);
        const tracks = result.items.map((item: any) => ({
          id: item.id,
          title: item.title,
          artist: item.channelTitle || "YouTube",
          coverUrl: item.thumbnail?.thumbnails?.[0]?.url || "https://images.unsplash.com/photo-1614149162883-504ce4d13909?auto=format&fit=crop&q=80&w=400",
          url: `/api/youtube/audio?id=${item.id}`
        }));
        return res.json(tracks);
      }
    } catch (e: any) {
      console.error("YouTube search error:", e);
      res.status(500).json({ error: e.message || "Failed to search YouTube" });
    }
  });

  async function getActiveInstances() {
    let dynamicInstances: string[] = [];
    try {
      const instancesRes = await fetch("https://api.invidious.io/instances.json?sort_by=health");
      const instances = await instancesRes.json();
      dynamicInstances = instances
        .map((i: any) => i[1]?.uri)
        .filter((uri: string) => uri?.startsWith("https://") && !uri.includes(".onion") && !uri.includes(".i2p") && !uri.includes(".ygg") && !uri.includes("-ygg"))
        .slice(0, 4);
    } catch (e) {
      console.error("Failed to fetch Invidious instances", e);
    }
    const baseInstances = [
      "https://inv.nadeko.net",
      "https://invidious.nerdvpn.de"
    ];
    return [...new Set([...dynamicInstances, ...baseInstances])].slice(0, 4);
  }

  async function fetchWithTimeout(url: string, options: any = {}, timeout = 5000) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(id);
      return response;
    } catch (error) {
      clearTimeout(id);
      throw error;
    }
  }

  async function getAudioUrl(videoId: string) {
    const instances = await getActiveInstances();
    for (const url of instances) {
      try {
        const res = await fetchWithTimeout(`${url}/api/v1/videos/${videoId}`);
        if (res.ok) {
          const contentType = res.headers.get("content-type");
          if (!contentType || !contentType.includes("application/json")) continue;
          const data = await res.json();
          const audioFormats = data.adaptiveFormats?.filter((f: any) => f.type.startsWith('audio/'));
          if (audioFormats && audioFormats.length > 0) {
            return audioFormats[0].url;
          }
        }
      } catch (e) {}
    }
    return null;
  }

  async function downloadFromInvidious(videoId: string, destPath: string): Promise<boolean> {
    const instances = await getActiveInstances();
    for (const url of instances) {
      try {
        const res = await fetchWithTimeout(`${url}/api/v1/videos/${videoId}`);
        if (!res.ok) continue;
        const contentType = res.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) continue;
        
        const data = await res.json();
        const audioFormats = data.adaptiveFormats?.filter((f: any) => f.type.startsWith('audio/'));
        if (!audioFormats || audioFormats.length === 0) continue;

        const audioUrl = audioFormats[0].url;
        if (!audioUrl) continue;

        const audioRes = await fetchWithTimeout(audioUrl, {}, 15000); // larger timeout for downloading stream chunk init
        if (!audioRes.ok || !audioRes.body) {
           console.log(`Failed to fetch stream from ${audioUrl}:`, audioRes.status);
           continue;
        }

        // Successfully fetched the stream
        const outStream = fs.createWriteStream(destPath);
        const { Readable } = await import('stream');
        // @ts-ignore
        const readableWebStream = Readable.fromWeb(audioRes.body);
        
        await new Promise((resolve, reject) => {
           readableWebStream.pipe(outStream);
           outStream.on('finish', () => resolve(true));
           outStream.on('error', reject);
        });
        return true;
      } catch (e) {
        console.error("Error trying instance", url, e);
      }
    }
    return false;
  }

  app.post("/api/youtube/download", express.json(), async (req, res) => {
    try {
      const id = req.body.id as string;
      if (!id) return res.status(400).json({ error: "No video ID provided" });
      
      const audioFilePath = path.join(uploadDir, `${id}.mp3`);
      
      if (fs.existsSync(audioFilePath)) {
         return res.json({ success: true, url: `/api/youtube/audio?id=${id}` });
      }

      const success = await downloadFromInvidious(id, audioFilePath);
      if (success && fs.existsSync(audioFilePath)) {
         res.json({ success: true, url: `/api/youtube/audio?id=${id}` });
      } else {
         if (fs.existsSync(audioFilePath)) fs.unlinkSync(audioFilePath);
         if (!res.headersSent) res.status(500).json({ error: "Download failed after trying all instances" });
      }

    } catch (e: any) {
      console.error("YouTube audio download error:", e);
      if (!res.headersSent) res.status(500).json({ error: e.message || "Failed to extract audio" });
    }
  });

  app.get("/api/youtube/audio", async (req, res) => {
    try {
      const id = req.query.id as string;
      if (!id) return res.status(400).json({ error: "No video ID provided" });
      
      // We will cache the downloaded file by its video ID
      const audioFilePath = path.join(uploadDir, `${id}.mp3`);
      
      if (fs.existsSync(audioFilePath)) {
        // Serve existing file, which supports ranges out of the box via Express sendFile
        return res.sendFile(audioFilePath);
      }

      // In case we want to stream directly without downloading first (fallback)
      const audioUrl = await getAudioUrl(id);
      if (audioUrl) {
          // Simply redirect to the googlevideo URL
          return res.redirect(audioUrl);
      }

      return res.status(404).json({ error: "File not found and stream couldn't be resolved" });

    } catch (e: any) {
      console.error("YouTube audio error:", e);
      if (!res.headersSent) res.status(500).json({ error: e.message || "Failed to extract audio" });
    }
  });

  // Generic fallback for any API errors to prevent returning HTML
  app.use('/api', (err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error("API Error fallback:", err);
    res.status(500).json({ error: err.message || "Internal API Error" });
  });

  let spotifyAccessToken = "";
  let spotifyTokenExpiration = 0;

  async function getSpotifyToken() {
    const clientId = process.env.SPOTIFY_CLIENT_ID;
    const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      throw new Error("Spotify credentials are not configured");
    }

    if (spotifyAccessToken && Date.now() < spotifyTokenExpiration) {
      return spotifyAccessToken;
    }

    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Authorization": `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      },
      body: "grant_type=client_credentials",
    });

    if (!res.ok) {
      const respText = await res.text();
      console.error("Spotify token error:", respText);
      throw new Error(`Failed to fetch Spotify token: ${res.statusText}`);
    }

    const data = await res.json();
    spotifyAccessToken = data.access_token;
    spotifyTokenExpiration = Date.now() + (data.expires_in - 60) * 1000;
    return spotifyAccessToken;
  }

  app.get("/api/spotify/search", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q) return res.status(400).json({ error: "No query provided" });

      const token = await getSpotifyToken();
      const spotifyRes = await fetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track&limit=10`, {
        headers: {
          "Authorization": `Bearer ${token}`,
        },
      });

      if (!spotifyRes.ok) {
        if (spotifyRes.status === 403) {
          throw new Error("Spotify đã chặn tìm kiếm qua Client Credentials (API thay đổi từ T11/2024). Hãy dùng YouTube search.");
        }
        throw new Error(`Spotify search failed: ${spotifyRes.statusText}`);
      }

      const data = await spotifyRes.json();
      const tracks = data.tracks.items.map((item: any) => ({
        id: item.id,
        title: item.name,
        artist: item.artists.map((a: any) => a.name).join(", "),
        coverUrl: item.album.images?.[0]?.url || "https://images.unsplash.com/photo-1614149162883-504ce4d13909?auto=format&fit=crop&q=80&w=400",
        previewUrl: item.preview_url, // Spotify preview. 30s clips (might be null for some tracks)
      }));

      return res.json(tracks);
    } catch (e: any) {
      console.error("Spotify search error:", e);
      res.status(500).json({ error: e.message || "Failed to search Spotify" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
