export interface PageElement {
  elementId: string;
  tag: string;
  role: string;
  label: string;
  type?: string;
  value?: string;
  checked?: boolean;
  required: boolean;
  disabled: boolean;
  href?: string;
  options?: { value: string; label: string; disabled: boolean }[];
  rect: { x: number; y: number; width: number; height: number };
}

export interface PageObservation {
  snapshotId: string;
  tabId?: number;
  url: string;
  title: string;
  timestamp: number;
  readyState: string;
  signature: string;
  text: string;
  elements: PageElement[];
  viewport: { width: number; height: number; scrollX: number; scrollY: number };
  limitations: string[];
}

export interface ObservedTarget {
  snapshotId?: string;
  elementId?: string;
  expectedTabId?: number;
  expectedUrl?: string;
}

export interface BrowserObservation {
  page?: PageObservation;
  screenshot?: string;
  currentUrl: string;
  currentTitle: string;
  tabId: number;
  observationError?: string;
}
