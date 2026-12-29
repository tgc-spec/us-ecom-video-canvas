import fs from 'node:fs';
import path from 'node:path';
import type {
  ProductAnalysis,
  ProductCategory,
  ProductImage,
  PromptVariant,
} from '../src/types/workflow.ts';
import { analyzeAndGenerateVariants } from './skillEngine.ts';

export interface VisionApiConfig {
  provider?: 'builtin' | 'openai-compatible';
  baseUrl?: string;
  apiKey?: string;
  model?: string;
}

export interface DirectorArtDirection {
  visualStyle: string;
  lightingSetup: string;
  cameraLanguage: string;
  colorPalette: string[];
  pacingNote: string;
  conversionAngle: string;
  engineUsed: 'vision-llm' | 'builtin-director';
}

export interface DirectorAnalysisResponse {
  analysis: ProductAnalysis;
  artDirection: DirectorArtDirection;
  variants: PromptVariant[];
}

const CATEGORY_PALETTES: Record<ProductCategory, string[]> = {
  kitchen: ['#E8D5B7', '#2B3440', '#C47D3B', '#F4F6F8'],
  electronics: ['#1E293B', '#60A5FA', '#D9B86C', '#94A3B8'],
  audio: ['#18181B', '#F59E0B', '#38BDF8', '#E4E4E7'],
  home: ['#E7E2D8', '#8C7A6B', '#3B4252', '#D9B86C'],
  beauty: ['#F6E7E4', '#E6B8AF', '#D9B86C', '#2E293A'],
  fashion: ['#1F242D', '#C9B79C', '#E5E7EB', '#9CA3AF'],
  cleaning: ['#E0F2FE', '#0284C7', '#34D399', '#1E293B'],
  outdoor: ['#2D4739', '#D97706', '#E5D3B3', '#1C1917'],
  pets: ['#FDE68A', '#D97706', '#78716C', '#FEF3C7'],
  'food-beverage': ['#F59E0B', '#DC2626', '#FEF3C7', '#292524'],
  'crafts-tools': ['#374151', '#F59E0B', '#9CA3AF', '#111827'],
  accessories: ['#1E293B', '#D9B86C', '#64748B', '#F8FAFC'],
};

function buildDefaultArtDirection(analysis: ProductAnalysis): DirectorArtDirection {
  return {
    visualStyle: `US Native TikTok UGC · ${analysis.categoryLabel}`,
    lightingSetup: 'Natural 45° window key light + soft everyday room fill (non-studio authenticity)',
    cameraLanguage:
      analysis.subjectType === 'hands'
        ? 'Handheld phone POV + 45° macro hero close-up + snappy 1-shot transitions'
        : 'Eye-level handheld selfie/mirror framing + tight texture/result cut-in',
    colorPalette: CATEGORY_PALETTES[analysis.category] || CATEGORY_PALETTES.electronics,
    pacingNote: '0-3s 强情绪+物理动作抓停 → 静音/ASMR 铺垫 → Wow Moment 声画爆点',
    conversionAngle: `围绕「${analysis.wowMoment}」建立视觉信任锚点，避免硬广腔调`,
    engineUsed: 'builtin-director',
  };
}

