import { ClickParams, TypeTextParams, PressKeyParams, ScrollParams, PageObservation } from '@shared/types/index';

export class InteractionTools {
  private static async sendToActiveTab<P, R>(type: string, payload: P): Promise<R> {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) {
      throw new Error('No active browser tab found');
    }
    const guard = payload as { expectedTabId?: number; expectedUrl?: string };
    if ((guard.expectedTabId !== undefined && guard.expectedTabId !== tab.id) ||
        (guard.expectedUrl !== undefined && guard.expectedUrl !== tab.url)) {
      throw new Error('STALE_OBSERVATION: Active tab changed. Observe again.');
    }

    if (
      tab.url?.startsWith('chrome://') ||
      tab.url?.startsWith('chrome-extension://') ||
      tab.url?.startsWith('devtools://')
    ) {
      throw new Error(`Cannot perform interaction on restricted page: ${tab.url}`);
    }

    const sendOnce = () =>
      new Promise<R>((resolve, reject) => {
        chrome.tabs.sendMessage(tab.id!, { type, payload }, (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message || 'Failed to send message to active tab'));
          } else if (!response) {
            reject(new Error('No response received from active tab content script'));
          } else if (!response.success) {
            reject(new Error(response.error?.message || 'Action failed on active page'));
          } else {
            resolve(response.data as R);
          }
        });
      });

    try {
      return await sendOnce();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('Receiving end does not exist')) {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
        return await sendOnce();
      }
      throw err;
    }
  }

  static async click(params: ClickParams): Promise<unknown> {
    console.log('[INTERACTION] Clicking element:', params);
    return await this.sendToActiveTab('CLICK_ELEMENT', params);
  }

  static async typeText(params: TypeTextParams): Promise<unknown> {
    console.log('[INTERACTION] Typing text:', params);
    return await this.sendToActiveTab('TYPE_TEXT', params);
  }

  static async pressKey(params: PressKeyParams): Promise<unknown> {
    console.log('[INTERACTION] Pressing key:', params);
    return await this.sendToActiveTab('PRESS_KEY', params);
  }

  static async scroll(params: ScrollParams): Promise<unknown> {
    console.log('[INTERACTION] Scrolling page:', params);
    return await this.sendToActiveTab('SCROLL_PAGE', params);
  }

  static async readPage(params: Record<string, unknown> = {}): Promise<unknown> {
    console.log('[INTERACTION] Reading page content...');
    return await this.sendToActiveTab('READ_PAGE_CONTENT', params);
  }

  static observePage(params: Record<string, unknown> = {}): Promise<PageObservation> {
    return this.sendToActiveTab('OBSERVE_PAGE', params);
  }

  static validateObservation(params: Record<string, unknown>): Promise<unknown> {
    return this.sendToActiveTab('VALIDATE_OBSERVATION', params);
  }

  static selectOption(params: Record<string, unknown>): Promise<unknown> {
    return this.sendToActiveTab('SELECT_OPTION', params);
  }

  static setChecked(params: Record<string, unknown>): Promise<unknown> {
    return this.sendToActiveTab('SET_CHECKED', params);
  }
}

