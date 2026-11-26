import { ToolName, ToolResult, ExtensionMessage } from '@shared/types/index';

export class ExtensionClient {
  static async executeTool<P = Record<string, unknown>, R = unknown>(
    name: ToolName,
    params: P
  ): Promise<ToolResult<R>> {
    const toolCallId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const message: ExtensionMessage = {
      type: 'EXECUTE_TOOL',
      payload: {
        id: toolCallId,
        name,
        params
      },
      source: 'sidepanel'
    };

    return new Promise((resolve) => {
      chrome.runtime.sendMessage(message, (response: ToolResult<R>) => {
        if (chrome.runtime.lastError) {
          resolve({
            toolCallId,
            toolName: name,
            success: false,
            error: {
              code: 'RUNTIME_ERROR',
              message: chrome.runtime.lastError.message || 'Failed to send message to background'
            },
            timestamp: Date.now()
          });
        } else {
          resolve(response);
        }
      });
    });
  }

  static async ping(): Promise<boolean> {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'PING' }, (response) => {
        if (chrome.runtime.lastError || !response || response.type !== 'PONG') {
          resolve(false);
        } else {
          resolve(true);
        }
      });
    });
  }
}
