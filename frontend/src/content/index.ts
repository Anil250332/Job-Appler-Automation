import { observePage, resolveTarget, validateObservation } from './observation';
console.log('[CONTENT SCRIPT] AI Browser Agent content script active on:', window.location.href);

// DOM Interaction Handler in web page context
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  switch (message.type) {
    case 'OBSERVE_PAGE': {
      try { sendResponse({ success: true, data: observePage() }); }
      catch (err) { sendResponse({ success: false, error: { message: String(err) } }); }
      return false;
    }
    case 'VALIDATE_OBSERVATION': {
      try { validateObservation(message.payload || {}); sendResponse({ success: true, data: {} }); }
      catch (err) { sendResponse({ success: false, error: { message: String(err) } }); }
      return false;
    }
    case 'SELECT_OPTION':
    case 'SET_CHECKED': {
      try {
        const p = message.payload || {};
        const el = resolveTarget(p);
        if (message.type === 'SELECT_OPTION') {
          if (!(el instanceof HTMLSelectElement) || el.multiple) throw new Error('Target must be a single native select.');
          const option = Array.from(el.options).find(o => o.value === p.value && !o.disabled && !(o.parentElement instanceof HTMLOptGroupElement && o.parentElement.disabled));
          if (!option) throw new Error('Requested option is not available.');
          Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(el, option.value);
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
          if (el.value !== p.value) throw new Error('Page did not retain the selected option.');
        } else {
          if (!(el instanceof HTMLInputElement) || !['checkbox', 'radio'].includes(el.type) || typeof p.checked !== 'boolean') throw new Error('Target must be a checkbox/radio and checked must be boolean.');
          if (el.checked !== p.checked) el.click();
          if (el.checked !== p.checked) throw new Error('Page did not retain the requested checked state.');
        }
        sendResponse({ success: true, data: { value: (el as HTMLInputElement).value, checked: (el as HTMLInputElement).checked } });
      } catch (err) { sendResponse({ success: false, error: { message: String(err) } }); }
      return false;
    }
    case 'GET_PAGE_INFO': {
      sendResponse({
        url: window.location.href,
        title: document.title,
        readyState: document.readyState
      });
      return false;
    }

    case 'READ_PAGE_CONTENT': {
      try {
        const title = document.title;
        const url = window.location.href;

        // Specialized YouTube Media extraction
        let youtubeVideoTitle = '';
        if (url.includes('youtube.com')) {
          const ytTitleEl = document.querySelector('h1.ytd-watch-metadata, #title h1, yt-formatted-string.ytd-watch-metadata');
          if (ytTitleEl && ytTitleEl.textContent) {
            youtubeVideoTitle = ytTitleEl.textContent.trim();
          }
          const channelEl = document.querySelector('#channel-name a, ytd-channel-name a');
          const channelName = channelEl?.textContent?.trim() || '';
          if (youtubeVideoTitle) {
            youtubeVideoTitle += channelName ? ` by ${channelName}` : '';
          }
        }

        // Specialized WhatsApp Web extraction
        let whatsappInfo = '';
        if (url.includes('whatsapp.com')) {
          const unreadChats = Array.from(document.querySelectorAll('div[role="listitem"], div._ak8l, span[title]')).slice(0, 8);
          const chatSummaries = unreadChats.map((el) => el.textContent?.trim()).filter(Boolean);
          if (chatSummaries.length > 0) {
            whatsappInfo = chatSummaries.join(' | ');
          }
        }

        // General Clean Text Extraction (limit to 2500 chars)
        const visibleText = (document.body.innerText || '')
          .replace(/\s+/g, ' ')
          .slice(0, 2500);

        sendResponse({
          success: true,
          data: {
            title,
            url,
            youtubeVideoTitle: youtubeVideoTitle || undefined,
            whatsappInfo: whatsappInfo || undefined,
            textSummary: visibleText
          }
        });
      } catch (err) {
        sendResponse({
          success: false,
          error: {
            code: 'READ_PAGE_FAILED',
            message: err instanceof Error ? err.message : String(err)
          }
        });
      }
      return false;
    }

    case 'CLICK_ELEMENT': {
      try {
        const targetEl = resolveTarget(message.payload || {});
        targetEl.scrollIntoView({ block: 'center', inline: 'center' });
        targetEl.focus();
        if (targetEl instanceof HTMLAnchorElement && targetEl.target === '_blank' && /^https?:/i.test(targetEl.href)) {
          targetEl.target = '_self';
        }
        targetEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
        targetEl.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
        targetEl.click();

        sendResponse({
          success: true,
          data: {
            tagName: targetEl.tagName,
            text: targetEl.textContent?.slice(0, 50) || ''
          }
        });
      } catch (err) {
        sendResponse({
          success: false,
          error: {
            code: 'CLICK_FAILED',
            message: err instanceof Error ? err.message : String(err)
          }
        });
      }
      return false;
    }

    case 'TYPE_TEXT': {
      try {
        const { text, pressEnter, clearFirst } = message.payload || {};
        if (typeof text !== 'string') throw new Error('text must be a string');
        const targetEl = resolveTarget(message.payload || {}, true);
        targetEl.focus();
        if (targetEl instanceof HTMLInputElement || targetEl instanceof HTMLTextAreaElement) {
          const value = (clearFirst === false ? targetEl.value : '') + text;
          const prototype = targetEl instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
          Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(targetEl, value);
          targetEl.dispatchEvent(new Event('input', { bubbles: true }));
          targetEl.dispatchEvent(new Event('change', { bubbles: true }));
          if (targetEl.value !== value) throw new Error('Page did not retain the typed value.');
        } else {
          const value = (clearFirst === false ? targetEl.innerText : '') + text;
          targetEl.textContent = value;
          targetEl.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
          targetEl.dispatchEvent(new Event('change', { bubbles: true }));
          targetEl.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
        }
        if (pressEnter) {
          const form = targetEl.closest('form');
          // One submission path only: synthetic Enter + requestSubmit used to submit twice.
          if (form) form.requestSubmit();
          else {
            targetEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
            targetEl.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true }));
          }
        }

        sendResponse({
          success: true,
          data: {
            typed: text,
            element: targetEl.tagName
          }
        });
      } catch (err) {
        sendResponse({
          success: false,
          error: {
            code: 'TYPE_FAILED',
            message: err instanceof Error ? err.message : String(err)
          }
        });
      }
      return false;
    }

    case 'PRESS_KEY': {
      try {
        const { key, code } = message.payload || {};
        validateObservation(message.payload || {});
        const activeEl = message.payload?.elementId ? resolveTarget(message.payload) : document.activeElement || document.body;
        if (!['Enter', 'Escape', 'Tab'].includes(key)) throw new Error('Unsupported key. Use a dedicated form tool.');
        if (key === 'Tab') throw new Error('Synthetic Tab cannot move browser focus reliably. Select the next observed control directly.');
        if (key === 'Enter' && activeEl instanceof HTMLElement) {
          const form = activeEl.closest('form');
          if (form) { form.requestSubmit(); sendResponse({ success: true, data: { key, dispatched: true } }); return false; }
        }

        const keyEvent = new KeyboardEvent('keydown', {
          key: key || 'Enter',
          code: code || key || 'Enter',
          bubbles: true,
          cancelable: true
        });
        activeEl.dispatchEvent(keyEvent);

        sendResponse({ success: true, data: { key } });
      } catch (err) {
        sendResponse({
          success: false,
          error: { code: 'KEYPRESS_FAILED', message: err instanceof Error ? err.message : String(err) }
        });
      }
      return false;
    }

    case 'SCROLL_PAGE': {
      try {
        const { direction = 'down', amount = 400, selector } = message.payload || {};

        if (selector) {
          const el = document.querySelector(selector);
          if (el) {
            el.scrollIntoView({ behavior: 'instant', block: 'center' });
            sendResponse({ success: true, data: { scrolledTo: selector } });
            return false;
          }
        }

        let deltaY = 0;
        if (direction === 'down') deltaY = amount;
        else if (direction === 'up') deltaY = -amount;
        else if (direction === 'top') {
          window.scrollTo({ top: 0, behavior: 'instant' });
          sendResponse({ success: true, data: { position: 'top' } });
          return false;
        } else if (direction === 'bottom') {
          window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' });
          sendResponse({ success: true, data: { position: 'bottom' } });
          return false;
        }

        window.scrollBy({ top: deltaY, behavior: 'instant' });
        sendResponse({ success: true, data: { deltaY } });
      } catch (err) {
        sendResponse({
          success: false,
          error: { code: 'SCROLL_FAILED', message: err instanceof Error ? err.message : String(err) }
        });
      }
      return false;
    }

    default:
      return false;
  }
});
