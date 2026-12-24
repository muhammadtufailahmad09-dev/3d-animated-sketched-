import { FacialControls, VisemeEvent } from '../types/studio';

/**
 * Generates deterministic phoneme/viseme lip-sync events from a dialogue line.
 * Pure function so it runs offline on-device without needing a cloud call.
 */
export function generateVisemesFromText(
  text: string,
  startFrame: number,
  durationFrames: number
): VisemeEvent[] {
  const cleaned = text.trim().toLowerCase();
  if (!cleaned || durationFrames <= 0) {
    return [{ frame: startFrame, viseme: 'REST', intensity: 0 }];
  }

  const tokens: Array<{ viseme: VisemeEvent['viseme']; weight: number }> = [];
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === ' ' || ch === ',' || ch === '.' || ch === '!' || ch === '?') {
      tokens.push({ viseme: 'REST', weight: ch === ' ' ? 0.55 : 1.1 });
    } else if ('a'.includes(ch)) {
      tokens.push({ viseme: 'AA', weight: 1.0 });
    } else if ('ei'.includes(ch)) {
      tokens.push({ viseme: 'EE', weight: 0.9 });
    } else if ('ouw'.includes(ch)) {
      tokens.push({ viseme: 'OO', weight: 0.95 });
    } else if ('fv'.includes(ch)) {
      tokens.push({ viseme: 'FV', weight: 0.7 });
    } else if ('mbp'.includes(ch)) {
      tokens.push({ viseme: 'MBP', weight: 0.65 });
    } else if ('lstdnrkgzhjcyxq'.includes(ch)) {
      tokens.push({ viseme: 'LS', weight: 0.65 });
    }
  }

  if (tokens.length === 0) {
    return [{ frame: startFrame, viseme: 'REST', intensity: 0 }];
  }

  const totalWeight = tokens.reduce((sum, t) => sum + t.weight, 0);
  const events: VisemeEvent[] = [];
  let cursor = 0;
  let lastFrame = -1;

  for (const tok of tokens) {
    const frame = startFrame + Math.min(durationFrames - 1, Math.round((cursor / totalWeight) * durationFrames));
    cursor += tok.weight;
    if (frame !== lastFrame) {
      events.push({
        frame,
        viseme: tok.viseme,
        intensity: tok.viseme === 'REST' ? 0 : 0.78 + (events.length % 3) * 0.08,
      });
      lastFrame = frame;
    }
  }

  events.push({ frame: startFrame + durationFrames, viseme: 'REST', intensity: 0 });
  return events;
}

export function sampleVisemeFaceDelta(
  events: VisemeEvent[],
  frame: number
): Partial<FacialControls> | null {
  if (!events || events.length === 0) return null;
  if (frame < events[0].frame || frame > events[events.length - 1].frame) return null;

  let prev = events[0];
  let next = events[events.length - 1];
  for (let i = 0; i < events.length - 1; i++) {
    if (frame >= events[i].frame && frame <= events[i + 1].frame) {
      prev = events[i];
      next = events[i + 1];
      break;
    }
  }
  const span = Math.max(1, next.frame - prev.frame);
  const t = Math.max(0, Math.min(1, (frame - prev.frame) / span));

  const mapShape = (v: VisemeEvent['viseme'], k: number) => {
    switch (v) {
      case 'AA':
        return { jawOpen: 0.72 * k, mouthWidth: 0.12 * k, upperLip: 0.15 * k, lowerLip: -0.25 * k };
      case 'EE':
        return { jawOpen: 0.28 * k, mouthWidth: 0.58 * k, upperLip: 0.12 * k, lowerLip: -0.1 * k };
      case 'OO':
        return { jawOpen: 0.42 * k, mouthWidth: -0.58 * k, upperLip: 0.22 * k, lowerLip: 0.18 * k };
      case 'FV':
        return { jawOpen: 0.14 * k, mouthWidth: 0.1 * k, upperLip: 0.06 * k, lowerLip: 0.45 * k };
      case 'MBP':
        return { jawOpen: 0.02 * k, mouthWidth: -0.18 * k, upperLip: -0.2 * k, lowerLip: 0.2 * k };
      case 'LS':
        return { jawOpen: 0.34 * k, mouthWidth: 0.2 * k, upperLip: 0.05 * k, lowerLip: -0.12 * k };
      default:
        return { jawOpen: 0, mouthWidth: 0, upperLip: 0, lowerLip: 0 };
    }
  };

  const a = mapShape(prev.viseme, prev.intensity);
  const b = mapShape(next.viseme, next.intensity);
  return {
    jawOpen: a.jawOpen + (b.jawOpen - a.jawOpen) * t,
    mouthWidth: a.mouthWidth + (b.mouthWidth - a.mouthWidth) * t,
    upperLip: a.upperLip + (b.upperLip - a.upperLip) * t,
    lowerLip: a.lowerLip + (b.lowerLip - a.lowerLip) * t,
  };
}
