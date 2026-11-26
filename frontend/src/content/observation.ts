import type { PageElement, PageObservation, ObservedTarget } from '@shared/types/index';

const controls = 'a[href],button,input,textarea,select,[role="button"],[role="link"],[role="checkbox"],[role="radio"],[role="combobox"],[role="textbox"],[contenteditable="true"]';
const modalSelector = '[role="dialog"],[aria-modal="true"],.chatbot_Drawer,[class*="modal"],[class*="drawer"],[class*="chatbot"]';
let snapshot: PageObservation | undefined;
let targets = new Map<string, HTMLElement>();

function isClickableModalElement(el: HTMLElement): boolean {
  if (!el.closest(modalSelector)) return false;
  const isLabelProxy = el.tagName === 'LABEL' && !!(el.querySelector('input[type="radio"],input[type="checkbox"]') || (el as HTMLLabelElement).control);
  if (isLabelProxy) return true;
  if (!['DIV', 'SPAN', 'LI', 'P'].includes(el.tagName)) return false;
  if (el.querySelector('input,button,a,[role="radio"],[role="checkbox"]')) return false;
  const text = (el.innerText || '').trim();
  return text.length > 0 && text.length <= 120 && getComputedStyle(el).cursor === 'pointer';
}

function allControls(root: Document | ShadowRoot = document): HTMLElement[] {
  const result = Array.from(root.querySelectorAll<HTMLElement>(controls));
  // Include visible <label> proxies for visually hidden radios/checkboxes (common in custom UIs like Naukri modals).
  for (const input of root.querySelectorAll<HTMLInputElement>('input[type="radio"],input[type="checkbox"]')) {
    if (!visible(input)) {
      const proxy = input.closest('label') || input.labels?.[0];
      if (proxy && visible(proxy) && !result.includes(proxy)) result.push(proxy);
    }
  }
  // Include custom clickable div/span buttons/options inside modals (e.g. Naukri chatbot Save/Next buttons).
  for (const modal of root.querySelectorAll<HTMLElement>(modalSelector)) {
    for (const el of modal.querySelectorAll<HTMLElement>('div,span,li,p,label')) {
      if (visible(el) && isClickableModalElement(el) && !result.includes(el)) result.push(el);
    }
  }
  for (const el of root.querySelectorAll('*')) {
    if (el.shadowRoot) result.push(...allControls(el.shadowRoot));
  }
  return result;
}

export function visible(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  const css = getComputedStyle(el);
  return el.isConnected && r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 &&
    r.top < innerHeight && r.left < innerWidth && css.visibility !== 'hidden' && css.display !== 'none' && css.opacity !== '0';
}

export function label(el: HTMLElement): string {
  const labelledBy = el.getAttribute('aria-labelledby')?.split(/\s+/).map(id => el.ownerDocument.getElementById(id)?.textContent || '').join(' ');
  const labels = 'labels' in el ? Array.from((el as HTMLInputElement).labels || []).map(l => {
    const copy = l.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('input,textarea,select,button').forEach(control => control.remove());
    return copy.textContent;
  }).join(' ') : '';
  return (el.getAttribute('aria-label') || labelledBy || labels || el.getAttribute('placeholder') ||
    el.getAttribute('data-placeholder') || el.innerText || el.getAttribute('title') || el.getAttribute('name') || '').replace(/\s+/g, ' ').trim().slice(0, 240);
}

function describe(el: HTMLElement, elementId: string): PageElement {
  const r = el.getBoundingClientRect();
  const input = el as HTMLInputElement;
  return {
    elementId, tag: el.tagName.toLowerCase(), role: el.getAttribute('role') || (el.isContentEditable ? 'textbox' : ''), label: label(el),
    type: input.type, required: !!input.required || el.getAttribute('aria-required') === 'true',
    disabled: el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true' || !!input.readOnly,
    value: input.type === 'password' || input.type === 'file' ? undefined : input.value?.slice(0, 500),
    checked: input.type === 'checkbox' || input.type === 'radio' ? input.checked : undefined,
    href: el instanceof HTMLAnchorElement ? el.href : undefined,
    options: el instanceof HTMLSelectElement ? Array.from(el.options).map(o => ({ value: o.value, label: o.label, disabled: o.disabled })) : undefined,
    rect: { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }
  };
}

