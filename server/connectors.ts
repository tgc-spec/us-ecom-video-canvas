import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export type ConnectorMode = 'builtin' | 'api' | 'cli' | 'mcp';

export interface UnifiedConnectorConfig {
  mode: ConnectorMode;
  // HTTP API mode
  apiBaseUrl?: string;
  apiKey?: string;
  apiModel?: string;
  // CLI mode (e.g. npx @chatcut/cli, gemini, custom script)
  cliCommand?: string;
  cliArgs?: string;
  cliCwd?: string;
  // MCP mode (e.g. chatcut-desktop-mcp via HTTP/SSE or stdio)
  mcpTransport?: 'http' | 'stdio';
  mcpEndpoint?: string;
  mcpToolName?: string;
}

export interface ConnectorTestResult {
  ok: boolean;
  mode: ConnectorMode;
  message: string;
  detail?: string;
}

export async function testConnector(
  config: UnifiedConnectorConfig
): Promise<ConnectorTestResult> {
  if (!config || config.mode === 'builtin') {
    return {
      ok: true,
      mode: 'builtin',
      message: '内置美区电商视觉总监引擎已就绪（对接 chatcut-ugc-ad-guide）',
    };
  }

  if (config.mode === 'api') {
    if (!config.apiKey?.trim()) {
      return { ok: false, mode: 'api', message: '请填写 API Key' };
    }
    const baseUrl = (config.apiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    try {
      const res = await fetch(`${baseUrl}/models`, {
        headers: { Authorization: `Bearer ${config.apiKey.trim()}` },
      });
      return {
        ok: res.ok,
        mode: 'api',
        message: res.ok ? `API 连通成功 (${baseUrl})` : `API 返回状态 ${res.status}`,
      };
    } catch (err) {
      return {
        ok: false,
        mode: 'api',
        message: 'API 连接失败',
        detail: String(err),
      };
    }
  }

  if (config.mode === 'cli') {
    const cmd = config.cliCommand?.trim();
    if (!cmd) {
      return { ok: false, mode: 'cli', message: '请填写 CLI 命令（例如 npx 或 chatcut）' };
    }
    try {
      const args = (config.cliArgs || '--version').trim().split(/\s+/).filter(Boolean);
      const { stdout } = await execFileAsync(cmd, args, {
        cwd: config.cliCwd || process.cwd(),
        timeout: 8000,
      });
      return {
        ok: true,
        mode: 'cli',
        message: `CLI 探测成功：${cmd}`,
        detail: stdout.trim().slice(0, 200),
      };
    } catch (err) {
      return {
        ok: false,
        mode: 'cli',
        message: `CLI 执行失败：${cmd}`,
        detail: String(err).slice(0, 200),
      };
    }
  }

  if (config.mode === 'mcp') {
    const endpoint = config.mcpEndpoint?.trim();
    if (!endpoint) {
      return { ok: false, mode: 'mcp', message: '请填写 MCP Server 地址或 stdio 命令' };
    }
    if (config.mcpTransport === 'http' && endpoint.startsWith('http')) {
      try {
        const res = await fetch(endpoint, { method: 'GET' });
        return {
          ok: res.status < 500,
          mode: 'mcp',
          message: `MCP HTTP 端点可达 (HTTP ${res.status}) · 工具: ${config.mcpToolName || 'submit_video'}`,
        };
      } catch (err) {
        return {
          ok: false,
          mode: 'mcp',
          message: 'MCP HTTP 端点不可达',
          detail: String(err).slice(0, 200),
        };
      }
    }
    return {
      ok: true,
      mode: 'mcp',
      message: `MCP stdio 配置已保存（${endpoint} · 工具: ${config.mcpToolName || 'submit_video'}）`,
    };
  }

  return { ok: false, mode: config.mode, message: '未知接入模式' };
}