function loadImageAsDataUrl(img: ProductImage): string | null {
  try {
    const filePath = path.resolve(process.cwd(), 'uploads', img.filename);
    if (!fs.existsSync(filePath)) return null;
    const buf = fs.readFileSync(filePath);
    const ext = path.extname(img.filename).toLowerCase().replace('.', '') || 'png';
    const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

export async function runVisionDirectorAnalysis(params: {
  productName: string;
  sellingPoints: string;
  category?: ProductCategory;
  images: ProductImage[];
  batchCount: number;
  duration?: number;
  aspectRatio?: '9:16' | '16:9' | '1:1';
  model?: 'seedance-2-5' | 'seedance-2-5-flash' | 'seedance-2-5-480p-draft';
  visionConfig?: VisionApiConfig;
}): Promise<DirectorAnalysisResponse> {
  // Always generate deterministic baseline from chatcut-ugc-ad-guide skill
  const baseline = analyzeAndGenerateVariants(params);
  const defaultArt = buildDefaultArtDirection(baseline.analysis);

  const cfg = params.visionConfig;
  if (!cfg || cfg.provider !== 'openai-compatible' || !cfg.apiKey?.trim()) {
    return {
      analysis: baseline.analysis,
      artDirection: defaultArt,
      variants: baseline.variants,
    };
  }

  // Call user-configured Vision & Design Director LLM (OpenAI-compatible / Gemini / OpenRouter)
  const baseUrl = (cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const visionModel = cfg.model?.trim() || 'gpt-4o-mini';

  const imageParts = params.images
    .slice(0, 4)
    .map(loadImageAsDataUrl)
    .filter((u): u is string => Boolean(u))
    .map((url) => ({ type: 'image_url', image_url: { url } }));

  const systemPrompt = `You are a Senior US E-Commerce Vision & Design Director AI specialized in TikTok Shop / Reels UGC ads following the chatcut-ugc-ad-guide skill.
Analyze the product images and info, then return STRICT JSON (no markdown fences) with this exact shape:
{
  "artDirection": {
    "visualStyle": "string",
    "lightingSetup": "string",
    "cameraLanguage": "string",
    "colorPalette": ["#HEX1", "#HEX2", "#HEX3", "#HEX4"],
    "pacingNote": "string",
    "conversionAngle": "string"
  },
  "variants": [
    {
      "versionTag": "V1 · ...",
      "hookType": "Pain Point | ASMR | Comparison | Test | Identity | Urgency",
      "hookLine": "short native US TikTok hook line",
      "voiceover": "under 60 words natural US spoken narration",
      "internalPrompt": "Authentic phone-shot UGC style. ... (with integer-second segments like (0-3s), (3-5s), (5-11s), (11-13s), (13-15s) and SFX cues, no on-screen text)"
    }
  ]
}
Generate exactly ${Math.min(10, Math.max(1, params.batchCount))} distinct variants.`;

  const userText = `Product Name: ${params.productName}
Selling Points: ${params.sellingPoints}
Detected Category: ${baseline.analysis.categoryLabel} (${baseline.analysis.referenceFile})
Target Duration: ${params.duration || 15}s, Aspect Ratio: ${params.aspectRatio || '9:16'}
BGM Rule: ${baseline.analysis.bgmConstraint}
Produce ${Math.min(10, Math.max(1, params.batchCount))} diverse high-converting US e-commerce UGC video prompts.`;

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: visionModel,
        temperature: 0.7,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [{ type: 'text', text: userText }, ...imageParts],
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Vision API HTTP ${response.status}`);
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = json.choices?.[0]?.message?.content || '';
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned) as {
      artDirection?: Partial<DirectorArtDirection>;
      variants?: Array<{
        versionTag?: string;
        hookType?: string;
        hookLine?: string;
        voiceover?: string;
        internalPrompt?: string;
      }>;
    };

    const mergedArt: DirectorArtDirection = {
      ...defaultArt,
      ...(parsed.artDirection || {}),
      colorPalette:
        Array.isArray(parsed.artDirection?.colorPalette) &&
        parsed.artDirection.colorPalette.length > 0
          ? parsed.artDirection.colorPalette.slice(0, 4)
          : defaultArt.colorPalette,
      engineUsed: 'vision-llm',
    };

    const mergedVariants: PromptVariant[] = baseline.variants.map((baseVar, idx) => {
      const llmVar = parsed.variants?.[idx];
      if (!llmVar) return baseVar;
      return {
        ...baseVar,
        versionTag: llmVar.versionTag || baseVar.versionTag,
        hookType: llmVar.hookType || baseVar.hookType,
        hookLine: llmVar.hookLine || baseVar.hookLine,
        voiceover: llmVar.voiceover || baseVar.voiceover,
        internalPrompt: llmVar.internalPrompt || baseVar.internalPrompt,
      };
    });

    return {
      analysis: baseline.analysis,
      artDirection: mergedArt,
      variants: mergedVariants,
    };
  } catch (err) {
    console.warn('[VisionDirector] Falling back to built-in director engine:', err);
    return {
      analysis: baseline.analysis,
      artDirection: defaultArt,
      variants: baseline.variants,
    };
  }
}
