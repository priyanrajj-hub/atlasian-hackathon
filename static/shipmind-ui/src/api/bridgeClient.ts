import type { BootContext } from '../types';
import { invokeLocalPreview } from './localPreviewRuntime';

type ForgeBridgeModule = typeof import('@forge/bridge');

let cachedForgeMode: boolean | null = null;
let bridgeModulePromise: Promise<ForgeBridgeModule> | null = null;

async function getForgeBridge(): Promise<ForgeBridgeModule> {
  if (!bridgeModulePromise) {
    bridgeModulePromise = import('@forge/bridge');
  }
  return bridgeModulePromise;
}

function isEmbeddedIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export async function detectBootContext(): Promise<BootContext> {
  if (isEmbeddedIframe()) {
    try {
      const bridge = await getForgeBridge();
      const context = (await Promise.race([
        bridge.view.getContext(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Forge bridge timeout')), 1200)
        ),
      ])) as Record<string, any>;

      cachedForgeMode = true;
      const backendBoot = (await bridge.invoke('getBootContext')) as Record<string, any>;
      const ext = context?.extension ?? {};
      return {
        moduleKey: String(ext.type ?? backendBoot.moduleKey ?? 'jira:globalPage'),
        issueKey: ext.issue?.key ?? backendBoot.issueKey,
        projectKey: ext.project?.key ?? backendBoot.projectKey,
        confluencePageId: ext.content?.id ? String(ext.content.id) : backendBoot.confluencePageId,
        cloudId: context?.cloudId ?? backendBoot.cloudId ?? null,
        accountId: context?.accountId ?? backendBoot.accountId ?? null,
        isForgeIframe: true,
      };
    } catch {
      cachedForgeMode = false;
    }
  } else {
    cachedForgeMode = false;
  }

  const params = new URLSearchParams(window.location.search);
  return {
    moduleKey: params.get('module') || 'jira:globalPage',
    issueKey: params.get('issueKey') || 'SHIP-101',
    projectKey: params.get('projectKey') || 'SHIP',
    confluencePageId: params.get('pageId') || '88001',
    cloudId: null,
    accountId: null,
    isForgeIframe: false,
  };
}

export async function callResolver<T = unknown>(
  key: string,
  payload?: Record<string, unknown>
): Promise<T> {
  if (cachedForgeMode === true) {
    const bridge = await getForgeBridge();
    const res = (await bridge.invoke(key, payload ?? {})) as T & { error?: string };
    if (res && typeof res === 'object' && 'error' in res && res.error) {
      throw new Error(String(res.error));
    }
    return res;
  }

  return invokeLocalPreview<T>(key, payload ?? {});
}

export async function openExternalUrl(url: string): Promise<void> {
  if (cachedForgeMode) {
    const bridge = await getForgeBridge();
    await bridge.router.open(url);
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
