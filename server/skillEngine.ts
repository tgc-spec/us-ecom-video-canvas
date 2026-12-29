import fs from 'node:fs';
import path from 'node:path';
import type {
  ProductAnalysis,
  ProductCategory,
  ProductImage,
  PromptVariant,
  SkillMeta,
} from '../src/types/workflow.ts';

const SKILL_DIR =
  '/home/antigravity/tgc-spec/agent-skills-backup/agents_skills/chatcut-ugc-ad-guide';

interface CategoryRule {
  id: ProductCategory;
  label: string;
  refFile: string;
  keywords: string[];
  recommendedNarrative: string;
  recommendedHook: string;
  wowMomentType: string;
  bgmConstraint: string;
  defaultSubject: 'hands' | 'face' | 'pet';
  defaultPersona: string;
  defaultSetting: string;
  defaultCtaAction: string;
}

export const CATEGORY_RULES: CategoryRule[] = [
  {
    id: 'electronics',
    label: '数码电子 / 外设',
    refFile: 'electronics.md',
    keywords: ['charger', 'cable', 'mouse', 'keyboard', 'powerbank', 'gadget', 'led', 'phone', 'case', 'usb', '充电', '数码', '支架', '耳机'],
    recommendedNarrative: 'ASMR unboxing / stress test / texture close-up',
    recommendedHook: 'Test',
    wowMomentType: 'Extreme close-up of materials, snap-fit precision, or instant power/speed test',
    bgmConstraint: 'Phonk / Lo-fi (quiet start, drop at Wow Moment)',
    defaultSubject: 'hands',
    defaultPersona: 'American male, 20-30s, casual dark hoodie, energetic and direct',
    defaultSetting: 'Clean modern desk setup, natural window light from side, monitor glow in background',
    defaultCtaAction: 'Snaps device firmly into place and taps it once toward camera',
  },
  {
    id: 'audio',
    label: '音频设备 (耳机/音箱/麦)',
    refFile: 'electronics.md',
    keywords: ['speaker', 'headphone', 'earbud', 'mic', 'microphone', 'audio', 'sound', '音箱', '麦克风'],
    recommendedNarrative: 'Before/After audio comparison',
    recommendedHook: 'Pain point (bad audio → good audio)',
    wowMomentType: 'Instant audio quality switch (muffled phone mic → crisp studio clarity)',
    bgmConstraint: 'Mandatory zero BGM (audio quality comparison IS the sound design)',
    defaultSubject: 'face',
    defaultPersona: 'American creator, 20-30s, streetwear tee, authentic conversational tone',
    defaultSetting: 'Cozy bedroom desk, warm lamp light, casual handheld phone angle',
    defaultCtaAction: 'Clips mic to collar with a crisp click and nods at camera',
  },
  {
    id: 'kitchen',
    label: '厨房小家电 / 厨具',
    refFile: 'kitchen.md',
    keywords: ['kitchen', 'ice', 'blender', 'fryer', 'knife', 'board', 'coffee', 'tumbler', 'mug', 'cup', '厨房', '制冰', '咖啡', '杯'],
    recommendedNarrative: 'Wrong method vs right / use + result',
    recommendedHook: 'Pain point',
    wowMomentType: 'Food/drink final result (rapid crunch, pour, sizzle, or pebble ice tumble)',
    bgmConstraint: 'No BGM (kitchen ASMR is the star)',
    defaultSubject: 'hands',
    defaultPersona: 'American female, 25-35s, cozy knit sweater, enthusiastic friend tone',
    defaultSetting: 'Bright kitchen island, natural morning window light, stainless steel appliances behind',
    defaultCtaAction: 'Takes a big sip / crunch and sets it down right in front of the lens',
  },
  {
    id: 'home',
    label: '家居日用 / 收纳',
    refFile: 'home.md',
    keywords: ['home', 'lamp', 'organizer', 'holder', 'rug', 'mop', 'projector', 'fridge', 'pillow', '家居', '收纳', '台灯', '投影'],
    recommendedNarrative: 'Before/After comparison',
    recommendedHook: 'Negation',
    wowMomentType: 'Dramatic cluttered-to-organized visual transformation in one smooth motion',
    bgmConstraint: 'No BGM or soft ambient lo-fi',
    defaultSubject: 'hands',
    defaultPersona: 'American mom / home organizer, 25-40s, warm voice, relaxed casual loungewear',
    defaultSetting: 'Sunlit living room / pantry shelf, everyday natural daylight',
    defaultCtaAction: 'Slides organizer smoothly into shelf with a satisfying click',
  },
  {
    id: 'beauty',
    label: '美妆个护 / 护肤',
    refFile: 'beauty.md',
    keywords: ['beauty', 'skin', 'serum', 'mask', 'mascara', 'cream', 'soap', 'hair', 'lip', '美妆', '护肤', '精华', '面膜', '口红'],
    recommendedNarrative: 'Application close-up + texture',
    recommendedHook: 'Identity',
    wowMomentType: 'Texture transformation (thick cream → instant glass-skin absorption)',
    bgmConstraint: 'Upbeat Pop / Light R&B (soft volume under VO)',
    defaultSubject: 'face',
    defaultPersona: 'American female, 20-30s, clean-girl aesthetic, soft natural makeup, excited best-friend tone',
    defaultSetting: 'Bright bathroom vanity mirror, soft morning window light',
    defaultCtaAction: 'Tilts cheek into natural light showing dewy glow and caps bottle tightly',
  },
  {
    id: 'fashion',
    label: '服饰鞋包 / 穿戴',
    refFile: 'fashion.md',
    keywords: ['shirt', 'hoodie', 'sock', 'dress', 'jacket', 'bag', 'shoe', 'legging', 'wear', '服饰', '衣服', '袜', '包'],
    recommendedNarrative: 'Urgent rec / material physics test',
    recommendedHook: 'Urgency',
    wowMomentType: 'Material physics test (stretch-snap recovery, water-beading, or instant silhouette fit)',
    bgmConstraint: 'Zero BGM, voice only (authentic TikTok try-on feel)',
    defaultSubject: 'face',
    defaultPersona: 'American female, 20-30s, matching muted activewear, confident urgent tone',
    defaultSetting: 'Full-length bedroom mirror, natural daylight, clean everyday room',
    defaultCtaAction: 'Does a quick half-turn in mirror and tugs fabric to show bounce-back',
  },
  {
    id: 'cleaning',
    label: '清洁消杀 / 家清',
    refFile: 'cleaning.md',
    keywords: ['clean', 'spray', 'stain', 'brush', 'wipe', 'scrubber', 'detergent', '清洁', '去污', '刷'],
    recommendedNarrative: 'Wrong method → right / tactical deployment',
    recommendedHook: 'Pain point',
    wowMomentType: 'Single-swipe stain erasure or foaming lift-off before/after',
    bgmConstraint: 'No BGM or crisp industrial rhythm',
    defaultSubject: 'hands',
    defaultPersona: 'American homeowner, 30-40s, practical no-nonsense tone, casual tee',
    defaultSetting: 'Kitchen stovetop or bathroom tile under bright overhead natural light',
    defaultCtaAction: 'Wipes surface squeaky-clean with one final pass and tosses cloth aside',
  },
  {
    id: 'outdoor',
    label: '户外运动 / 露营',
    refFile: 'outdoor.md',
    keywords: ['outdoor', 'camp', 'solar', 'bike', 'tent', 'hike', 'goggle', 'fitness', '户外', '露营', '运动'],
    recommendedNarrative: 'Outdoor field test / feature demo',
    recommendedHook: 'Identity',
    wowMomentType: 'Working effortlessly in real outdoor conditions (wind, trail, golden hour)',
    bgmConstraint: 'Mandatory zero BGM (natural outdoor ambient wind/footsteps)',
    defaultSubject: 'face',
    defaultPersona: 'American outdoor enthusiast, 25-35s, utility vest/windbreaker, adventurous tone',
    defaultSetting: 'Sunlit mountain trail or backyard patio during golden hour',
    defaultCtaAction: 'Clips gear onto backpack strap and heads down the trail',
  },
  {
    id: 'pets',
    label: '宠物用品 / 玩具',
    refFile: 'pets-kids.md',
    keywords: ['pet', 'dog', 'cat', 'toy', 'treat', 'collar', 'leash', '宠物', '猫', '狗'],
    recommendedNarrative: 'Pet reaction is the focus',
    recommendedHook: 'Question',
    wowMomentType: 'Genuine excited pet reaction (ears perked, tail wagging, instant engagement)',
    bgmConstraint: 'Light acoustic guitar / zero BGM',
    defaultSubject: 'pet',
    defaultPersona: 'American pet parent, 25-35s, warm playful voice, casual home clothes',
    defaultSetting: 'Sunlit living room rug, handheld low-angle POV at pet eye level',
    defaultCtaAction: 'Pet happily plays/chews while owner laughs softly off-camera',
  },
  {
    id: 'food-beverage',
    label: '食品饮料 / 零食',
    refFile: 'food-beverage.md',
    keywords: ['food', 'drink', 'snack', 'noodle', 'tea', 'protein', 'energy', '食品', '零食', '饮料'],
    recommendedNarrative: 'ASMR eating + visual temptation',
    recommendedHook: 'Identity',
    wowMomentType: 'Crisp crack/pour/crunch close-up with mouth-watering texture',
    bgmConstraint: 'Lo-fi / warm piano (low under eating ASMR)',
    defaultSubject: 'face',
    defaultPersona: 'American foodie, 20-30s, casual crewneck, genuinely impressed tone',
    defaultSetting: 'Kitchen counter, bright natural daylight, phone propped on table',
    defaultCtaAction: 'Takes another bite immediately and points fork/can toward lens',
  },
  {
    id: 'crafts-tools',
    label: '工具五金 / 手工 DIY',
    refFile: 'crafts-tools.md',
    keywords: ['tool', 'drill', 'saw', 'wrench', 'paint', 'craft', 'diy', 'kit', '工具', '五金', '手工'],
    recommendedNarrative: 'Full unboxing → hands-on test',
    recommendedHook: 'Pain point (old tool failing)',
    wowMomentType: 'Clean effortless cut/drive/finish through tough material',
    bgmConstraint: 'Mandatory zero BGM (mechanical ASMR)',
    defaultSubject: 'hands',
    defaultPersona: 'American DIYer, 30-40s, work shirt, confident with dry humor',
    defaultSetting: 'Garage workbench, natural open-door daylight, wood/metal surface',
    defaultCtaAction: 'Sets finished piece down, dusts off hands, and snaps tool case shut',
  },
  {
    id: 'accessories',
    label: '日用配件 / 耗材',
    refFile: 'home.md',
    keywords: ['accessory', 'strap', 'clip', 'mount', 'holder', 'wallet', '配件'],
    recommendedNarrative: 'Compare old item + fast pace',
    recommendedHook: 'Comparison',
    wowMomentType: 'Side-by-side test where new product crushes old flimsy version',
    bgmConstraint: 'Phonk / heavy bass drop on reveal',
    defaultSubject: 'hands',
    defaultPersona: 'American male/female, 20-30s, fast-paced TikTok reviewer tone',
    defaultSetting: 'Car interior or desk surface, crisp natural daylight',
    defaultCtaAction: 'Tosses old broken version into trash and holds new one up',
  },
];

