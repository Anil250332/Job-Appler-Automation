import { ScreenshotParams, ScreenshotData } from '@shared/types/index';

export class ScreenshotTools {
  static async captureScreen(params?: ScreenshotParams): Promise<ScreenshotData> {
    console.log('[VISION] Capturing visible browser screen...');

    // 1. Get the current active tab to associate metadata
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!activeTab || !activeTab.id) {
      throw new Error('No active tab found to capture');
    }

    const tabUrl = activeTab.url || '';

    // 2. Check if the page is a restricted browser URL
    if (
      tabUrl.startsWith('chrome://') ||
      tabUrl.startsWith('chrome-extension://') ||
      tabUrl.startsWith('edge://') ||
      tabUrl.startsWith('devtools://') ||
      tabUrl.includes('chromewebstore.google.com')
    ) {
      throw new Error(
        `Chrome restricts capturing internal browser pages (${tabUrl || 'chrome://'}). Please navigate to a standard web page.`
      );
    }

    // 3. Capture visible area
    const format = params?.format || 'png';
    const quality = params?.quality ?? 90;

    const dataUrl = await chrome.tabs.captureVisibleTab(activeTab.windowId, {
      format,
      ...(format === 'jpeg' ? { quality } : {})
    });

    if (!dataUrl) {
      throw new Error('Failed to capture visible tab screenshot');
    }

    console.log('[VISION] Screenshot captured successfully for tab:', activeTab.title);

    return {
      dataUrl,
      url: tabUrl,
      title: activeTab.title || 'Untitled',
      tabId: activeTab.id,
      timestamp: Date.now(),
      width: activeTab.width,
      height: activeTab.height
    };
  }
}
