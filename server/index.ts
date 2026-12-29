import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { getSkillMeta } from './skillEngine.ts';
import { runVisionDirectorAnalysis, type VisionApiConfig } from './visionDirector.ts';
import { testConnector, type UnifiedConnectorConfig } from './connectors.ts';
import { buildJianyingDraft, type JianyingExportPayload } from './jianyingExporter.ts';
import type { ProductCategory, ProductImage, VideoJob } from '../src/types/workflow.ts';

const app = express();
const PORT = 3001;
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.png';
    cb(null, `prod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024, files: 10 },
});

const jobs = new Map<string, VideoJob>();

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'us-ecom-video-canvas' });
});

app.get('/api/skill/info', (_req, res) => {
  res.json(getSkillMeta());
});

app.post('/api/connector/test', async (req, res) => {
  const result = await testConnector(req.body as UnifiedConnectorConfig);
  res.json(result);
});

app.post('/api/export/jianying', (req, res) => {
  const draft = buildJianyingDraft(req.body as JianyingExportPayload);
  res.json(draft);
});

app.post('/api/upload', upload.array('images', 10), (req, res) => {
  const files = (req.files as Express.Multer.File[]) || [];
  const angleLabels = ['45° 主视角', '正面实拍', '侧面细节', '尺寸/材质特写', '场景参考图'];
  const uploaded: ProductImage[] = files.map((file, idx) => ({
    id: `img-${Date.now()}-${idx}`,
    filename: file.filename,
    originalName: file.originalname,
    url: `/uploads/${file.filename}`,
    size: file.size,
    angleLabel: angleLabels[idx % angleLabels.length],
  }));
  res.json({ images: uploaded });
});

app.post('/api/analyze', async (req, res) => {
  const {
    productName = '',
    sellingPoints = '',
    category,
    images = [],
    batchCount = 4,
    duration = 15,
    aspectRatio = '9:16',
    model = 'seedance-2-5',
    visionConfig,
  } = req.body as {
    productName?: string;
    sellingPoints?: string;
    category?: ProductCategory;
    images?: ProductImage[];
    batchCount?: number;
    duration?: number;
    aspectRatio?: '9:16' | '16:9' | '1:1';
    model?: 'seedance-2-5' | 'seedance-2-5-flash' | 'seedance-2-5-480p-draft';
    visionConfig?: VisionApiConfig;
  };

  const result = await runVisionDirectorAnalysis({
    productName,
    sellingPoints,
    category,
    images,
    batchCount: Math.min(10, Math.max(1, Number(batchCount) || 4)),
    duration,
    aspectRatio,
    model,
    visionConfig,
  });

  res.json(result);
});

app.post('/api/videos/batch', (req, res) => {
  const { variants = [], productName = 'UGC Product', thumbnailUrl } = req.body as {
    variants: Array<{
      id: string;
      versionTag: string;
      model: string;
      resolution: string;
      duration: number;
      aspectRatio: string;
      internalPrompt: string;
    }>;
    productName?: string;
    thumbnailUrl?: string;
  };

  const limited = variants.slice(0, 10);
  const createdJobs: VideoJob[] = limited.map((v, idx) => {
    const job: VideoJob = {
      id: `job-${Date.now()}-${idx + 1}`,
      variantId: v.id,
      versionTag: v.versionTag,
      productName,
      model: v.model || 'seedance-2-5',
      resolution: v.resolution || '720p',
      duration: v.duration || 15,
      aspectRatio: v.aspectRatio || '9:16',
      status: 'queued',
      progress: 5,
      stageText: '已进入批量队列，等待 Seedance 2.5 调度…',
      thumbnailUrl,
      internalPrompt: v.internalPrompt,
      createdAt: new Date().toISOString(),
    };
    jobs.set(job.id, job);

    // Simulate realistic multi-stage batch rendering progress
    const delayOffset = idx * 450;
    setTimeout(() => {
      const current = jobs.get(job.id);
      if (!current) return;
      current.status = 'rendering';
      current.progress = 28;
      current.stageText = '正在对齐参考图多角度特征与首帧构图…';
    }, 800 + delayOffset);

    setTimeout(() => {
      const current = jobs.get(job.id);
      if (!current) return;
      current.status = 'rendering';
      current.progress = 64;
      current.stageText = '正在合成 UGC 分镜动作、口播与环境音效…';
    }, 2400 + delayOffset);

    setTimeout(() => {
      const current = jobs.get(job.id);
      if (!current) return;
      current.status = 'completed';
      current.progress = 100;
      current.stageText = '成片已就绪 · 可预览或导入时间线';
      current.completedAt = new Date().toISOString();
    }, 4400 + delayOffset);

    return job;
  });

  res.json({ jobs: createdJobs });
});

app.get('/api/videos/jobs', (_req, res) => {
  const all = Array.from(jobs.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  res.json({ jobs: all });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[us-ecom-video-canvas] API server listening on http://127.0.0.1:${PORT}`);
});
