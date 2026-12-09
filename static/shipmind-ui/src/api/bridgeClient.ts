import { invoke, router, view } from '@forge/bridge';
import type { BootContext } from '../types';
import { invokeLocalPreview } from './localPreviewRuntime';

let cachedForgeMode: boolean | null = null;

export async function detectBootContext(): Promise<BootContext> {
  try {
    const context = (await Promise.race([
      view.getContext(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Forge bridge timeout')), 1200)
      ),
    ])) as Record<string, any>;

    cachedForgeMode = true;
    const backendBoot = (await invoke('getBootContext')) as Record<string, any>;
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
}

export async function callResolver<T = unknown>(
  key: string,
  payload?: Record<string, unknown>
): Promise<T> {
  if (cachedForgeMode === true) {
    const res = (await invoke(key, payload ?? {})) as T & { error?: string };
    if (res && typeof res === 'object' && 'error' in res && res.error) {
      throw new Error(String(res.error));
    }
    return res;
  }

  return invokeLocalPreview<T>(key, payload ?? {});
}

export async function openExternalUrl(url: string): Promise<void> {
  if (cachedForgeMode) {
    await router.open(url);
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