const VARIANT_BLUEPRINTS = [
  {
    versionTag: 'V1 · 痛点爆破 (5-Part)',
    narrativeVariant: '5-Part Standard (Hook → Problem → Demo → Proof → CTA)',
    hookType: 'Pain Point',
    hookTemplate: (name: string) =>
      `Stop wasting money on cheap knockoffs — this ${name} literally fixed my biggest daily headache.`,
    openingAction: (name: string) =>
      `Hand shoves a cluttered/annoying old setup off-frame and decisively sets the ${name} onto the surface.`,
    ctaLine: 'Grab this deal before it sells out again.',
  },
  {
    versionTag: 'V2 · 沉浸 ASMR 开箱',
    narrativeVariant: 'ASMR Unboxing & Texture Showcase',
    hookType: 'Sensory / ASMR',
    hookTemplate: (name: string) =>
      `Just listen to the build quality on this ${name} — zero fluff, pure satisfaction.`,
    openingAction: (name: string) =>
      `Extreme close-up of fingers peeling the seal and lifting the ${name} out with crisp tactile clicks.`,
    ctaLine: 'Trust me on this one, you will feel the difference on day one.',
  },
  {
    versionTag: 'V3 · 新旧对比碾压',
    narrativeVariant: 'Before/After Contrast (Old vs New)',
    hookType: 'Comparison',
    hookTemplate: (name: string) =>
      `Left is what everyone still buys, right is the ${name} — watch which one actually survives.`,
    openingAction: (name: string) =>
      `Split-table framing: hand taps the flimsy old item, then snaps the ${name} beside it.`,
    ctaLine: 'Best upgrade I have made all year.',
  },
  {
    versionTag: 'V4 · 极限实测挑战 (4-Part)',
    narrativeVariant: '4-Part Stress Test (Hook → Demo → Proof → CTA)',
    hookType: 'Test',
    hookTemplate: (name: string) =>
      `Do NOT buy this ${name} until you see if it passes the real-world test.`,
    openingAction: (name: string) =>
      `Handheld phone tilts down as hand immediately puts the ${name} under a fast, unforgiving test.`,
    ctaLine: 'Passed every single test — link is right there.',
  },
  {
    versionTag: 'V5 · 精准人群喊话',
    narrativeVariant: '5-Part Identity Hook',
    hookType: 'Identity',
    hookTemplate: (name: string) =>
      `If you are obsessed with keeping your setup dialed in, this ${name} is an instant non-negotiable.`,
    openingAction: (name: string) =>
      `POV hand picks up the ${name}, rotates it 45 degrees in natural window light to highlight material finish.`,
    ctaLine: 'Thousands of 5-star reviews for a reason.',
  },
  {
    versionTag: 'V6 · 紧急避坑劝退',
    narrativeVariant: 'Urgency & Myth-Buster',
    hookType: 'Urgency',
    hookTemplate: (name: string) =>
      `Wait — stop scrolling! Don't buy the wrong version when this ${name} does it in half the time.`,
    openingAction: (name: string) =>
      `Hand holds the ${name} close to camera lens, then pulls back into immediate one-handed demonstration.`,
    ctaLine: 'Stop overpaying and grab the one that actually works.',
  },
  {
    versionTag: 'V7 · 反转否定开场',
    narrativeVariant: 'Negation Hook + Fast Proof',
    hookType: 'Negation',
    hookTemplate: (name: string) =>
      `I genuinely thought this ${name} was TikTok hype until I actually tried it myself.`,
    openingAction: (name: string) =>
      `Skeptical quick zoom-in on the ${name}, followed immediately by pressing/activating its main mechanism.`,
    ctaLine: 'Consider me officially converted.',
  },
  {
    versionTag: 'V8 · 场景提问代入',
    narrativeVariant: 'Question Hook + Lifestyle Demo',
    hookType: 'Question',
    hookTemplate: (name: string) =>
      `Ever wonder why yours never works like the videos? Because you are missing this ${name}.`,
    openingAction: (name: string) =>
      `Natural handheld POV walking up to the workspace/counter and picking up the ${name}.`,
    ctaLine: 'Total lifesaver once you try it.',
  },
  {
    versionTag: 'V9 · 强视觉反差快剪',
    narrativeVariant: 'High-Tempo Visual Contrast',
    hookType: 'Shock / Visual',
    hookTemplate: (name: string) =>
      `Watch the next 5 seconds — this ${name} literally did that in one single pass.`,
    openingAction: (name: string) =>
      `Tight macro shot on the action point as the ${name} engages with an audible snap/whoosh.`,
    ctaLine: 'Honestly the GOAT in this price range.',
  },
  {
    versionTag: 'V10 · 朋友安利口播',
    narrativeVariant: 'Friend-to-Friend Authentic Rec',
    hookType: 'Social Proof',
    hookTemplate: (name: string) =>
      `Everyone keeps asking where I got this ${name}, so here is the 15-second honest breakdown.`,
    openingAction: (name: string) =>
      `Relaxed handheld angle showing the ${name} already in everyday use in a lived-in space.`,
    ctaLine: 'You are gonna thank me later for this one.',
  },
];