function isUncovered(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  const root = el.getRootNode() as Document | ShadowRoot;
  const hit = root.elementFromPoint(Math.max(0, Math.min(innerWidth - 1, r.x + r.width / 2)), Math.max(0, Math.min(innerHeight - 1, r.y + r.height / 2)));
  const hitInLabel = el instanceof HTMLInputElement && Array.from(el.labels || []).some(l => hit === l || l.contains(hit));
  return !!hit && (hit === el || el.contains(hit) || hitInLabel);
}

function pageState() {
  const visibleControls = allControls().filter(el => visible(el) && isUncovered(el));
  // Prioritize controls inside open modals/dialogs so they are never truncated by the 150-element cap.
  const inModal = (el: HTMLElement) => !!el.closest(modalSelector);
  const elements = [...visibleControls.filter(inModal), ...visibleControls.filter(el => !inModal(el))].slice(0, 150);
  // Bounded page text includes form errors and success notices, even if no control changed.
  const text = (document.body?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 12000);
  const descriptions = elements.map((el, i) => describe(el, `e${i + 1}`));
  const viewport = { width: innerWidth, height: innerHeight, scrollX, scrollY };
  const raw = JSON.stringify([location.href, text, descriptions, viewport]);
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) hash = Math.imul(hash ^ raw.charCodeAt(i), 16777619);
  return { elements, descriptions, text, viewport, signature: (hash >>> 0).toString(16) };
}

export function observePage(): PageObservation {
  const state = pageState();
  targets = new Map(state.elements.map((el, i) => [`e${i + 1}`, el]));
  snapshot = {
    snapshotId: crypto.randomUUID(), url: location.href, title: document.title,
    timestamp: Date.now(), readyState: document.readyState, signature: state.signature,
    text: state.text, elements: state.descriptions, viewport: state.viewport,
    limitations: [
      ...(document.querySelector('iframe') ? ['Embedded frames require manual interaction; their controls are not included.'] : []),
      'Only visible controls (maximum 150) are listed. Scroll and observe again for more. File pickers require the user.'
    ]
  };
  return snapshot;
}

export function validateObservation(params: ObservedTarget): void {
  if (!params.snapshotId) return; // Legacy single commands still use strict, unique targeting below.
  if (!snapshot || params.snapshotId !== snapshot.snapshotId || location.href !== snapshot.url ||
      Date.now() - snapshot.timestamp > 120000 || pageState().signature !== snapshot.signature) {
    throw new Error('STALE_OBSERVATION: Page changed. Observe again before acting.');
  }
}

export function resolveTarget(params: ObservedTarget & { selector?: string; text?: string; x?: number; y?: number }, editable = false): HTMLElement {
  validateObservation(params);
  let matches: HTMLElement[] = [];
  if (params.elementId) {
    if (!params.snapshotId) throw new Error('An elementId requires its snapshotId.');
    const el = targets.get(params.elementId);
    if (el) matches = [el];
  } else if (params.selector) {
    matches = Array.from(document.querySelectorAll<HTMLElement>(params.selector)).filter(visible);
  } else if (params.text) {
    matches = allControls().filter(el => visible(el) && label(el).toLowerCase() === params.text!.trim().toLowerCase());
  } else if (typeof params.x === 'number' && typeof params.y === 'number') {
    const el = document.elementFromPoint(params.x, params.y)?.closest<HTMLElement>(controls);
    if (el) matches = [el];
  } else if (editable && document.activeElement instanceof HTMLElement) {
    matches = [document.activeElement];
  }
  if (matches.length !== 1) throw new Error(`TARGET_NOT_UNIQUE: Found ${matches.length} controls. Observe and use an exact elementId.`);
  const el = matches[0];
  if (!visible(el) || el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true') throw new Error('Target is hidden or disabled.');
  if (!el.matches(controls) && !isClickableModalElement(el)) throw new Error('Target is not an interactive control.');
  if (!isUncovered(el)) throw new Error('Target is covered by another element. Observe and dismiss the overlay first.');
  if (editable && !(el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['button','submit','reset','checkbox','radio','file','hidden','password'].includes(el.type)) || el.isContentEditable)) {
    throw new Error('Target is not an editable text field. Passwords and files require the user.');
  }
  if (editable && (el as HTMLInputElement).readOnly) throw new Error('Target is read-only.');
  return el;
}
