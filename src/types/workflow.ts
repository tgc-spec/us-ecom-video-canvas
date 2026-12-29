export type ProductCategory =
  | 'electronics'
  | 'audio'
  | 'kitchen'
  | 'home'
  | 'cleaning'
  | 'outdoor'
  | 'accessories'
  | 'pets'
  | 'beauty'
  | 'fashion'
  | 'food-beverage'
  | 'crafts-tools';

export interface ProductImage {
  id: string;
  filename: string;
  originalName: string;
  url: string;
  size: number;
  angleLabel: string;
}

export interface ProductAnalysis {
  productName: string;
  category: ProductCategory;
  categoryLabel: string;
  referenceFile: string;
  targetAudience: string;
  persona: string;
  subjectType: 'hands' | 'face' | 'pet';
  bgmConstraint: string;
  wowMoment: string;
  visualAnchors: string[];
  safetyCheck: {
    ipRisk: 'pass' | 'warning';
    logoRisk: 'pass' | 'warning';
    note: string;
  };
}

export interface ScriptSegment {
  timeRange: string;
  part: string;
  visual: string;
  sfx: string;
}

export interface PromptVariant {
  id: string;
  index: number;
  versionTag: string;
  narrativeVariant: string;
  hookType: string;
  hookLine: string;
  voiceover: string;
  bgmStyle: string;
  duration: number;
  aspectRatio: '9:16' | '16:9' | '1:1';
  model: 'seedance-2-5' | 'seedance-2-5-flash' | 'seedance-2-5-480p-draft';
  resolution: '480p' | '720p' | '1080p';
  segments: ScriptSegment[];
  userScript: string;
  internalPrompt: string;
  selected: boolean;
}

export type VideoJobStatus = 'idle' | 'queued' | 'rendering' | 'completed' | 'failed';

export interface VideoJob {
  id: string;
  variantId: string;
  versionTag: string;
  productName: string;
  model: string;
  resolution: string;
  duration: number;
  aspectRatio: string;
  status: VideoJobStatus;
  progress: number;
  stageText: string;
  thumbnailUrl?: string;
  internalPrompt: string;
  createdAt: string;
  completedAt?: string;
}

export type CanvasNodeType = 'product' | 'analyzer' | 'prompt' | 'video';

export interface CanvasNodePosition {
  x: number;
  y: number;
}

export interface SkillMeta {
  name: string;
  path: string;
  connected: boolean;
  categories: Array<{
    id: ProductCategory;
    label: string;
    refFile: string;
    recommendedNarrative: string;
    recommendedHook: string;
    bgmConstraint: string;
  }>;
  referenceFiles: string[];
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

export interface VisionApiConfig {
  provider: 'builtin' | 'openai-compatible';
  baseUrl: string;
  apiKey: string;
  model: string;
}