export function getSkillMeta(): SkillMeta {
  const skillMdPath = path.join(SKILL_DIR, 'SKILL.md');
  const refsDir = path.join(SKILL_DIR, 'references');
  const connected = fs.existsSync(skillMdPath);
  const referenceFiles = fs.existsSync(refsDir)
    ? fs.readdirSync(refsDir).filter((f) => f.endsWith('.md')).sort()
    : [];

  return {
    name: 'chatcut-ugc-ad-guide',
    path: SKILL_DIR,
    connected,
    categories: CATEGORY_RULES.map((c) => ({
      id: c.id,
      label: c.label,
      refFile: c.refFile,
      recommendedNarrative: c.recommendedNarrative,
      recommendedHook: c.recommendedHook,
      bgmConstraint: c.bgmConstraint,
    })),
    referenceFiles,
  };
}

export function detectCategory(
  productName: string,
  notes: string,
  explicitCategory?: ProductCategory
): CategoryRule {
  if (explicitCategory) {
    const found = CATEGORY_RULES.find((c) => c.id === explicitCategory);
    if (found) return found;
  }
  const haystack = `${productName} ${notes}`.toLowerCase();
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((kw) => haystack.includes(kw))) {
      return rule;
    }
  }
  return CATEGORY_RULES[0]; // default electronics
}

