import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Film,
  Grid,
  ImagePlus,
  Layers,
  Link2,
  Loader2,
  Maximize2,
  Palette,
  Play,
  Settings,
  ShieldCheck,
  Sparkles,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  DirectorArtDirection,
  ProductAnalysis,
  ProductCategory,
  ProductImage,
  PromptVariant,
  SkillMeta,
  VideoJob,
  VisionApiConfig,
} from './types/workflow.ts';

type ActiveView = 'canvas' | 'queue' | 'skill';

const SAMPLE_PRODUCTS = [
  {
    label: '便携制冰机 (厨房爆品)',
    productName: 'Countertop Nugget Ice Maker 34lbs/day',
    sellingPoints: '6-minute chewable pebble ice, one-touch self-cleaning, compact stainless steel body, quiet 43dB operation',
    category: 'kitchen' as ProductCategory,
  },
  {
    label: '磁吸快充线 (数码外设)',
    productName: '240W Braided Magnetic Fast-Charging Cable',
    sellingPoints: 'Auto-coiling magnetic tidy design, 240W PD fast charge, zinc alloy connector, zero desk clutter',
    category: 'electronics' as ProductCategory,
  },
  {
    label: '胶原蛋白精华 (美妆个护)',
    productName: 'Glass-Skin Collagen Peptide Serum 30ml',
    sellingPoints: 'Instant dewy absorption without stickiness, visible bounce in 10 seconds, fragrance-free sensitive skin formula',
    category: 'beauty' as ProductCategory,
  },
];

