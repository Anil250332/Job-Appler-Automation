import { ToolName, ToolResult, OpenTabParams, CloseTabParams } from '@shared/types/index';
import { TabTools } from './browser/tabs';
import { ScreenshotTools } from './browser/screenshot';
import { InteractionTools } from './browser/interaction';
import { observeBrowser } from './browser/observation';
import { ClickParams, TypeTextParams, PressKeyParams, ScrollParams } from '@shared/types/index';

export interface ToolDefinition<P = unknown, R = unknown> {
  name: ToolName;
  description: string;
  execute: (params: P) => Promise<R>;
}

export class ToolRegistry {
  private static tools = new Map<ToolName, ToolDefinition<unknown, unknown>>();

  static register<P, R>(tool: ToolDefinition<P, R>) {
    this.tools.set(tool.name, tool as unknown as ToolDefinition<unknown, unknown>);
  }

  static get(name: ToolName): ToolDefinition<unknown, unknown> | undefined {
    return this.tools.get(name);
  }

  static listTools(): { name: ToolName; description: string }[] {
    return Array.from(this.tools.values()).map(t => ({
      name: t.name,
      description: t.description
    }));
  }

  static async execute<P = unknown, R = unknown>(
    name: ToolName,
    params: P,
    toolCallId: string = `call_${Date.now()}`
  ): Promise<ToolResult<R>> {
    const tool = this.get(name);
    const startTimestamp = Date.now();

    if (!tool) {
      return {
        toolCallId,
        toolName: name,
        success: false,
        error: {
          code: 'TOOL_NOT_FOUND',
          message: `Tool ${name} is not registered.`
        },
        timestamp: startTimestamp
      };
    }

    try {
      const guard = params as Record<string, unknown>;
      if (guard?.expectedTabId !== undefined) {
        const current = await TabTools.getCurrentTab();
        if (current.id !== guard.expectedTabId || current.url !== guard.expectedUrl) throw new Error('STALE_OBSERVATION: Active tab changed before execution.');
        if (guard.snapshotId) await InteractionTools.validateObservation(guard);
      }
      console.log(`[TOOL] Executing ${name} with params:`, params);
      const result = await tool.execute(params);
      console.log(`[TOOL] Success for ${name}:`, result);
      return {
        toolCallId,
        toolName: name,
        success: true,
        data: result as R,
        timestamp: Date.now()
      };
    } catch (error) {
      console.error(`[TOOL] Error executing ${name}:`, error);
      return {
        toolCallId,
        toolName: name,
        success: false,
        error: {
          code: 'EXECUTION_ERROR',
          message: error instanceof Error ? error.message : 'Unknown tool error'
        },
        timestamp: Date.now()
      };
    }
  }
}

// Register initial Browser Tab tools
ToolRegistry.register({ name: 'observeBrowser', description: 'Waits for a stable page and captures matching screenshot and visible controls', execute: observeBrowser });
ToolRegistry.register<Record<string, unknown>, unknown>({ name: 'selectOption', description: 'Selects an observed native dropdown option', execute: p => InteractionTools.selectOption(p) });
ToolRegistry.register<Record<string, unknown>, unknown>({ name: 'setChecked', description: 'Sets an observed checkbox or radio state', execute: p => InteractionTools.setChecked(p) });
ToolRegistry.register<{ url: string }, unknown>({ name: 'navigate', description: 'Navigates the current tab to an http(s) URL', execute: p => TabTools.navigate(p) });
ToolRegistry.register<OpenTabParams, unknown>({
  name: 'openTab',
  description: 'Opens a URL in a new or active tab',
  execute: (params) => TabTools.openTab(params)
});

ToolRegistry.register<CloseTabParams, unknown>({
  name: 'closeTab',
  description: 'Closes a specified tab or the active tab',
  execute: (params) => TabTools.closeTab(params)
});

ToolRegistry.register<{ tabId?: number; query?: string }, unknown>({
  name: 'switchTab',
  description: 'Switches focus to a specific tab by ID or search query',
  execute: (params) => TabTools.switchTab(params)
});

ToolRegistry.register<Record<string, never>, unknown>({
  name: 'reloadTab',
  description: 'Reloads the current active tab',
  execute: (params) => TabTools.reloadTab(params)
});

ToolRegistry.register<Record<string, never>, unknown>({
  name: 'goBack',
  description: 'Navigates back in browser history',
  execute: (params) => TabTools.goBack(params)
});

ToolRegistry.register<Record<string, never>, unknown>({
  name: 'goForward',
  description: 'Navigates forward in browser history',
  execute: (params) => TabTools.goForward(params)
});

ToolRegistry.register<Record<string, never>, unknown>({
  name: 'getCurrentTab',
  description: 'Gets information about the current active tab',
  execute: () => TabTools.getCurrentTab()
});

ToolRegistry.register<Record<string, never>, unknown>({
  name: 'getTabs',
  description: 'Gets a list of all open tabs in current window',
  execute: () => TabTools.getTabs()
});

ToolRegistry.register<Record<string, never>, unknown>({
  name: 'captureScreen',
  description: 'Captures a screenshot of the visible area of the active tab',
  execute: (params) => ScreenshotTools.captureScreen(params)
});

ToolRegistry.register<ClickParams, unknown>({
  name: 'click',
  description: 'Clicks a button, link or element by selector, text, or coordinates',
  execute: (params) => InteractionTools.click(params)
});

ToolRegistry.register<TypeTextParams, unknown>({
  name: 'typeText',
  description: 'Types text into an input or search field and optionally submits',
  execute: (params) => InteractionTools.typeText(params)
});

ToolRegistry.register<PressKeyParams, unknown>({
  name: 'pressKey',
  description: 'Dispatches keyboard key event (e.g. Enter, Escape)',
  execute: (params) => InteractionTools.pressKey(params)
});

ToolRegistry.register<ScrollParams, unknown>({
  name: 'scroll',
  description: 'Scrolls page up/down or to a specific element',
  execute: (params) => InteractionTools.scroll(params)
});

ToolRegistry.register<Record<string, unknown>, unknown>({
  name: 'readPage',
  description: 'Reads visible text, active video title, or unread messages from current page',
  execute: (params) => InteractionTools.readPage(params)
});

