import { ExtensionMessage, ToolCall, ToolResult } from '@shared/types/index';
import { ToolRegistry } from '../tools/toolRegistry';

console.log('[BACKGROUND] AI Browser Agent service worker initialized');

// Configure Side Panel behavior on install
chrome.runtime.onInstalled.addListener(() => {
  console.log('[BACKGROUND] Extension installed. Setting up side panel behavior.');
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((err) => {
    console.error('[BACKGROUND] Failed to set side panel behavior:', err);
  });
});

// Centralized message router
chrome.runtime.onMessage.addListener(
  (message: ExtensionMessage, sender, sendResponse: (response: unknown) => void) => {
    console.log('[BACKGROUND] Received message:', message.type, 'from:', sender);

    switch (message.type) {
      case 'EXECUTE_TOOL': {
        const toolCall = message.payload as ToolCall;
        ToolRegistry.execute(toolCall.name, toolCall.params, toolCall.id)
          .then((result: ToolResult) => {
            sendResponse(result);
          })
          .catch((error) => {
            sendResponse({
              toolCallId: toolCall.id,
              toolName: toolCall.name,
              success: false,
              error: {
                code: 'INTERNAL_ERROR',
                message: error instanceof Error ? error.message : 'Unknown error in service worker'
              },
              timestamp: Date.now()
            });
          });
        return true; // Indicates asynchronous response
      }

      case 'PING': {
        sendResponse({ type: 'PONG', timestamp: Date.now() });
        return false;
      }

      default:
        console.warn('[BACKGROUND] Unhandled message type:', message.type);
        sendResponse({ error: 'UNHANDLED_MESSAGE_TYPE' });
        return false;
    }
  }
);