export default function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>('canvas');

  // Skill metadata from backend (reads real chatcut-ugc-ad-guide)
  const [skillMeta, setSkillMeta] = useState<SkillMeta | null>(null);

  // Product input state
  const [images, setImages] = useState<ProductImage[]>([]);
  const [productName, setProductName] = useState('Countertop Nugget Ice Maker 34lbs/day');
  const [sellingPoints, setSellingPoints] = useState(
    '6-minute chewable pebble ice, one-touch self-cleaning, compact stainless steel body'
  );
  const [category, setCategory] = useState<ProductCategory | 'auto'>('auto');
  const [batchCount, setBatchCount] = useState<number>(6);
  const [duration, setDuration] = useState<number>(15);
  const [model, setModel] = useState<'seedance-2-5' | 'seedance-2-5-flash' | 'seedance-2-5-480p-draft'>('seedance-2-5');

  // Analysis + Art Direction + Variants + Video Jobs
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<ProductAnalysis | null>(null);
  const [artDirection, setArtDirection] = useState<DirectorArtDirection | null>(null);
  const [variants, setVariants] = useState<PromptVariant[]>([]);
  const [jobs, setJobs] = useState<VideoJob[]>([]);
  const [submittingBatch, setSubmittingBatch] = useState(false);

  // Vision & Design Director AI Config (persisted in localStorage so anyone can use)
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [visionConfig, setVisionConfig] = useState<VisionApiConfig>(() => {
    try {
      const saved = localStorage.getItem('arche_vision_director_cfg');
      if (saved) return JSON.parse(saved) as VisionApiConfig;
    } catch {
      // ignore
    }
    return {
      provider: 'builtin',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o-mini',
    };
  });

  const saveVisionConfig = (next: VisionApiConfig) => {
    setVisionConfig(next);
    try {
      localStorage.setItem('arche_vision_director_cfg', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  // Canvas interaction state
  const [pan, setPan] = useState({ x: 40, y: 92 });
  const [zoom, setZoom] = useState(0.88);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const [showGrid, setShowGrid] = useState(true);
  const [showEdges, setShowEdges] = useState(true);

  // Selection & Inspector
  const [selectedNodeId, setSelectedNodeId] = useState<string>('product');
  const [inspectorTab, setInspectorTab] = useState<'internal' | 'user' | 'shots'>('internal');
  const [inspectorOpen, setInspectorOpen] = useState(true);

  // Drag & drop + toast
  const [globalDragging, setGlobalDragging] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2800);
  }, []);

  // Load skill metadata on mount
  useEffect(() => {
    fetch('/api/skill/info')
      .then((r) => r.json())
      .then((data: SkillMeta) => setSkillMeta(data))
      .catch(() => {});
  }, []);

  // Poll video jobs while any job is queued/rendering
  useEffect(() => {
    const hasActive = jobs.some((j) => j.status === 'queued' || j.status === 'rendering');
    if (!hasActive) return;
    const timer = setInterval(() => {
      fetch('/api/videos/jobs')
        .then((r) => r.json())
        .then((data: { jobs: VideoJob[] }) => setJobs(data.jobs))
        .catch(() => {});
    }, 900);
    return () => clearInterval(timer);
  }, [jobs]);

  // Upload images handler
  const handleUploadFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) {
        showToast('请拖入图片文件（PNG / JPG / WEBP）');
        return;
      }
      const formData = new FormData();
      files.slice(0, 10).forEach((f) => formData.append('images', f));
      try {
        const res = await fetch('/api/upload', { method: 'POST', body: formData });
        const data = (await res.json()) as { images: ProductImage[] };
        setImages((prev) => [...prev, ...data.images].slice(0, 8));
        setSelectedNodeId('product');
        showToast(`已拖入 ${data.images.length} 张产品参考图`);
      } catch {
        showToast('图片上传失败，请检查后端服务');
      }
    },
    [showToast]
  );

  // Global drag-and-drop listeners
  useEffect(() => {
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer?.types.includes('Files')) {
        setGlobalDragging(true);
      }
    };
    const onDragLeave = (e: DragEvent) => {
      if (e.relatedTarget === null) setGlobalDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      setGlobalDragging(false);
      if (e.dataTransfer?.files?.length) {
        handleUploadFiles(e.dataTransfer.files);
      }
    };
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleUploadFiles]);

  // Run US e-commerce Vision & Design Director AI analysis & generate 1-10 variants
  const handleAnalyze = async () => {
    setAnalyzing(true);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName,
          sellingPoints,
          category: category === 'auto' ? undefined : category,
          images,
          batchCount,
          duration,
          aspectRatio: '9:16',
          model,
          visionConfig,
        }),
      });
      const data = (await res.json()) as {
        analysis: ProductAnalysis;
        artDirection?: DirectorArtDirection;
        variants: PromptVariant[];
      };
      setAnalysis(data.analysis);
      setArtDirection(data.artDirection || null);
      setVariants(data.variants);
      if (data.variants[0]) {
        setSelectedNodeId(data.variants[0].id);
        setInspectorOpen(true);
      }
      const engineLabel =
        data.artDirection?.engineUsed === 'vision-llm' ? '视觉大模型总监' : '内置美区电商总监引擎';
      showToast(`已通过「${engineLabel}」生成 ${data.variants.length} 版可见提示词`);
    } catch {
      showToast('分析失败，请重试');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleExportPrompts = () => {
    if (variants.length === 0) {
      showToast('请先生成提示词再导出');
      return;
    }
    const payload = {
      exportedAt: new Date().toISOString(),
      skill: 'chatcut-ugc-ad-guide',
      productName,
      analysis,
      artDirection,
      variants,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `us-ecom-prompts-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${variants.length} 版提示词 JSON`);
  };

  // Batch generate videos (up to 10)
  const selectedVariants = useMemo(() => variants.filter((v) => v.selected), [variants]);

  const handleBatchGenerate = async (targetVariants?: PromptVariant[]) => {
    const list = (targetVariants || selectedVariants).slice(0, 10);
    if (list.length === 0) {
      showToast('请先生成并勾选至少 1 个提示词版本');
      return;
    }
    setSubmittingBatch(true);
    try {
      const res = await fetch('/api/videos/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variants: list,
          productName: analysis?.productName || productName,
          thumbnailUrl: images[0]?.url,
        }),
      });
      const data = (await res.json()) as { jobs: VideoJob[] };
      setJobs((prev) => [...data.jobs, ...prev]);
      showToast(`已提交 ${data.jobs.length} 条视频批量生成任务`);
    } catch {
      showToast('批量提交失败');
    } finally {
      setSubmittingBatch(false);
    }
  };

  // Update variant prompt inline
  const updateVariant = (id: string, patch: Partial<PromptVariant>) => {
    setVariants((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  };

  // Canvas pan handlers
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.canvas-node, .top-floating-bar, .bottom-left-controls, .inspector-panel')) {
      return;
    }
    setIsPanning(true);
    panStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setPan({
      x: panStartRef.current.panX + (e.clientX - panStartRef.current.x),
      y: panStartRef.current.panY + (e.clientY - panStartRef.current.y),
    });
  };

  const handleCanvasMouseUp = () => setIsPanning(false);

  const handleWheel = (e: React.WheelEvent) => {
    if ((e.target as HTMLElement).closest('.inspector-panel, .textarea, .page-scroll')) return;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.06 : 0.06;
      setZoom((z) => Math.min(1.4, Math.max(0.45, Number((z + delta).toFixed(2)))));
    }
  };

  // Compute node coordinates for clean ARCHE-style horizontal flow
  const PRODUCT_POS = { x: 40, y: 120, w: 300, h: 430 };
  const ANALYZER_POS = { x: 410, y: 140, w: 300, h: 360 };
  const PROMPT_START_X = 790;
  const PROMPT_W = 280;
  const PROMPT_H = 158;
  const PROMPT_GAP_Y = 20;

  const promptPositions = useMemo(() => {
    return variants.map((v, i) => {
      const col = Math.floor(i / 5);
      const row = i % 5;
      return {
        id: v.id,
        x: PROMPT_START_X + col * (PROMPT_W + 44),
        y: 30 + row * (PROMPT_H + PROMPT_GAP_Y),
        w: PROMPT_W,
        h: PROMPT_H,
      };
    });
  }, [variants]);

  const selectedVariant = useMemo(
    () => variants.find((v) => v.id === selectedNodeId) || null,
    [variants, selectedNodeId]
  );

  const getJobForVariant = (variantId: string) =>
    jobs.find((j) => j.variantId === variantId);

  // Helper for smooth cubic Bezier SVG path
  const bezier = (x1: number, y1: number, x2: number, y2: number) => {
    const cx = (x1 + x2) / 2;
    return `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
  };

  return (
    <div className="app-shell">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          if (e.target.files) handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Left Sidebar (ARCHE Style) */}
      <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
        <div className="brand-row">
          <div className="brand-left">
            <div className="brand-badge">A</div>
            {!sidebarCollapsed && (
              <div>
                <div className="brand-title">ARCHE 灵栖</div>
                <div className="brand-sub">美区电商批量视频中枢</div>
              </div>
            )}
          </div>
          <button
            className="icon-btn"
            onClick={() => setSidebarCollapsed((c) => !c)}
            title={sidebarCollapsed ? '展开侧边栏' : '收起侧边栏'}
          >
            {sidebarCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        </div>

        <nav className="nav-list">
          <button
            className={`nav-item ${activeView === 'canvas' ? 'active' : ''}`}
            onClick={() => setActiveView('canvas')}
          >
            <Layers size={16} />
            {!sidebarCollapsed && <span>智能画布 (批量10条)</span>}
          </button>
          <button
            className={`nav-item ${activeView === 'queue' ? 'active' : ''}`}
            onClick={() => setActiveView('queue')}
          >
            <Film size={16} />
            {!sidebarCollapsed && (
              <span>
                批量生产队列 {jobs.length > 0 ? `(${jobs.length})` : ''}
              </span>
            )}
          </button>
          <button
            className={`nav-item ${activeView === 'skill' ? 'active' : ''}`}
            onClick={() => setActiveView('skill')}
          >
            <BookOpen size={16} />
            {!sidebarCollapsed && <span>美区电商 Skill 规则</span>}
          </button>
        </nav>

        {!sidebarCollapsed && (
          <>
            <div className="sidebar-section">
              <div className="sidebar-section-title">
                <span>已对接 Skill</span>
                <span className="skill-pill">
                  <CheckCircle2 size={11} />
                  已连接
                </span>
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                {skillMeta?.name || 'chatcut-ugc-ad-guide'}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                {skillMeta?.referenceFiles?.length || 12} 个类目脚本参考 · Seedance 2.5
              </div>
            </div>

            <div className="sidebar-section">
              <div className="sidebar-section-title">
                <span>快速测试美区爆品</span>
              </div>
              {SAMPLE_PRODUCTS.map((sample) => (
                <button
                  key={sample.productName}
                  className="preset-btn"
                  onClick={() => {
                    setProductName(sample.productName);
                    setSellingPoints(sample.sellingPoints);
                    setCategory(sample.category);
                    setActiveView('canvas');
                    setSelectedNodeId('product');
                    showToast(`已载入示例：${sample.label}`);
                  }}
                >
                  <Sparkles size={13} color="var(--gold)" />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {sample.label}
                  </span>
                </button>
              ))}
            </div>

            <div className="sidebar-footer">
              <span>单批上限: 10 条</span>
              <span className="mono">9:16 UGC</span>
            </div>
          </>
        )}
      </aside>

      {/* Main Content */}
      <main className="workspace-main">
        {activeView === 'canvas' && (
          <>
            {/* Top-Left Floating Capsule Toolbar */}
            <div className="top-floating-bar">
              <div className="capsule">
                <span style={{ fontSize: 12, fontWeight: 600, padding: '0 6px' }}>
                  美区电商 UGC 批量画布
                </span>
                <div className="capsule-divider" />
                <button
                  className="pill-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} />
                  拖入/上传产品图
                </button>
                <button
                  className="pill-btn outline"
                  onClick={handleAnalyze}
                  disabled={analyzing}
                >
                  {analyzing ? <Loader2 size={14} className="spin" /> : <Wand2 size={14} />}
                  自动分析生成 ({batchCount}版)
                </button>
                <button
                  className="pill-btn gold"
                  onClick={() => handleBatchGenerate()}
                  disabled={submittingBatch || selectedVariants.length === 0}
                >
                  <Play size={13} fill="currentColor" />
                  批量生成视频 ({selectedVariants.length}/10)
                </button>
                <button
                  className="pill-btn"
                  onClick={handleExportPrompts}
                  title="导出全部提示词为 JSON"
                >
                  <Download size={13} />
                  导出 JSON
                </button>
              </div>
            </div>

            {/* Top-Right Status & Vision Director API Config */}
            <div className="top-right-status" style={{ display: 'flex', gap: 8 }}>
              <div className="capsule" style={{ padding: '6px 12px' }}>
                <ShieldCheck size={14} color="var(--emerald)" />
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Skill: <strong style={{ color: 'var(--text-primary)' }}>chatcut-ugc-ad-guide</strong>
                </span>
              </div>
              <button
                className="capsule pill-btn outline"
                style={{ padding: '6px 12px' }}
                onClick={() => setSettingsOpen(true)}
              >
                <Settings size={13} />
                {visionConfig.provider === 'openai-compatible' && visionConfig.apiKey
                  ? `视觉总监 API (${visionConfig.model})`
                  : '视觉总监 API 配置'}
              </button>
            </div>

            {/* Bottom-Left Canvas Controls */}
            <div className="bottom-left-controls">
              <div className="capsule">
                <button
                  className="icon-btn"
                  title="显示/隐藏点阵"
                  onClick={() => setShowGrid((g) => !g)}
                  style={{ color: showGrid ? 'var(--gold-bright)' : undefined }}
                >
                  <Grid size={14} />
                </button>
                <button
                  className="icon-btn"
                  title="显示/隐藏连线"
                  onClick={() => setShowEdges((e) => !e)}
                  style={{ color: showEdges ? 'var(--blue-select)' : undefined }}
                >
                  <Link2 size={14} />
                </button>
                <div className="capsule-divider" />
                <button
                  className="icon-btn"
                  onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
                >
                  <ZoomOut size={14} />
                </button>
                <span className="mono" style={{ fontSize: 11, color: 'var(--text-secondary)', minWidth: 38, textAlign: 'center' }}>
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  className="icon-btn"
                  onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  className="icon-btn"
                  title="重置视图"
                  onClick={() => {
                    setPan({ x: 40, y: 92 });
                    setZoom(0.88);
                  }}
                >
                  <Maximize2 size={13} />
                </button>
              </div>
            </div>

            {/* Infinite Dot-Grid Canvas */}
            <div
              className={`canvas-viewport ${showGrid ? 'dot-grid' : ''} ${isPanning ? 'panning' : ''}`}
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              onMouseLeave={handleCanvasMouseUp}
              onWheel={handleWheel}
            >
              <div
                className="canvas-stage"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                }}
              >
                {/* SVG Bezier Connectors */}
                {showEdges && (
                  <svg className="edges-layer">
                    {/* Product -> Analyzer */}
                    <path
                      d={bezier(
                        PRODUCT_POS.x + PRODUCT_POS.w,
                        PRODUCT_POS.y + 180,
                        ANALYZER_POS.x,
                        ANALYZER_POS.y + 160
                      )}
                      fill="none"
                      stroke="var(--blue-line)"
                      strokeWidth="2"
                    />
                    {/* Analyzer -> Each Prompt Variant */}
                    {promptPositions.map((pos) => (
                      <path
                        key={`edge-${pos.id}`}
                        d={bezier(
                          ANALYZER_POS.x + ANALYZER_POS.w,
                          ANALYZER_POS.y + 160,
                          pos.x,
                          pos.y + pos.h / 2
                        )}
                        fill="none"
                        stroke={
                          selectedNodeId === pos.id ? '#ebd08c' : 'var(--blue-line)'
                        }
                        strokeWidth={selectedNodeId === pos.id ? '2.4' : '1.7'}
                      />
                    ))}
                  </svg>
                )}

                {/* NODE 1: Product Input Node (Drag & Drop Images) */}
                <div
                  className={`canvas-node ${selectedNodeId === 'product' ? 'selected' : ''}`}
                  style={{ left: PRODUCT_POS.x, top: PRODUCT_POS.y, width: PRODUCT_POS.w }}
                  onClick={() => {
                    setSelectedNodeId('product');
                    setInspectorOpen(true);
                  }}
                >
                  <div className="node-header-external">
                    <span className="node-label">
                      <ImagePlus size={13} color="var(--gold)" />
                      01 · 产品素材节点 (可拖拽图片)
                    </span>
                    <span className="badge-chip gold">{images.length} 张图</span>
                  </div>
                  <div className="node-card">
                    <div className="node-port right" />
                    <div
                      className="dropzone"
                      onClick={(e) => {
                        e.stopPropagation();
                        fileInputRef.current?.click();
                      }}
                    >
                      <Upload size={18} color="var(--gold-bright)" style={{ marginBottom: 4 }} />
                      <div style={{ fontSize: 12, fontWeight: 600 }}>
                        拖拽产品图到此处或画布任意位置
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        建议 1-4 张多角度实拍图 (45° / 正面 / 细节)
                      </div>
                    </div>

                    {images.length > 0 && (
                      <div className="thumb-grid">
                        {images.slice(0, 4).map((img) => (
                          <div key={img.id} className="thumb-item">
                            <img src={img.url} alt={img.originalName} />
                            <span className="thumb-badge">{img.angleLabel}</span>
                            <button
                              className="thumb-remove"
                              onClick={(e) => {
                                e.stopPropagation();
                                setImages((prev) => prev.filter((i) => i.id !== img.id));
                              }}
                            >
                              <X size={11} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <label className="field-label">产品名称 (英文/中文)</label>
                    <input
                      className="input"
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      placeholder="例如: Countertop Nugget Ice Maker"
                    />

                    <label className="field-label">核心卖点 / 规格参数</label>
                    <textarea
                      className="textarea"
                      rows={2}
                      value={sellingPoints}
                      onChange={(e) => setSellingPoints(e.target.value)}
                      placeholder="例如: 6分钟出冰、一键自清洁、尺寸材质..."
                    />

                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                      <div style={{ flex: 1 }}>
                        <label className="field-label" style={{ marginTop: 0 }}>
                          批量版本数 (1-10)
                        </label>
                        <input
                          type="range"
                          min={1}
                          max={10}
                          value={batchCount}
                          onChange={(e) => setBatchCount(Number(e.target.value))}
                          style={{ width: '100%', accentColor: '#d9b86c' }}
                        />
                        <div style={{ fontSize: 11, color: 'var(--gold-bright)', textAlign: 'right' }}>
                          同时生成 {batchCount} 条
                        </div>
                      </div>
                      <div style={{ width: 92 }}>
                        <label className="field-label" style={{ marginTop: 0 }}>
                          时长
                        </label>
                        <select
                          className="select"
                          value={duration}
                          onChange={(e) => setDuration(Number(e.target.value))}
                        >
                          <option value={15}>15s (默认)</option>
                          <option value={30}>30s</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                {/* NODE 2: US E-Commerce Skill Analyzer Node */}
                <div
                  className={`canvas-node ${selectedNodeId === 'analyzer' ? 'selected' : ''}`}
                  style={{ left: ANALYZER_POS.x, top: ANALYZER_POS.y, width: ANALYZER_POS.w }}
                  onClick={() => {
                    setSelectedNodeId('analyzer');
                    setInspectorOpen(true);
                  }}
                >
                  <div className="node-header-external">
                    <span className="node-label">
                      <Sparkles size={13} color="var(--gold)" />
                      02 · 美区电商 Skill 自动分析
                    </span>
                    <span className="badge-chip blue">UGC 引擎</span>
                  </div>
                  <div className="node-card">
                    <div className="node-port left" />
                    <div className="node-port right" />

                    <label className="field-label" style={{ marginTop: 0 }}>
                      类目匹配 (支持自动识别)
                    </label>
                    <select
                      className="select"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ProductCategory | 'auto')}
                    >
                      <option value="auto">✦ 自动识别类目</option>
                      {skillMeta?.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label} ({c.refFile})
                        </option>
                      ))}
                    </select>

                    {analysis ? (
                      <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          <span className="badge-chip gold">{analysis.categoryLabel}</span>
                          <span className="badge-chip">{analysis.referenceFile}</span>
                          <span className="badge-chip green">IP/Logo 初检通过</span>
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                          <strong style={{ color: 'var(--text-primary)' }}>目标人设：</strong>
                          {analysis.persona}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                          <strong style={{ color: 'var(--text-primary)' }}>Wow Moment：</strong>
                          {analysis.wowMoment}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                          <strong style={{ color: 'var(--text-primary)' }}>BGM 规则：</strong>
                          {analysis.bgmConstraint}
                        </div>
                        {artDirection && (
                          <div
                            style={{
                              marginTop: 4,
                              padding: 9,
                              borderRadius: 10,
                              background: 'var(--bg-inset)',
                              border: '1px solid var(--gold-dim)',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, fontWeight: 600, color: 'var(--gold-bright)' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                <Palette size={12} /> 视觉与设计总监指导
                              </span>
                              <span className="mono" style={{ fontSize: 10 }}>
                                {artDirection.engineUsed === 'vision-llm' ? 'Vision LLM' : 'Built-in'}
                              </span>
                            </div>
                            <div className="swatch-row">
                              {artDirection.colorPalette.map((hex) => (
                                <span
                                  key={hex}
                                  className="swatch-dot"
                                  style={{ background: hex }}
                                  title={hex}
                                />
                              ))}
                              <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 4 }}>
                                推荐主色调
                              </span>
                            </div>
                            <div style={{ fontSize: 10.5, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.45 }}>
                              <div><strong>布光：</strong>{artDirection.lightingSetup}</div>
                              <div style={{ marginTop: 2 }}><strong>镜头：</strong>{artDirection.cameraLanguage}</div>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div
                        style={{
                          marginTop: 12,
                          padding: 12,
                          borderRadius: 10,
                          background: 'var(--bg-inset)',
                          fontSize: 12,
                          color: 'var(--text-muted)',
                          lineHeight: 1.6,
                        }}
                      >
                        点击下方按钮，调用 <span className="mono">chatcut-ugc-ad-guide</span> 自动分析产品图与卖点，并生成最多 10 个不同爆款角度的可见提示词。
                      </div>
                    )}

                    <button
                      className="pill-btn gold"
                      style={{ width: '100%', justifyContent: 'center', marginTop: 14, padding: '9px 12px' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAnalyze();
                      }}
                      disabled={analyzing}
                    >
                      {analyzing ? <Loader2 size={14} /> : <Wand2 size={14} />}
                      {analysis ? `重新分析并生成 ${batchCount} 版` : `一键自动分析 (${batchCount} 版)`}
                    </button>
                  </div>
                </div>

                {/* NODE 3..12: Prompt Variant Nodes (1 to 10 visible prompt cards) */}
                {variants.map((variant, idx) => {
                  const pos = promptPositions[idx];
                  const job = getJobForVariant(variant.id);
                  const isSelected = selectedNodeId === variant.id;
                  return (
                    <div
                      key={variant.id}
                      className={`canvas-node ${isSelected ? 'selected' : ''}`}
                      style={{ left: pos.x, top: pos.y, width: pos.w }}
                      onClick={() => {
                        setSelectedNodeId(variant.id);
                        setInspectorOpen(true);
                      }}
                    >
                      <div className="node-header-external">
                        <span className="node-label">
                          <input
                            type="checkbox"
                            checked={variant.selected}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              updateVariant(variant.id, { selected: e.target.checked })
                            }
                            style={{ accentColor: '#d9b86c', cursor: 'pointer' }}
                          />
                          {variant.versionTag}
                        </span>
                        <span className="badge-chip">{variant.hookType}</span>
                      </div>
                      <div className="node-card" style={{ padding: 12 }}>
                        <div className="node-port left" />
                        <div
                          style={{
                            fontSize: 11,
                            color: 'var(--gold-bright)',
                            fontWeight: 600,
                            marginBottom: 4,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          Hook: {variant.hookLine}
                        </div>
                        <div
                          className="mono"
                          style={{
                            fontSize: 10.5,
                            color: 'var(--text-secondary)',
                            lineHeight: 1.45,
                            display: '-webkit-box',
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {variant.internalPrompt}
                        </div>

                        {job ? (
                          <div style={{ marginTop: 10 }}>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: 10.5,
                                marginBottom: 4,
                                color:
                                  job.status === 'completed'
                                    ? 'var(--emerald)'
                                    : 'var(--gold-bright)',
                              }}
                            >
                              <span>{job.stageText}</span>
                              <span className="mono">{job.progress}%</span>
                            </div>
                            <div className="progress-track">
                              <div
                                className="progress-fill"
                                style={{ width: `${job.progress}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <div
                            style={{
                              marginTop: 8,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              fontSize: 10.5,
                              color: 'var(--text-muted)',
                            }}
                          >
                            <span>{variant.model} · {variant.duration}s · {variant.aspectRatio}</span>
                            <span style={{ color: 'var(--blue-select)' }}>点击查看/编辑提示词 →</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Floating Inspector Panel (ARCHE Gold Border) */}
            {inspectorOpen && selectedVariant && (
              <aside className="inspector-panel">
                <div className="inspector-header">
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--gold-bright)' }}>
                      {selectedVariant.versionTag}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      {selectedVariant.narrativeVariant}
                    </div>
                  </div>
                  <button
                    className="icon-btn"
                    onClick={() => setInspectorOpen(false)}
                    title="收起检查器"
                  >
                    <X size={14} />
                  </button>
                </div>

                <div className="inspector-body">
                  {/* @ Reference Chip (ARCHE style) */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                    <span className="badge-chip blue">
                      @ 产品素材 ({images.length} 张参考图)
                    </span>
                    <span className="badge-chip gold">
                      @ {analysis?.referenceFile || 'chatcut-ugc-ad-guide'}
                    </span>
                  </div>

                  {/* Prompt View Tabs */}
                  <div className="tab-row">
                    <button
                      className={`tab-btn ${inspectorTab === 'internal' ? 'active' : ''}`}
                      onClick={() => setInspectorTab('internal')}
                    >
                      模型提示词 (可见/可改)
                    </button>
                    <button
                      className={`tab-btn ${inspectorTab === 'user' ? 'active' : ''}`}
                      onClick={() => setInspectorTab('user')}
                    >
                      人话脚本
                    </button>
                    <button
                      className={`tab-btn ${inspectorTab === 'shots' ? 'active' : ''}`}
                      onClick={() => setInspectorTab('shots')}
                    >
                      分镜音效
                    </button>
                  </div>

                  {inspectorTab === 'internal' && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          直接发送给 Seedance 2.5 的完整英文 Prompt：
                        </span>
                        <button
                          className="pill-btn"
                          style={{ padding: '3px 8px', fontSize: 11 }}
                          onClick={() => {
                            navigator.clipboard?.writeText(selectedVariant.internalPrompt);
                            showToast('已复制模型提示词');
                          }}
                        >
                          <Copy size={11} />
                          复制
                        </button>
                      </div>
                      <textarea
                        className="textarea mono"
                        rows={11}
                        value={selectedVariant.internalPrompt}
                        onChange={(e) =>
                          updateVariant(selectedVariant.id, { internalPrompt: e.target.value })
                        }
                      />
                    </>
                  )}

                  {inspectorTab === 'user' && (
                    <textarea
                      className="textarea"
                      rows={12}
                      value={selectedVariant.userScript}
                      onChange={(e) =>
                        updateVariant(selectedVariant.id, { userScript: e.target.value })
                      }
                    />
                  )}

                  {inspectorTab === 'shots' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {selectedVariant.segments.map((seg, i) => (
                        <div
                          key={i}
                          style={{
                            padding: 10,
                            borderRadius: 10,
                            background: 'var(--bg-inset)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <strong style={{ fontSize: 12, color: 'var(--gold-bright)' }}>
                              {seg.part}
                            </strong>
                            <span className="mono" style={{ fontSize: 11, color: 'var(--blue-select)' }}>
                              {seg.timeRange}
                            </span>
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-primary)', lineHeight: 1.5 }}>
                            {seg.visual}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                            SFX: {seg.sfx}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Model & Output Settings */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
                    <div>
                      <label className="field-label" style={{ marginTop: 0 }}>视频模型</label>
                      <select
                        className="select"
                        value={selectedVariant.model}
                        onChange={(e) =>
                          updateVariant(selectedVariant.id, {
                            model: e.target.value as PromptVariant['model'],
                          })
                        }
                      >
                        <option value="seedance-2-5">Seedance 2.5 (推荐)</option>
                        <option value="seedance-2-5-flash">Seedance 2.5 Flash</option>
                        <option value="seedance-2-5-480p-draft">480p 快速草稿</option>
                      </select>
                    </div>
                    <div>
                      <label className="field-label" style={{ marginTop: 0 }}>画幅比例</label>
                      <select
                        className="select"
                        value={selectedVariant.aspectRatio}
                        onChange={(e) =>
                          updateVariant(selectedVariant.id, {
                            aspectRatio: e.target.value as PromptVariant['aspectRatio'],
                          })
                        }
                      >
                        <option value="9:16">9:16 (TikTok 竖屏)</option>
                        <option value="16:9">16:9 (横屏)</option>
                        <option value="1:1">1:1 (方形)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="inspector-footer">
                  <button
                    className="pill-btn outline"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => handleBatchGenerate([selectedVariant])}
                  >
                    <Play size={13} />
                    单条生成
                  </button>
                  <button
                    className="pill-btn gold"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => handleBatchGenerate()}
                  >
                    <Film size={13} />
                    批量生成 ({selectedVariants.length}条)
                  </button>
                </div>
              </aside>
            )}
          </>
        )}

        {/* Batch Queue View */}
        {activeView === 'queue' && (
          <div className="page-scroll">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h1 style={{ fontSize: 20, fontWeight: 700 }}>批量视频生产队列</h1>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                  支持单批最多 10 条美区电商 UGC 视频并行渲染与提示词溯源
                </p>
              </div>
              <button className="pill-btn gold" onClick={() => setActiveView('canvas')}>
                返回智能画布
              </button>
            </div>

            {jobs.length === 0 ? (
              <div
                style={{
                  marginTop: 40,
                  padding: 40,
                  borderRadius: 18,
                  border: '1px dashed var(--border-strong)',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                }}
              >
                暂无生成任务。请在「智能画布」中拖入产品图、自动分析生成提示词后点击「批量生成视频」。
              </div>
            ) : (
              <div className="grid-cards">
                {jobs.map((job) => (
                  <div key={job.id} className="node-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <strong style={{ fontSize: 13, color: 'var(--gold-bright)' }}>
                        {job.versionTag}
                      </strong>
                      <span className={`badge-chip ${job.status === 'completed' ? 'green' : 'blue'}`}>
                        {job.status === 'completed' ? '已完成' : `${job.progress}%`}
                      </span>
                    </div>
                    {job.thumbnailUrl && (
                      <div
                        style={{
                          height: 150,
                          borderRadius: 10,
                          overflow: 'hidden',
                          marginBottom: 10,
                          background: '#0a0c12',
                        }}
                      >
                        <img
                          src={job.thumbnailUrl}
                          alt={job.productName}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      </div>
                    )}
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                      {job.stageText}
                    </div>
                    <div className="progress-track" style={{ marginBottom: 10 }}>
                      <div className="progress-fill" style={{ width: `${job.progress}%` }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)' }}>
                      <span className="mono">{job.model} · {job.resolution}</span>
                      <span>{job.duration}s · {job.aspectRatio}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Skill Rules View */}
        {activeView === 'skill' && (
          <div className="page-scroll">
            <h1 style={{ fontSize: 20, fontWeight: 700 }}>
              已对接美区电商 Skill · <span className="mono" style={{ color: 'var(--gold-bright)' }}>chatcut-ugc-ad-guide</span>
            </h1>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
              后端直接读取你的本地 Skill 仓库规则与 12 类目脚本矩阵，自动决定叙事结构、Hook 类型、Wow Moment 与 BGM 约束。
            </p>
            <div className="grid-cards">
              {skillMeta?.categories.map((cat) => (
                <div key={cat.id} className="node-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <strong style={{ fontSize: 13, color: 'var(--gold-bright)' }}>{cat.label}</strong>
                    <span className="badge-chip mono">{cat.refFile}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                    <div><strong>推荐叙事：</strong>{cat.recommendedNarrative}</div>
                    <div><strong>推荐 Hook：</strong>{cat.recommendedHook}</div>
                    <div><strong>BGM 约束：</strong>{cat.bgmConstraint}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Global Drag-and-Drop Overlay */}
      {globalDragging && (
        <div className="global-drop-overlay">
          <div className="global-drop-box">
            <Upload size={36} color="var(--gold-bright)" style={{ marginBottom: 12 }} />
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>
              松开鼠标，立即将产品图放入美区电商画布
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
              支持同时拖入多张产品图（45° / 正面 / 细节图）
            </div>
          </div>
        </div>
      )}

      {/* Vision & Design Director AI Settings Modal */}
      {settingsOpen && (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--gold-bright)' }}>
                  视觉与设计总监 AI 引擎配置
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  所有用户均可免 Key 直接使用内置引擎，或接入任意视觉大模型 API
                </div>
              </div>
              <button className="icon-btn" onClick={() => setSettingsOpen(false)}>
                <X size={14} />
              </button>
            </div>

            <label className="field-label">分析引擎模式</label>
            <select
              className="select"
              value={visionConfig.provider}
              onChange={(e) =>
                saveVisionConfig({
                  ...visionConfig,
                  provider: e.target.value as VisionApiConfig['provider'],
                })
              }
            >
              <option value="builtin">✦ 内置美区电商视觉总监引擎（开箱即用，对接 chatcut-ugc-ad-guide）</option>
              <option value="openai-compatible">⚡ 自定义视觉大模型 API（OpenAI / Gemini / OpenRouter 兼容）</option>
            </select>

            {visionConfig.provider === 'openai-compatible' && (
              <>
                <label className="field-label">API Base URL</label>
                <input
                  className="input mono"
                  value={visionConfig.baseUrl}
                  onChange={(e) => saveVisionConfig({ ...visionConfig, baseUrl: e.target.value })}
                  placeholder="https://api.openai.com/v1 或 https://openrouter.ai/api/v1"
                />
                <label className="field-label">API Key（仅保存在本地浏览器，不落盘）</label>
                <input
                  className="input mono"
                  type="password"
                  value={visionConfig.apiKey}
                  onChange={(e) => saveVisionConfig({ ...visionConfig, apiKey: e.target.value })}
                  placeholder="sk-..."
                />
                <label className="field-label">视觉模型名称</label>
                <input
                  className="input mono"
                  value={visionConfig.model}
                  onChange={(e) => saveVisionConfig({ ...visionConfig, model: e.target.value })}
                  placeholder="gpt-4o / gpt-4o-mini / google/gemini-2.5-flash"
                />
              </>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
              <button className="pill-btn" onClick={() => setSettingsOpen(false)}>
                关闭
              </button>
              <button
                className="pill-btn gold"
                onClick={() => {
                  setSettingsOpen(false);
                  showToast('已保存视觉与设计总监 AI 引擎配置');
                }}
              >
                保存并生效
              </button>
            </div>
          </div>
        </div>
      )}

      {/* High-contrast White Toast */}
      {toast && (
        <div className="toast-pill">
          <Check size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {toast}
        </div>
      )}
    </div>
  );
}
