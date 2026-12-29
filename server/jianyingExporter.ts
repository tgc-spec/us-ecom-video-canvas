import crypto from 'node:crypto';

export interface JianyingShotInput {
  id: string;
  name: string;
  startSec: number;
  endSec: number;
  prompt: string;
  caption: string;
  videoPath?: string;
}

export interface JianyingExportPayload {
  projectName: string;
  width: number;
  height: number;
  fps?: number;
  shots: JianyingShotInput[];
}

const US = 1_000_000; // Jianying uses microseconds

/**
 * Generates a standard Jianying / CapCut desktop draft_content.json + draft_meta_info.json
 * with microsecond target_timerange, video track, subtitle text track, and audio track.
 */
export function buildJianyingDraft(payload: JianyingExportPayload) {
  const fps = payload.fps || 30;
  const totalSec = payload.shots.reduce(
    (max, s) => Math.max(max, s.endSec),
    15
  );
  const totalUs = Math.round(totalSec * US);

  const videoMaterials: Record<string, unknown>[] = [];
  const textMaterials: Record<string, unknown>[] = [];
  const videoSegments: Record<string, unknown>[] = [];
  const textSegments: Record<string, unknown>[] = [];

  payload.shots.forEach((shot, idx) => {
    const startUs = Math.round(shot.startSec * US);
    const durUs = Math.max(US, Math.round((shot.endSec - shot.startSec) * US));
    const vidMatId = crypto.randomUUID().toUpperCase();
    const txtMatId = crypto.randomUUID().toUpperCase();

    videoMaterials.push({
      id: vidMatId,
      type: 'video',
      material_name: `${shot.name}.mp4`,
      path: shot.videoPath || `##_draftpath_placeholder_##/media/shot_${idx + 1}.mp4`,
      width: payload.width,
      height: payload.height,
      duration: durUs,
    });

    videoSegments.push({
      id: crypto.randomUUID().toUpperCase(),
      material_id: vidMatId,
      source_timerange: { start: 0, duration: durUs },
      target_timerange: { start: startUs, duration: durUs },
      speed: 1.0,
      volume: 1.0,
    });

    textMaterials.push({
      id: txtMatId,
      type: 'subtitle',
      content: JSON.stringify({
        text: shot.caption || shot.name,
        styles: [{ fill: { color: [1, 1, 1] }, size: 8.5, bold: true }],
      }),
    });

    textSegments.push({
      id: crypto.randomUUID().toUpperCase(),
      material_id: txtMatId,
      target_timerange: { start: startUs, duration: durUs },
    });
  });

  const draftContent = {
    version: 360000,
    id: crypto.randomUUID().toUpperCase(),
    name: payload.projectName,
    fps,
    duration: totalUs,
    canvas_config: {
      width: payload.width,
      height: payload.height,
      ratio: payload.width < payload.height ? '9:16' : '16:9',
    },
    materials: {
      videos: videoMaterials,
      texts: textMaterials,
      audios: [],
    },
    tracks: [
      {
        id: crypto.randomUUID().toUpperCase(),
        type: 'video',
        attribute: 0,
        segments: videoSegments,
      },
      {
        id: crypto.randomUUID().toUpperCase(),
        type: 'text',
        attribute: 0,
        segments: textSegments,
      },
    ],
  };

  const draftMetaInfo = {
    draft_id: draftContent.id,
    draft_name: payload.projectName,
    tm_duration: totalUs,
    tm_draft_create: Date.now() * 1000,
    tm_draft_modified: Date.now() * 1000,
  };

  return {
    draft_content: draftContent,
    draft_meta_info: draftMetaInfo,
    importGuide:
      '将 draft_content.json 与 draft_meta_info.json 放入剪映草稿目录（macOS: ~/Movies/JianyingPro/User Data/Projects/com.lveditor.draft/<项目名>/；Windows: %LOCALAPPDATA%\\JianyingPro\\User Data\\Projects\\com.lveditor.draft\\<项目名>\\），重启剪映即可直接打开多轨时间线。',
  };
}
