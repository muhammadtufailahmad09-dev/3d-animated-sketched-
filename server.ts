import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

app.get('/api/ai/status', (_req, res) => {
  res.json({
    configured: Boolean(process.env.GEMINI_API_KEY),
    provider: 'Gemini Interactions API',
    defaultModel: 'gemini-helium',
    availableModels: ['gemini-helium', 'gemini-3.5-flash-lite'],
  });
});

app.post('/api/ai/director', async (req, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Set GEMINI_API_KEY in Secrets to enable AI Cinematic Director.',
      });
    }

    const { prompt, model = 'gemini-helium', sceneSummary } = req.body ?? {};
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return res.status(400).json({ error: 'Prompt or screenplay text is required.' });
    }

    const safeModel =
      model === 'gemini-3.5-flash-lite' || model === 'gemini-helium'
        ? model
        : 'gemini-helium';

    const systemInstruction = `You are the AI Cinematic Director and Autonomous Animation Agent for ANIMATRIX 3D, a mobile-first 3D animation studio.
Convert the user's screenplay, shot idea, or frame command into real, executable structured animation commands.
Respond ONLY with valid JSON matching the schema.

Available tools:
- set_frame: { frame }
- set_fps: { fps (12|24|25|30|48|50|60) }
- set_scene_title: { name }
- add_character: { name, color (hex), position }
- move_character: { frame, characterId (existing name or id), position {x,y,z} } (keep ground y=0, plaza roughly x in [-6,6], z in [-4,4])
- rotate_character: { frame, characterId, rotation {x,y,z in radians} }
- apply_motion: { frame, characterId, motionQuery (walk, run, jump, dance, sit, idle, fall, turn, stretch, wave, point, clap, handshake, hug, fight, play, talk, laugh, cry, greet, pickup, throw, door_open, door_close, stairs, vehicle, social), durationFrames }
- apply_expression: { frame, characterId, expressionQuery (happy, sad, angry, surprised, confused, curious, fearful, nervous, embarrassed, sleepy, bored, confident, laughing, crying, thinking, suspicious) }
- set_facial: { frame, characterId, face { browLeft, browRight, eyeX, eyeY, blink, jawOpen, smile, frown, cheek } }
- set_bone: { frame, characterId, bone (hips|spine|chest|neck|head|leftShoulder|leftElbow|leftHand|rightShoulder|rightElbow|rightHand|leftHip|leftKnee|leftFoot|rightHip|rightKnee|rightFoot), boneAngles {x,y,z radians} }
- set_ik: { frame, characterId, position {x,y,z} }
- add_keyframe: { frame, characterId }
- set_camera: { frame, position {x,y,z}, target {x,y,z}, fov (25-75) }
- set_lighting: { lightingPreset (day|golden|sunset|night|studio), timeOfDay (0-24) }
- add_object: { objectType (building_tower|shop|cafe|house|tree|streetlight|bench|car|fountain|box|cat), name, position, color }
- add_dialogue_lipsync: { frame, characterId, transcript, durationFrames }

Keep commands focused (3 to 12 commands) and always include clear short human-readable summaries.`;

    const compactContext = JSON.stringify(sceneSummary ?? {}, null, 0).slice(0, 3500);

    const interaction = await ai.interactions.create({
      model: safeModel,
      system_instruction: systemInstruction,
      input: `Current scene state (compact):\n${compactContext}\n\nDirector request:\n${prompt.trim()}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            scenes: { type: 'array', items: { type: 'string' } },
            shots: { type: 'array', items: { type: 'string' } },
            commands: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  tool: { type: 'string' },
                  frame: { type: 'number' },
                  characterId: { type: 'string' },
                  name: { type: 'string' },
                  motionQuery: { type: 'string' },
                  expressionQuery: { type: 'string' },
                  position: {
                    type: 'object',
                    properties: {
                      x: { type: 'number' },
                      y: { type: 'number' },
                      z: { type: 'number' },
                    },
                  },
                  rotation: {
                    type: 'object',
                    properties: {
                      x: { type: 'number' },
                      y: { type: 'number' },
                      z: { type: 'number' },
                    },
                  },
                  target: {
                    type: 'object',
                    properties: {
                      x: { type: 'number' },
                      y: { type: 'number' },
                      z: { type: 'number' },
                    },
                  },
                  fov: { type: 'number' },
                  lightingPreset: { type: 'string' },
                  timeOfDay: { type: 'number' },
                  bone: { type: 'string' },
                  boneAngles: {
                    type: 'object',
                    properties: {
                      x: { type: 'number' },
                      y: { type: 'number' },
                      z: { type: 'number' },
                    },
                  },
                  face: {
                    type: 'object',
                    properties: {
                      browLeft: { type: 'number' },
                      browRight: { type: 'number' },
                      eyeX: { type: 'number' },
                      eyeY: { type: 'number' },
                      blink: { type: 'number' },
                      jawOpen: { type: 'number' },
                      smile: { type: 'number' },
                      frown: { type: 'number' },
                      cheek: { type: 'number' },
                    },
                  },
                  objectType: { type: 'string' },
                  color: { type: 'string' },
                  transcript: { type: 'string' },
                  durationFrames: { type: 'number' },
                  fps: { type: 'number' },
                  summary: { type: 'string' },
                },
                required: ['tool', 'summary'],
              },
            },
          },
          required: ['summary', 'scenes', 'shots', 'commands'],
        },
      },
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      return res.status(502).json({ error: 'Empty response from Gemini Director.' });
    }
    const parsed = JSON.parse(text);
    return res.json({
      model: safeModel,
      ...parsed,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to run AI Director.';
    console.error('AI Director error:', message);
    return res.status(500).json({ error: message });
  }
});

// Serve frontend in dev via Vite middleware or static dist in production
async function start() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname);
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js')) {
            res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Service-Worker-Allowed', '/');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ANIMATRIX 3D server listening on http://localhost:${port}`);
  });
}

start();
