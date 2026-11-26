import type { BrowserObservation } from '@shared/types/index';
import { InteractionTools } from './interaction';
import { ScreenshotTools } from './screenshot';
import { TabTools } from './tabs';

export async function observeBrowser(): Promise<BrowserObservation> {
  const tab = await TabTools.getCurrentTab();
  if (tab.id === undefined) throw new Error('No tab available.');
  const base = { tabId: tab.id, currentUrl: tab.url || '', currentTitle: tab.title || '' };
  if (!/^https?:/i.test(base.currentUrl)) return { ...base, observationError: 'Restricted page. Navigate to an http(s) website first.' };
  let previous = '';
  let lastError = 'Page has not settled.';
  for (let attempt = 0; attempt < 16; attempt++) {
    const current = await TabTools.getCurrentTab();
    if (current.id !== tab.id) throw new Error('Active tab changed during observation.');
    if (current.status === 'loading') {
      previous = '';
      await new Promise(resolve => setTimeout(resolve, 500));
      continue;
    }
    const guard = { expectedTabId: tab.id, expectedUrl: current.url };
    try {
      const page = await InteractionTools.observePage(guard);
      if (page.url !== current.url) throw new Error('Navigation is still in progress.');
      if (page.readyState === 'complete' && page.signature === previous) {
        const capture = await ScreenshotTools.captureScreen({ format: 'jpeg', quality: 80 });
        if (capture.tabId !== tab.id || capture.url !== page.url) throw new Error('Active tab changed while capturing.');
        await InteractionTools.validateObservation({ ...guard, snapshotId: page.snapshotId });
        return { ...base, currentUrl: page.url, currentTitle: page.title, page: { ...page, tabId: tab.id }, screenshot: capture.dataUrl };
      }
      previous = page.signature;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      previous = '';
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`Could not get a stable screen and page observation: ${lastError}`);
}