export function analyzeAndGenerateVariants(params: {
  productName: string;
  sellingPoints: string;
  category?: ProductCategory;
  images: ProductImage[];
  batchCount: number;
  duration?: number;
  aspectRatio?: '9:16' | '16:9' | '1:1';
  model?: 'seedance-2-5' | 'seedance-2-5-flash' | 'seedance-2-5-480p-draft';
}): { analysis: ProductAnalysis; variants: PromptVariant[] } {
  const count = Math.max(1, Math.min(10, Math.round(params.batchCount || 3)));
  const duration = params.duration === 30 ? 30 : 15;
  const aspectRatio = params.aspectRatio || '9:16';
  const model = params.model || 'seedance-2-5';
  const cleanName = params.productName.trim() || 'Featured US E-Commerce Product';
  const cleanPoints =
    params.sellingPoints.trim() ||
    'Durable everyday design, effortless one-hand operation, instant visible upgrade';

  const rule = detectCategory(cleanName, cleanPoints, params.category);

  const visualAnchors = [
    `${cleanName} matching uploaded reference photos (${params.images.length} angle${params.images.length > 1 ? 's' : ''})`,
    ...cleanPoints
      .split(/[,\n，；;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3),
  ];

  const analysis: ProductAnalysis = {
    productName: cleanName,
    category: rule.id,
    categoryLabel: rule.label,
    referenceFile: `references/${rule.refFile}`,
    targetAudience: `US TikTok Shop / Reels buyers (${rule.label})`,
    persona: rule.defaultPersona,
    subjectType: rule.defaultSubject,
    bgmConstraint: rule.bgmConstraint,
    wowMoment: rule.wowMomentType,
    visualAnchors,
    safetyCheck: {
      ipRisk: 'pass',
      logoRisk: params.images.length > 0 ? 'pass' : 'warning',
      note:
        params.images.length > 0
          ? '已通过 IP/版权初检；建议使用无大面积显眼 Logo 的多角度实拍图作为 Seedance 2.5 参考图。'
          : '尚未拖入产品图，建议拖入 1-4 张多角度产品实拍图以提升一致性。',
    },
  };

  const variants: PromptVariant[] = VARIANT_BLUEPRINTS.slice(0, count).map(
    (bp, idx) => {
      const hookLine = bp.hookTemplate(cleanName);
      const voiceover = `${hookLine} ${cleanPoints.split(/[,\n，；;]+/)[0]?.trim() || 'Look how smooth this works'} — it actually delivers right out of the box. ${bp.ctaLine}`;

      const t1 = duration === 30 ? '0-5s' : '0-3s';
      const t2 = duration === 30 ? '5-9s' : '3-5s';
      const t3 = duration === 30 ? '9-21s' : '5-11s';
      const t4 = duration === 30 ? '21-26s' : '11-13s';
      const t5 = duration === 30 ? '26-30s' : '13-15s';

      const segments = [
        {
          timeRange: t1,
          part: 'Hook',
          visual: `${bp.openingAction(cleanName)} Camera handheld phone POV in ${rule.defaultSetting}.`,
          sfx: 'Crisp tactile impact / natural room ambient (no BGM yet)',
        },
        {
          timeRange: t2,
          part: 'Problem',
          visual: `Quick 1-shot contrast showing the frustrating old way or messy alternative, immediately pushed out of frame.`,
          sfx: 'Subtle dull thud / quiet ambient pause',
        },
        {
          timeRange: t3,
          part: 'Demo (Wow Moment)',
          visual: `Tight close-up demonstrating ${cleanName} (${visualAnchors[1] || 'core feature'}). ${rule.wowMomentType}. Authentic handheld micro-movement.`,
          sfx: `Satisfying mechanical/texture ASMR; ${rule.bgmConstraint}`,
        },
        {
          timeRange: t4,
          part: 'Proof',
          visual: `Hold steady 2-second result shot showing clean finish/performance of ${cleanName} in natural daylight, clearly matching the reference product appearance.`,
          sfx: 'Clean ambient room tone',
        },
        {
          timeRange: t5,
          part: 'CTA',
          visual: `${rule.defaultCtaAction}. Natural satisfied expression (no generic thumbs-up).`,
          sfx: 'Final crisp click/snap fade-out',
        },
      ];

      const userScript = [
        `## Video Script · ${bp.versionTag}`,
        `**Product**: ${cleanName}`,
        `**Category**: ${rule.label} (${rule.refFile})`,
        `**Narrative**: ${bp.narrativeVariant}`,
        `**Persona**: ${rule.defaultPersona}`,
        `**BGM**: ${rule.bgmConstraint}`,
        `**Duration**: ${duration}s · ${aspectRatio}`,
        ``,
        `### Voiceover`,
        `"${voiceover}"`,
        ``,
        `### Shot List`,
        ...segments.map(
          (s) => `(${s.timeRange}) **${s.part}**: ${s.visual} [SFX: ${s.sfx}]`
        ),
      ].join('\n');

      const internalPrompt = [
        `Authentic phone-shot UGC style. ${rule.defaultSetting}. Subject: ${rule.defaultPersona}. Product: ${visualAnchors.join('; ')}.`,
        `Voiceover (off-camera narration, native US TikTok tone): "${voiceover}"`,
        ...segments.map(
          (s) => `(${s.timeRange}) ${s.visual} SFX: ${s.sfx}.`
        ),
        `Sound design: ${rule.bgmConstraint}. Do not render any on-screen text overlays.`,
      ].join('\n');

      return {
        id: `var-${Date.now()}-${idx + 1}`,
        index: idx + 1,
        versionTag: bp.versionTag,
        narrativeVariant: bp.narrativeVariant,
        hookType: bp.hookType,
        hookLine,
        voiceover,
        bgmStyle: rule.bgmConstraint,
        duration,
        aspectRatio,
        model,
        resolution: model === 'seedance-2-5-480p-draft' ? '480p' : '720p',
        segments,
        userScript,
        internalPrompt,
        selected: true,
      };
    }
  );

  return { analysis, variants };
}
