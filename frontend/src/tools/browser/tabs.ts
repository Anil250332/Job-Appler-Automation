import { OpenTabParams, CloseTabParams, TabInfo } from '@shared/types/index';

export class TabTools {
  static async navigate(params: { url: string }): Promise<TabInfo> {
    const url = new URL(params.url);
    if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Only http(s) navigation is supported.');
    const current = await this.getCurrentTab();
    const tab = await chrome.tabs.update(current.id!, { url: url.href });
    return { id: tab.id, url: url.href, title: tab.title, active: tab.active };
  }

  static async openTab(params: OpenTabParams): Promise<TabInfo> {
    const url = new URL(params.url);
    if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Only http(s) URLs are supported.');
    const tab = await chrome.tabs.create({
      url: params.url,
      active: params.active !== false
    });
    return {
      id: tab.id,
      url: tab.url || params.url,
      title: tab.title,
      active: tab.active
    };
  }

  static async closeTab(params?: CloseTabParams): Promise<{ success: boolean; closedTabId?: number }> {
    let tabId = params?.tabId;
    if (!tabId) {
      const current = await this.getCurrentTab();
      tabId = current.id;
    }
    if (tabId) {
      await chrome.tabs.remove(tabId);
      return { success: true, closedTabId: tabId };
    }
    throw new Error('No active tab found to close');
  }

  static async switchTab(params: { tabId?: number; query?: string }): Promise<TabInfo> {
    let targetTabId = params.tabId;

    if (!targetTabId && params.query) {
      const allTabs = await chrome.tabs.query({ currentWindow: true });
      const queryLower = params.query.toLowerCase();
      const matched = allTabs.find(
        (t) =>
          t.url?.toLowerCase().includes(queryLower) ||
          t.title?.toLowerCase().includes(queryLower)
      );
      if (matched && matched.id) {
        targetTabId = matched.id;
      }
    }

    if (!targetTabId) {
      throw new Error(`Could not find open tab matching: "${params.query || 'unspecified'}"`);
    }

    const tab = await chrome.tabs.update(targetTabId, { active: true });
    return {
      id: tab.id,
      url: tab.url,
      title: tab.title,
      active: tab.active
    };
  }

  static async reloadTab(params?: { tabId?: number }): Promise<{ success: boolean }> {
    let tabId = params?.tabId;
    if (!tabId) {
      const current = await this.getCurrentTab();
      tabId = current.id;
    }
    if (tabId) {
      await chrome.tabs.reload(tabId);
      return { success: true };
    }
    throw new Error('No active tab found to reload');
  }

  static async goBack(params?: { tabId?: number }): Promise<{ success: boolean }> {
    let tabId = params?.tabId;
    if (!tabId) {
      const current = await this.getCurrentTab();
      tabId = current.id;
    }
    if (tabId) {
      await chrome.tabs.goBack(tabId);
      return { success: true };
    }
    throw new Error('No active tab found to go back');
  }

  static async goForward(params?: { tabId?: number }): Promise<{ success: boolean }> {
    let tabId = params?.tabId;
    if (!tabId) {
      const current = await this.getCurrentTab();
      tabId = current.id;
    }
    if (tabId) {
      await chrome.tabs.goForward(tabId);
      return { success: true };
    }
    throw new Error('No active tab found to go forward');
  }

  static async getCurrentTab(): Promise<TabInfo> {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) {
      throw new Error('No active tab found in the current window');
    }
    return {
      id: tab.id,
      url: tab.url,
      title: tab.title,
      active: tab.active,
      favIconUrl: tab.favIconUrl,
      status: tab.status === 'loading' ? 'loading' : 'complete'
    };
  }

  static async getTabs(): Promise<TabInfo[]> {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    return tabs.map((tab) => ({
      id: tab.id,
      url: tab.url,
      title: tab.title,
      active: tab.active,
      favIconUrl: tab.favIconUrl
    }));
  }
}
