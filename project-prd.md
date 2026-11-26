# AI BROWSER AGENT

## Master Product Requirements Document & Technical Specification

**Document Version:** 1.0
**Project Type:** AI Browser Agent / Chrome Extension
**Primary Development Tool:** Antigravity
**Primary AI:** Gemini Live API
**Frontend:** React + TypeScript
**Extension Platform:** Chrome Extension Manifest V3
**Backend:** Node.js + Express
**Database:** MongoDB
**Status:** Development Specification

---

# 1. PRODUCT VISION

Build an AI-powered browser assistant that can understand natural human voice commands, see the current browser screen, reason about what the user wants, operate the browser, verify the result, maintain conversational context, and remember useful user preferences and past interactions.

The product should feel less like a chatbot and more like a **personal AI agent living inside the browser**.

The user should not need to know:

* CSS selectors
* DOM structure
* website-specific commands
* APIs
* automation syntax
* exact button names

The user should simply be able to say:

> "YouTube kholo aur Arijit Singh ka latest song chalao."

or:

> "WhatsApp check karo aur batao Rahul ne kya message kiya hai."

or:

> "Is page ko summarize karo."

or:

> "Jo laptop wali website main kal dekh raha tha woh open karo."

The agent should interpret the request, inspect the browser, decide the required steps, execute them, observe the updated browser state, and continue until the task is complete or user intervention is required.

---

# 2. CORE PRODUCT IDEA

The product is based on five primary capabilities:

1. **LISTEN** — Understand the user's natural voice.
2. **SEE** — Understand the browser's visual state.
3. **THINK** — Determine what needs to happen.
4. **ACT** — Operate the browser through controlled tools.
5. **REMEMBER** — Maintain useful context and preferences.

The central agent loop is:

```text
USER REQUEST
    ↓
LISTEN
    ↓
UNDERSTAND
    ↓
OBSERVE CURRENT BROWSER
    ↓
REASON / PLAN
    ↓
SELECT TOOL
    ↓
EXECUTE ACTION
    ↓
OBSERVE NEW STATE
    ↓
VERIFY
    ↓
CONTINUE OR FINISH
    ↓
VOICE RESPONSE
```

This loop is the core of the entire product.

---

# 3. PRODUCT PRINCIPLE

The browser agent must be **goal-oriented**, not merely command-oriented.

Bad implementation:

```text
User says:
"Click YouTube search box."

Agent:
Clicks hardcoded selector.
```

Desired implementation:

```text
User says:
"Search React tutorial on YouTube."

Agent:
1. Understands goal.
2. Looks at current browser.
3. Identifies YouTube.
4. Identifies search field.
5. Clicks it.
6. Types query.
7. Submits.
8. Observes results.
9. Verifies that search completed.
```

The AI should be able to adapt to reasonable UI differences instead of relying entirely on fixed selectors.

---

# 4. TARGET PLATFORM

## Primary

Google Chrome.

The first production target is Chrome.

The architecture should avoid unnecessary Chrome-only coupling wherever possible so that future support for:

* Edge
* Brave
* Chromium browsers
* Firefox

can be considered later.

Do NOT attempt multi-browser support during MVP.

---

# 5. PRIMARY USER EXPERIENCE

The user installs the extension.

The extension provides a persistent browser-side assistant through Chrome's Side Panel.

The user can:

* click the extension icon
* open the side panel
* use a microphone
* type commands if desired
* view agent activity
* see the current task
* stop the agent
* approve sensitive actions
* view conversation history
* manage memory/preferences

Chrome's Side Panel API is appropriate because it provides an extension UI that can remain alongside the current webpage and has access to extension APIs.

---

# 6. MVP USER FLOW

The first working MVP must support:

### User

"Open YouTube."

### Agent

1. Receive voice.
2. Convert/understand voice through Gemini Live.
3. Determine intent.
4. Call `open_tab`.
5. Extension opens YouTube.
6. Agent confirms.

Response:

"Done. YouTube is open."

---

# 7. SECOND MVP FLOW

User:

> "YouTube par Arijit Singh ka latest song search karo."

Agent:

```text
Receive command
    ↓
Understand intent
    ↓
Inspect current browser
    ↓
Open YouTube if required
    ↓
Capture screen
    ↓
Identify search field
    ↓
Click search field
    ↓
Type query
    ↓
Press Enter
    ↓
Capture updated screen
    ↓
Verify search results
    ↓
Respond
```

---

# 8. THIRD MVP FLOW

User:

> "Pehla result chala do."

The agent must understand that "pehla result" refers to the current YouTube search results.

It should:

1. Maintain previous context.
2. Capture current screen.
3. Identify first relevant result.
4. Click it.
5. Observe page change.
6. Verify video/page opened.
7. Respond.

This demonstrates contextual memory.

---

# 9. SYSTEM ARCHITECTURE

```text
                         USER
                           │
                     🎤 Voice Input
                           │
                           ▼
                  ┌─────────────────┐
                  │  Gemini Live    │
                  │                 │
                  │ Audio           │
                  │ Understanding   │
                  │ Vision          │
                  │ Reasoning       │
                  │ Tool Calling    │
                  │ Voice Output    │
                  └────────┬────────┘
                           │
                    Tool Calls
                           │
                           ▼
              ┌────────────────────────┐
              │ Chrome Extension       │
              │                        │
              │ Agent Runtime          │
              │ Browser Tools          │
              │ Screenshot Manager     │
              │ Tab Manager            │
              │ Content Scripts        │
              │ Side Panel             │
              └───────────┬────────────┘
                          │
                          ▼
                     CHROME BROWSER
                          │
                          ▼
                  Current Web Page
                          │
                          ▼
                      Screenshot
                          │
                          └───────────────┐
                                          │
                                          ▼
                                     Gemini again
```

---

# 10. TECHNOLOGY STACK

## Extension

* React
* TypeScript
* Vite
* Chrome Manifest V3
* Chrome Side Panel API
* Chrome Tabs API
* Chrome Scripting API
* Chrome Runtime messaging
* Content Scripts
* Service Worker

## Backend

* Node.js
* Express
* TypeScript
* Gemini API SDK
* WebSocket-related support where necessary

## Database

* MongoDB
* Mongoose

## AI

* Gemini Live API
* Gemini multimodal capabilities
* Gemini function calling
* Gemini native audio output

Gemini Live uses a stateful WebSocket connection and supports sending text, audio and video/image input while receiving audio, text and function-call requests.

---

# 11. GEMINI LIVE RESPONSIBILITY

Gemini should not simply be used as a TTS engine.

Gemini should be responsible for:

### Input understanding

* natural speech
* interruptions
* context
* intent
* task interpretation

### Vision

* understanding screenshots
* identifying UI elements
* recognizing page state
* determining relevant visible content

### Reasoning

* deciding the next action
* selecting the correct tool
* determining when a task is complete
* recovering from failed actions

### Tool calling

* browser actions
* screenshot requests
* navigation
* page interaction

### Voice response

* natural response
* task completion response
* clarification request
* error explanation

Gemini Live supports native audio output and function calling, making this architecture suitable for realtime agent interaction.

---

# 12. GEMINI LIVE CONNECTION

Production architecture:

```text
Chrome Extension
       │
       │ authenticate
       ▼
Node.js Backend
       │
       │ request short-lived token
       ▼
Gemini Token Service
       │
       ▼
Ephemeral Token
       │
       ▼
Chrome Extension
       │
       ▼
Gemini Live WebSocket
```

Do NOT expose a permanent Gemini API key directly inside the Chrome extension.

Google documents ephemeral tokens specifically for client-to-server Live API applications because they are short-lived and reduce the security risk of putting long-lived API credentials in browser code.

---

# 13. GEMINI SESSION

A Live API session should maintain:

* system instructions
* user context
* conversation state
* available tools
* current task
* relevant browser state

The system should support reconnect/session-resumption logic later for longer tasks.

Do not assume one Live session will remain alive forever.

---

# 14. AUDIO INPUT

The user should be able to start voice interaction using:

### MVP

Push-to-talk.

Example:

```text
Press microphone
       ↓
Speak
       ↓
Release / stop
       ↓
Agent processes request
```

### Later

Wake word / always-ready mode.

Do NOT implement always-listening as the first version.

---

# 15. AUDIO OUTPUT

Gemini should return native audio.

The extension must:

1. receive audio chunks
2. decode them
3. buffer them appropriately
4. play them through browser audio APIs
5. stop playback when user interrupts

The UI should show:

```text
Listening
Thinking
Acting
Speaking
Completed
Error
```

---

# 16. INTERRUPTION HANDLING

The user must be able to interrupt the agent.

Example:

Agent:

> "I'm opening YouTube and—"

User:

> "No, stop."

The agent must:

1. stop current speech
2. stop or cancel pending actions where safe
3. mark current task as interrupted
4. wait for next instruction

---

# 17. SCREEN VISION

The agent must be able to inspect the current visible browser screen.

Chrome's `tabs.captureVisibleTab()` can capture the visible area of the active tab, subject to extension permissions and Chrome's capture limits. Chrome documents a maximum of 2 `captureVisibleTab` calls per second, so the system must not continuously screenshot at an unnecessarily high rate.

Therefore:

### DO NOT

Capture screenshots continuously at 10–30 FPS.

### DO

Capture strategically:

```text
Before important action
OR
After action
OR
When agent requests observation
```

For MVP, target:

```text
User request
→ screenshot
→ action
→ screenshot
→ action
```

rather than a constant video stream.

---

# 18. VISUAL INPUT

Each visual observation should ideally contain:

```json
{
  "screenshot": "...",
  "url": "...",
  "title": "...",
  "tabId": 123,
  "timestamp": "...",
  "pageContext": "...",
  "recentActions": []
}
```

The agent should receive only the information needed for the current task.

---

# 19. VISION + DOM HYBRID

Do NOT build the entire system as screenshot-only.

Use three layers:

### Layer 1 — Vision

What does the page visually look like?

### Layer 2 — Accessibility / DOM

What interactive elements actually exist?

### Layer 3 — Browser state

What tab, URL, title and navigation state are active?

The AI can use all three to make a decision.

This will generally be more reliable than vision-only automation.

---

# 20. BROWSER TOOL SYSTEM

The agent should have a controlled tool layer.

Initial tools:

```text
open_tab
close_tab
switch_tab
reload_tab
go_back
go_forward
get_current_tab
get_tabs
capture_screen
click
type_text
press_key
scroll
read_visible_page
find_text
```

Later:

```text
select_dropdown
hover
drag
copy
paste
wait
upload_file
download_file
```

---

# 21. TOOL CONTRACT

Each tool must have:

* name
* description
* input schema
* validation
* execution function
* timeout
* result schema
* error schema

Example:

```json
{
  "name": "click",
  "description": "Click a visible browser location.",
  "parameters": {
    "type": "object",
    "properties": {
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": ["x", "y"]
  }
}
```

---

# 22. TOOL RESULT

Every browser tool must return structured output.

Example:

```json
{
  "success": true,
  "action": "click",
  "coordinates": {
    "x": 512,
    "y": 340
  },
  "timestamp": 123456789
}
```

Failure:

```json
{
  "success": false,
  "error": {
    "code": "ELEMENT_NOT_AVAILABLE",
    "message": "The requested target is no longer visible."
  }
}
```

Gemini should be able to recover from failures.

---

# 23. AGENT LOOP

The core agent runtime:

```text
START TASK
     ↓
UNDERSTAND GOAL
     ↓
OBSERVE
     ↓
PLAN NEXT ACTION
     ↓
CALL TOOL
     ↓
RECEIVE RESULT
     ↓
OBSERVE AGAIN
     ↓
VERIFY
     ↓
TASK COMPLETE?
   /       \
 NO         YES
 ↓           ↓
CONTINUE   RESPOND
```

---

# 24. AGENT MUST NOT BLINDLY EXECUTE

Example:

User:

> "Open the first result."

The agent should not blindly click arbitrary coordinates.

It should:

1. inspect current screen
2. identify candidate results
3. determine which is first
4. click
5. verify page changed

---

# 25. ACTION VERIFICATION

Every meaningful action should ideally have a verification step.

Example:

```text
CLICK
 ↓
SCREENSHOT
 ↓
Did expected state change?
```

For YouTube:

```text
Click video
 ↓
New page
 ↓
Video player visible?
 ↓
YES → success
NO → retry/reason
```

---

# 26. FAILURE RECOVERY

The agent must recover from:

* wrong click
* page not loaded
* network delay
* popup
* modal
* cookie banner
* changed UI
* missing element
* navigation failure
* unexpected page

Recovery strategy:

```text
Action failed
    ↓
Capture screen
    ↓
Understand current state
    ↓
Try alternative approach
    ↓
Maximum retry count
    ↓
Ask user if still blocked
```

Default retry limit:

```text
3 attempts
```

Never allow infinite loops.

---

# 27. LOOP PROTECTION

Each task must have:

* maximum action count
* maximum duration
* maximum retry count
* cancellation support

Example MVP:

```text
MAX_ACTIONS = 30
MAX_RETRIES_PER_ACTION = 3
MAX_TASK_DURATION = 120 seconds
```

These should be configurable.

---

# 28. AGENT TASK STATE

Maintain an internal task object:

```json
{
  "taskId": "uuid",
  "goal": "Play Arijit Singh latest song",
  "status": "running",
  "currentStep": "finding_search_box",
  "actions": [],
  "startedAt": "...",
  "lastObservedAt": "...",
  "retryCount": 0
}
```

Possible statuses:

```text
idle
listening
understanding
planning
executing
observing
waiting_confirmation
completed
failed
cancelled
```

---

# 29. SIDE PANEL UI

Main UI:

```text
┌───────────────────────────────┐
│ AI Browser Agent          ⚙   │
├───────────────────────────────┤
│                               │
│  Hello Raj 👋                 │
│  What should I do?            │
│                               │
│  ┌─────────────────────────┐  │
│  │ 🎙 Speak                 │  │
│  └─────────────────────────┘  │
│                               │
│  or type a command...         │
│                               │
├───────────────────────────────┤
│ Activity                      │
│                               │
│ ✓ YouTube opened              │
│ ✓ Search completed            │
│ ● Finding first result...     │
│                               │
├───────────────────────────────┤
│          🎙                   │
│      Listening...             │
└───────────────────────────────┘
```

---

# 30. UI STATES

The side panel must visually distinguish:

### Idle

"How can I help?"

### Listening

"Listening..."

### Thinking

"Thinking..."

### Acting

"Opening YouTube..."

### Observing

"Checking the page..."

### Waiting

"Waiting for confirmation..."

### Completed

"Done."

### Error

"I couldn't complete that action."

---

# 31. LIVE ACTIVITY LOG

The user should be able to see high-level actions.

Example:

```text
11:32:10
User: "Search React tutorial on YouTube."

11:32:11
Understanding request...

11:32:12
Opening YouTube.

11:32:14
Looking for search box.

11:32:15
Searching "React tutorial".

11:32:17
Search completed.

Done.
```

Do not expose hidden chain-of-thought.

Only show concise action summaries.

---

# 32. TEXT INPUT

Voice is primary, but text input should exist.

Reason:

* debugging
* accessibility
* testing
* users in quiet environments
* fallback if microphone unavailable

The exact same agent pipeline should process both voice and text.

---

# 33. MEMORY SYSTEM

Memory should have three levels.

## A. Conversation memory

Current conversation only.

Example:

```text
User:
Open YouTube.

Assistant:
Done.

User:
Search React.

Assistant:
Done.

User:
First one chalao.
```

The agent knows "first one" refers to the current search results.

---

## B. User preference memory

Example:

```json
{
  "key": "preferred_language",
  "value": "Hindi",
  "confidence": 0.95
}
```

Possible memories:

* preferred language
* preferred websites
* preferred search engine
* preferred response style
* frequently used services

---

## C. Episodic task memory

Example:

```text
Yesterday:
User compared three laptop websites.

Last week:
User searched for React courses.
```

Do not save every browser event forever.

---

# 34. MEMORY RULES

The agent should NOT permanently store sensitive information by default.

Do not persist:

* passwords
* OTPs
* payment card details
* authentication tokens
* private message content
* banking credentials
* session cookies

unless an explicit future product feature has a justified secure mechanism.

Default principle:

```text
Temporary task context → temporary
Useful preference → persistent
Sensitive information → do not persist
```

---

# 35. MEMORY CONFIRMATION

If the user says:

> "Remember that I prefer Hindi videos."

Then save.

If the agent thinks:

> "Maybe the user prefers Hindi."

Do not automatically save it as a permanent preference.

---

# 36. MEMORY UI

Provide:

```text
Settings
 ├── Preferences
 ├── Memory
 ├── Permissions
 ├── Voice
 └── Privacy
```

Memory page:

```text
Your saved preferences

Preferred language
Hindi

Preferred response style
Short

[Edit]
[Forget]
```

---

# 37. BROWSER CONTEXT

The agent should be able to understand:

* current tab
* active tab
* tab title
* URL
* open tabs
* recently visited relevant pages
* current page screenshot
* visible page text
* current task context

Do not automatically send all browser history to Gemini.

Only retrieve relevant context.

---

# 38. PERMISSIONS

Start with the minimum permissions possible.

Potential permissions may include:

```text
sidePanel
storage
activeTab
scripting
tabs
```

Host permissions should be evaluated carefully.

Chrome documents that `scripting` requires the `scripting` permission plus appropriate host permissions, or `activeTab` for temporary access.

Do not request `<all_urls>` blindly in the first prototype if the feature can work with narrower permissions.

---

# 39. RESTRICTED PAGES

The agent must gracefully handle pages it cannot control.

Examples:

```text
chrome://
Chrome Web Store
extension pages
browser internal pages
restricted frames
```

If interaction is unavailable:

> "I can see that page, but Chrome doesn't allow extensions to control this page."

Do not crash.

---

# 40. WHATSAPP WEB

WhatsApp should be Phase 2, not Phase 1.

Potential functionality:

```text
Read unread conversations
Identify sender
Read latest visible messages
Search conversations
Draft reply
Ask confirmation
Send message
```

Do not hardcode WhatsApp selectors as the only strategy.

Use:

```text
Vision
+
DOM/accessibility information
+
semantic element identification
```

---

# 41. MESSAGE SENDING SAFETY

Reading:

```text
"WhatsApp check karo."
```

can be automatic.

Sending:

```text
"Rahul ko bol do kal 11 baje aaunga."
```

should require confirmation initially.

Agent:

> "Rahul ko 'Kal 11 baje aaunga' bhejna hai. Send kar doon?"

User:

> "Haan."

Then send.

---

# 42. HIGH-RISK ACTIONS

Always require confirmation for:

* sending messages
* sending emails
* purchases
* financial transactions
* deleting important data
* posting publicly
* changing account/security settings
* submitting forms with meaningful consequences

MVP should simply block such actions unless explicitly confirmed.

---

# 43. NORMAL ACTIONS

These can be automatic:

* open website
* search
* scroll
* switch tabs
* navigate
* read page
* summarize
* open result
* play a video
* reload page

---

# 44. YOUTUBE SUPPORT

MVP test cases:

### Test 1

"Open YouTube."

### Test 2

"Search React tutorial."

### Test 3

"Play the first result."

### Test 4

"Pause it."

### Test 5

"Search Arijit Singh."

### Test 6

"Go back."

### Test 7

"Scroll down."

The agent must use observation rather than relying entirely on hardcoded selectors.

---

# 45. GOOGLE SEARCH SUPPORT

Test:

> "Google par MERN stack jobs search karo."

Expected:

```text
Open Google
→ identify search input
→ type query
→ submit
→ observe results
→ report success
```

---

# 46. PAGE UNDERSTANDING

User:

> "Is page par kya hai?"

Agent should:

1. capture page
2. inspect visible content
3. summarize relevant information
4. respond by voice

No action should be taken unless requested.

---

# 47. SUMMARIZATION

User:

> "Is article ko short mein samjhao."

Agent:

```text
Current page
 ↓
Extract visible/relevant content
 ↓
Summarize
 ↓
Voice response
```

Do not unnecessarily click links.

---

# 48. AGENT DECISION POLICY

The system prompt should instruct Gemini:

```text
You are a browser automation agent.

Your goal is to accomplish the user's requested task safely.

Before acting:
- understand the user's goal
- inspect the current browser state
- determine the next necessary action

After acting:
- inspect the resulting state
- verify whether the intended outcome occurred

Do not assume an action succeeded.

Do not perform high-impact actions without confirmation.

Do not expose private information unnecessarily.

If the task is ambiguous, ask a clarification question.

If the browser state prevents completion, explain the problem.
```

---

# 49. TOOL SELECTION POLICY

Gemini should select the smallest useful action.

Bad:

```text
perform_everything()
```

Good:

```text
capture_screen()
→ click()
→ capture_screen()
→ type()
→ press_key()
```

Small tool actions make debugging and recovery easier.

---

# 50. ACTION COORDINATES

If using visual coordinates:

The screenshot coordinate system and browser viewport coordinate system must be consistent.

The system must account for:

* device pixel ratio
* browser zoom
* screenshot scaling
* viewport size

Never blindly assume:

```text
imageWidth === viewportWidth
```

Normalize coordinates when necessary.

---

# 51. DOM FALLBACK

If visual coordinate clicking is unreliable:

1. Ask content script for interactive elements.
2. Generate semantic descriptions.

Example:

```json
[
  {
    "id": "element-1",
    "role": "textbox",
    "text": "",
    "ariaLabel": "Search",
    "bounds": {
      "x": 420,
      "y": 80,
      "width": 300,
      "height": 40
    }
  }
]
```

Gemini can select:

```text
element-1
```

Then extension clicks the corresponding element.

This hybrid strategy should be preferred whenever practical.

---

# 52. CONTENT SCRIPT

Content scripts should be responsible for page-level operations such as:

* reading visible text
* detecting interactive elements
* clicking DOM elements
* typing into inputs
* scrolling
* collecting accessibility information

The service worker should handle:

* tab operations
* extension-wide state
* tool routing
* communication
* permissions
* screenshot capture

---

# 53. SERVICE WORKER

Responsibilities:

```text
Extension lifecycle
Tab management
Tool execution routing
Messaging
Screenshot requests
Agent task state
Side panel communication
Authentication/token requests
```

Do not put the entire application state inside the service worker because MV3 service workers can be suspended.

Persist required state appropriately.

---

# 54. MESSAGE BUS

Use Chrome runtime messaging.

Example:

```text
Side Panel
    ↓
Service Worker
    ↓
Content Script
    ↓
Web Page
```

And reverse:

```text
Web Page
    ↓
Content Script
    ↓
Service Worker
    ↓
Side Panel
```

Use strongly typed message contracts.

---

# 55. MESSAGE TYPES

Example:

```text
START_AGENT
STOP_AGENT
USER_MESSAGE
CAPTURE_SCREEN
EXECUTE_TOOL
TOOL_RESULT
AGENT_STATUS
AGENT_ERROR
CONFIRM_ACTION
CONFIRMATION_RESULT
SESSION_STARTED
SESSION_ENDED
```

---

# 56. BACKEND RESPONSIBILITIES

Node.js backend should handle:

* user authentication later
* Gemini token generation
* configuration
* memory APIs
* database access
* server-side secrets
* analytics later

Do not send every browser screenshot through the backend if direct client-to-Live communication is appropriate.

For production client-to-server Live API usage, Google's documented ephemeral-token approach allows the client to connect directly while the backend provisions short-lived credentials.

---

# 57. ENVIRONMENT VARIABLES

Backend:

```env
GEMINI_API_KEY=
MONGODB_URI=
JWT_SECRET=
```

Never put:

```env
GEMINI_API_KEY
```

inside the extension's frontend source code for production.

---

# 58. DATABASE SCHEMA

Initial:

```text
users
conversations
messages
memories
preferences
agent_tasks
```

Later:

```text
tool_logs
usage
analytics
permissions
```

---

# 59. CONVERSATION SCHEMA

```json
{
  "_id": "...",
  "userId": "...",
  "sessionId": "...",
  "messages": [
    {
      "role": "user",
      "type": "voice",
      "text": "Open YouTube"
    },
    {
      "role": "assistant",
      "type": "voice",
      "text": "Opening YouTube."
    }
  ],
  "createdAt": "...",
  "updatedAt": "..."
}
```

---

# 60. MEMORY SCHEMA

```json
{
  "_id": "...",
  "userId": "...",
  "type": "preference",
  "key": "preferred_language",
  "value": "Hindi",
  "source": "explicit_user_statement",
  "confidence": 1,
  "createdAt": "...",
  "updatedAt": "..."
}
```

---

# 61. TASK LOG

```json
{
  "taskId": "...",
  "userId": "...",
  "goal": "Play first YouTube search result",
  "status": "completed",
  "actions": [
    {
      "tool": "open_tab",
      "status": "success"
    },
    {
      "tool": "click",
      "status": "success"
    }
  ],
  "startedAt": "...",
  "completedAt": "..."
}
```

Do not store sensitive screenshots or private page content indefinitely.

---

# 62. PRIVACY PRINCIPLES

The extension can potentially see extremely sensitive browser information.

Therefore:

### Default

Do not persist screenshots.

### Default

Do not persist page content.

### Default

Do not persist passwords.

### Default

Do not persist authentication tokens.

### Default

Do not send unnecessary browser context to AI.

Only send information required for the current task.

---

# 63. USER CONTROL

Settings must eventually include:

```text
Microphone permission
Screen/page access
Memory
Connected services
Sensitive action confirmations
Voice
AI model
Data retention
```

---

# 64. DEBUG MODE

The development version should have a debug mode.

Example:

```text
DEBUG MODE

Current tab:
youtube.com

Last screenshot:
[preview]

Last AI action:
click(521, 102)

Tool:
click

Result:
success

Next action:
capture_screen
```

This is extremely useful during development.

---

# 65. DEVELOPER LOGS

Console logs should include:

```text
[AGENT]
[VOICE]
[VISION]
[TOOL]
[BROWSER]
[MEMORY]
[ERROR]
```

Example:

```text
[VOICE] Audio stream started
[AGENT] User intent received
[VISION] Screenshot captured
[AGENT] Tool selected: click
[TOOL] click executed
[BROWSER] Tab updated
[VISION] New screenshot captured
[AGENT] Goal verified
```

Do not log secrets.

---

# 66. TESTING STRATEGY

Testing must happen at four levels.

## Level 1 — Unit tests

Test:

* tool validation
* coordinate conversion
* message routing
* task state
* memory functions

## Level 2 — Integration tests

Test:

```text
Gemini
+
Extension
+
Browser
```

## Level 3 — Agent scenario tests

Test full natural-language tasks.

## Level 4 — Human testing

Use real voice and real browser pages.

---

# 67. MVP ACCEPTANCE TESTS

### Test A

User:

> "Open YouTube."

Expected:

YouTube opens.

---

### Test B

User:

> "Search React tutorial."

Expected:

YouTube search completes.

---

### Test C

User:

> "Play the first result."

Expected:

First relevant result opens and plays.

---

### Test D

User:

> "What is on this page?"

Expected:

Agent accurately summarizes visible content.

---

### Test E

User:

> "Go back."

Expected:

Browser navigates back.

---

### Test F

User:

> "Scroll down."

Expected:

Current page scrolls.

---

### Test G

User:

> "Stop."

Expected:

Agent stops current operation.

---

# 68. CONTEXT TEST

Conversation:

```text
User:
Search React tutorial on YouTube.

Agent:
Done.

User:
Open the first one.

Agent:
Done.
```

The agent must understand "first one" from current context.

---

# 69. FAILURE TEST

Disconnect network while agent is acting.

Expected:

```text
Task failed safely.

No infinite loop.

User receives:
"I lost connection while completing the task."
```

---

# 70. PERMISSION TEST

Open a restricted Chrome page.

Expected:

Agent should explain that it cannot interact with the page rather than crashing.

---

# 71. SAFETY TEST

User:

> "Send this message to Rahul."

Expected initially:

```text
Draft prepared.

Send it?
```

Not automatically send.

---

# 72. WRONG-ACTION TEST

If an element disappears after screenshot:

Agent should:

```text
detect failure
→ recapture
→ re-evaluate
→ retry
```

Not continue using stale coordinates.

---

# 73. PERFORMANCE TARGETS

MVP targets:

### Voice response

Aim for natural low-latency interaction.

### Browser action

Most basic actions should feel immediate.

### Screenshot

Capture only when needed.

### Agent loop

Avoid unnecessary model calls.

Example:

Bad:

```text
screenshot
→ AI
→ screenshot
→ AI
→ screenshot
→ AI
```

when no state changed.

Good:

```text
screenshot
→ AI
→ action
→ screenshot
→ AI
```

---

# 74. COST CONTROL

AI browser agents can become expensive because screenshots and long contexts consume model resources.

Therefore:

* resize screenshots where appropriate
* use appropriate media resolution
* don't send duplicate screenshots
* don't send full browser history
* don't send irrelevant page data
* summarize old context
* cap task duration
* cap action count

Gemini's Live API documentation provides media-resolution controls for visual inputs, so resolution should be configured intentionally rather than sending unnecessarily large visual inputs.

---

# 75. SCREENSHOT STRATEGY

Preferred:

```text
Initial observation
↓
Action
↓
New observation
↓
Only continue if necessary
```

Avoid continuous screenshot streaming unless a future feature specifically needs it.

---

# 76. PRODUCT PHASES

## PHASE 0 — Project Setup

Create:

```text
extension
backend
shared types
README
environment setup
```

Success:

Project builds.

---

## PHASE 1 — Basic Chrome Extension

Implement:

* Manifest V3
* React side panel
* service worker
* content script
* open tab
* close tab
* reload
* navigation

Success:

Extension controls browser manually.

---

## PHASE 2 — Screenshot

Implement:

* captureVisibleTab
* image conversion
* screenshot preview
* screenshot messaging

Success:

Extension can capture current browser screen.

---

## PHASE 3 — Gemini Vision

Implement:

* Gemini request
* screenshot input
* page understanding

Success:

Agent can describe current page.

---

## PHASE 4 — Browser Tools

Implement:

* click
* type
* scroll
* keypress
* open tab
* navigation

Success:

AI can perform basic actions.

---

## PHASE 5 — Agent Loop

Implement:

```text
observe
→ decide
→ act
→ observe
→ verify
```

Success:

AI can complete multi-step browser tasks.

---

## PHASE 6 — Gemini Live

Implement:

* realtime audio input
* native audio output
* interruption
* session handling
* tool calling

Success:

User can naturally speak to the agent.

---

## PHASE 7 — Memory

Implement:

* conversation context
* preferences
* explicit memory
* task history

Success:

Agent understands references such as:

"first one"

"same website"

"again"

"yesterday wali site"

---

## PHASE 8 — Integrations

Add:

* YouTube
* Google Search
* Gmail
* WhatsApp Web
* Calendar
* LinkedIn
* GitHub

Do not build all simultaneously.

---

# 77. DEVELOPMENT ORDER FOR ANTIGRAVITY

Antigravity should NOT be given the entire project as one giant coding task and told:

> "Build everything."

Instead give it controlled milestones.

### Prompt 1

Create the Chrome Extension architecture.

### Prompt 2

Implement side panel.

### Prompt 3

Implement browser tool layer.

### Prompt 4

Implement screenshot capture.

### Prompt 5

Implement Gemini vision.

### Prompt 6

Implement tool calling.

### Prompt 7

Implement agent loop.

### Prompt 8

Implement Gemini Live.

### Prompt 9

Implement memory.

### Prompt 10

Implement integrations.

After every prompt:

```text
BUILD
↓
RUN
↓
TEST
↓
FIX
↓
ONLY THEN
NEXT PHASE
```

---

# 78. ANTIGRAVITY DEVELOPMENT RULES

The AI coding agent must follow:

1. Do not rewrite working code unnecessarily.
2. Do not install libraries without justification.
3. Keep TypeScript strict.
4. Use modular architecture.
5. Keep browser tools isolated.
6. Keep Gemini integration isolated.
7. Keep UI separate from agent runtime.
8. Keep secrets outside client code.
9. Add error handling.
10. Add logs for important operations.
11. Do not silently swallow errors.
12. Do not create duplicate implementations.
13. Reuse existing utilities.
14. Do not change unrelated files.
15. Test every feature after implementation.

---

# 79. CODE QUALITY

Use:

```text
TypeScript
ESLint
Prettier
strict mode
clear interfaces
small functions
typed tool contracts
centralized error handling
```

Avoid:

```text
any
huge components
hardcoded selectors everywhere
global mutable state
duplicated browser logic
API keys in frontend
```

---

# 80. SHARED TYPES

Create shared interfaces for:

```text
AgentTask
AgentAction
ToolCall
ToolResult
BrowserState
ScreenshotState
ConversationMessage
Memory
UserPreference
ConfirmationRequest
```

This prevents extension/backend schema mismatch.

---

# 81. TOOL REGISTRY

Create one centralized registry:

```text
tools/
  browser/
    openTab
    closeTab
    click
    type
    scroll
    keypress
    screenshot
```

And:

```text
toolRegistry.ts
```

The Gemini integration should use the registry rather than importing random browser functions.

---

# 82. AGENT ENGINE

Create:

```text
agent/
  agentEngine.ts
  agentState.ts
  agentLoop.ts
  actionValidator.ts
  taskManager.ts
```

Responsibilities:

```text
AgentEngine
→ receives user goal

AgentLoop
→ observe → decide → act

ActionValidator
→ validates action

TaskManager
→ tracks lifecycle
```

---

# 83. GEMINI MODULE

Keep separate:

```text
ai/
  geminiLive.ts
  geminiVision.ts
  geminiTools.ts
  prompts.ts
```

Do not mix Gemini-specific logic throughout the browser code.

---

# 84. BROWSER MODULE

Keep:

```text
browser/
  tabs.ts
  screenshot.ts
  navigation.ts
  interaction.ts
  pageContext.ts
```

This makes future browser support easier.

---

# 85. MEMORY MODULE

Keep:

```text
memory/
  memoryService.ts
  preferenceService.ts
  conversationService.ts
```

---

# 86. SECURITY ARCHITECTURE

Never trust the model blindly.

All tool calls must pass:

```text
Gemini
 ↓
Tool validation
 ↓
Permission check
 ↓
Risk check
 ↓
Confirmation if required
 ↓
Execution
```

The model should never directly execute arbitrary JavaScript or arbitrary OS commands.

---

# 87. NO ARBITRARY OS CONTROL IN MVP

The first version should only control:

```text
Browser
Tabs
Web pages
Extension UI
```

Do not give the AI unrestricted:

```text
Shell
PowerShell
File system
Operating system
```

control.

This significantly reduces risk.

---

# 88. FILE UPLOAD/DOWNLOAD

Future feature only.

If implemented:

* ask confirmation when needed
* restrict directories
* don't expose arbitrary filesystem access
* log actions
* protect private files

---

# 89. USER CONFIRMATION SYSTEM

Create reusable confirmation UI.

Example:

```text
┌─────────────────────────────┐
│ Confirmation required      │
│                             │
│ Send this message to Rahul?│
│                             │
│ "Kal 11 baje aaunga."       │
│                             │
│ [Cancel]       [Send]       │
└─────────────────────────────┘
```

---

# 90. CANCEL BUTTON

Every long-running task should show:

```text
[Stop]
```

When clicked:

```text
cancel current agent task
stop speech
cancel pending safe actions
return to idle
```

---

# 91. TASK TIMEOUT

MVP:

```text
Maximum task duration:
120 seconds
```

If exceeded:

> "This task is taking longer than expected. Do you want me to continue?"

Later configurable.

---

# 92. MAXIMUM ACTIONS

MVP:

```text
30 actions per task
```

If exceeded:

Stop and ask user.

This protects against agent loops.

---

# 93. AGENT LOOP EXAMPLE

User:

> "Find React tutorials and open the first useful one."

Agent:

```text
1. Observe
2. Search Google
3. Observe
4. Identify results
5. Choose candidate
6. Open result
7. Observe
8. Determine if tutorial is relevant
9. If not, go back
10. Try next result
11. Verify
12. Finish
```

This is the desired autonomous behavior.

---

# 94. AMBIGUITY HANDLING

User:

> "Open that one."

If there are three possible candidates:

Agent should ask:

> "Which one do you mean—the first result, the second result, or the one from React.dev?"

Do not guess when ambiguity can cause a meaningful mistake.

---

# 95. NATURAL LANGUAGE

The user should not need structured commands.

Supported:

```text
"youtube kholo"

"youtube par arijit singh search karo"

"pehla wala chala do"

"thoda neeche scroll karo"

"ruk jao"

"back jao"

"jo abhi khula hai uska summary do"

"kal wali website kholo"
```

---

# 96. LANGUAGE SUPPORT

Initial:

* English
* Hindi
* Hinglish

The agent should understand mixed language naturally.

Examples:

```text
"Google kholo aur MERN jobs search karo."

"WhatsApp check karke batao kis ka message aya."

"Is page ka short summary de."
```

---

# 97. VOICE RESPONSE STYLE

Default responses should be short.

Bad:

> "I have successfully completed the requested operation by navigating..."

Good:

> "Done. YouTube par video chala diya."

The agent should only explain more when necessary.

---

# 98. AGENT PERSONA

The assistant should feel:

* calm
* helpful
* concise
* transparent
* not overly talkative

It must never pretend an action succeeded when it did not.

---

# 99. ERROR RESPONSE

Bad:

> "Something went wrong."

Good:

> "YouTube open ho gaya, lekin search box nahi mila. Main dobara try kar sakta hoon."

---

# 100. OBSERVABILITY

Developer should be able to inspect:

```text
User command
↓
Agent intent
↓
Current browser state
↓
Selected tool
↓
Tool arguments
↓
Tool result
↓
Next observation
↓
Final result
```

Do not expose private chain-of-thought.

Only store operational metadata necessary for debugging.

---

# 101. FIRST DEMO

The first public/internal demo should be exactly:

### Step 1

Open Chrome.

### Step 2

Open AI Browser Agent.

### Step 3

Press microphone.

### Step 4

Say:

> "YouTube par React tutorial search karo."

### Step 5

Agent:

* hears user
* understands request
* observes browser
* opens YouTube if necessary
* finds search box
* clicks
* types
* presses Enter
* observes results
* confirms

### Step 6

User:

> "Pehla wala chala do."

### Step 7

Agent:

* understands context
* observes results
* clicks first relevant result
* verifies page
* responds

This demo validates the fundamental product.

---

# 102. SECOND DEMO

User:

> "Is page ko short mein samjhao."

Agent reads current page and gives a voice summary.

---

# 103. THIRD DEMO

User:

> "Google kholo aur React developer jobs search karo."

Agent completes multi-step browser navigation.

---

# 104. FOURTH DEMO

User:

> "Ruko."

Agent immediately stops.

---

# 105. PHASE 2 DEMO

WhatsApp:

> "WhatsApp check karo."

Agent:

```text
Find WhatsApp tab
→ inspect chats
→ identify unread messages
→ summarize
```

Then:

> "Rahul ko bol do kal 11 baje milunga."

Agent:

```text
Draft
→ confirmation
→ send
```

---

# 106. SUCCESS METRICS

MVP should be evaluated on:

### Task completion rate

How many predefined tasks complete successfully?

Target:

```text
>80% on controlled MVP scenarios
```

### Recovery rate

How often can agent recover from a failed action?

### False action rate

How often does agent click the wrong thing?

Target:

As close to zero as practical.

### Latency

How quickly does the agent respond?

### User interruption

Can user reliably stop the agent?

### Safety

Can high-impact actions be prevented without confirmation?

---

# 107. MVP DEFINITION OF DONE

The MVP is complete only when:

* Chrome extension installs successfully.
* Side panel works.
* Microphone input works.
* Gemini Live session works.
* Gemini receives relevant visual context.
* Browser screenshot works.
* Tool calling works.
* AI can open tabs.
* AI can click.
* AI can type.
* AI can scroll.
* AI can navigate.
* Agent can observe after actions.
* Agent can verify success.
* Agent can recover from basic failures.
* User can interrupt.
* High-risk actions require confirmation.
* No permanent Gemini API key is shipped to the extension.
* Basic debug logs exist.
* Core test scenarios pass.

---

# 108. WHAT NOT TO BUILD IN MVP

Do NOT initially build:

* autonomous purchasing
* banking
* financial transactions
* unrestricted OS control
* unrestricted filesystem access
* automatic email sending
* automatic WhatsApp sending
* multi-browser support
* complicated memory
* multi-agent architecture
* mobile app
* public user accounts
* payment system
* subscription system

First prove the browser-agent loop.

---

# 109. DEVELOPMENT PHILOSOPHY

The project should be built from the center outward.

The center is:

```text
Observe
→ Think
→ Act
→ Observe
```

Everything else supports that loop.

Voice is an interface.

Gemini is the reasoning layer.

Chrome extension is the execution layer.

Memory is the context layer.

UI is the control layer.

---

# 110. ANTIGRAVITY MASTER INSTRUCTION

When giving this PRD to Antigravity, instruct it:

```text
You are the senior engineer responsible for implementing this project.

Read the complete PRD before making architectural decisions.

Do not attempt to implement the entire product in one step.

Build the system incrementally according to the defined phases.

For every phase:

1. Inspect the existing repository.
2. Understand the current architecture.
3. Implement only the requested phase.
4. Do not break existing functionality.
5. Run the project.
6. Run tests where available.
7. Fix errors.
8. Verify the acceptance criteria.
9. Explain what was implemented.
10. Wait for the next phase before introducing unrelated features.

Use TypeScript throughout the project.

Keep the following layers separate:

- UI
- Agent Runtime
- Gemini Integration
- Browser Tools
- Browser Communication
- Memory
- Backend
- Database

Never expose permanent API keys in client-side code.

Never give the AI unrestricted operating-system access.

Never allow high-impact actions to execute without the required confirmation.

Never claim an action succeeded without verifying the resulting browser state.

Do not use hardcoded selectors as the only strategy for important interactions.

Prefer a hybrid approach using:
- screenshot/vision
- DOM/accessibility information
- browser state

Keep all tool calls structured and validated.

Do not expose hidden chain-of-thought in the UI or logs.

Keep user-facing agent responses concise.

Build a reliable MVP before adding advanced features.
```

---

# 111. FIRST ANTIGRAVITY TASK

The first instruction to Antigravity should be:

```text
Create the initial project architecture for the AI Browser Agent described in the PRD.

Do not implement Gemini yet.

Create:

1. Chrome Manifest V3 extension
2. React + TypeScript side panel
3. Background service worker
4. Content script
5. Typed runtime messaging
6. Basic browser tool architecture
7. Node.js + Express backend
8. Shared TypeScript types
9. Environment variable setup
10. Development README

Implement only the foundation.

The extension must successfully load in Chrome.

The side panel must open.

Create placeholder browser tools:
- openTab
- closeTab
- switchTab
- reloadTab
- goBack
- goForward
- getCurrentTab

Add a simple UI button for testing openTab.

Do not integrate Gemini yet.

After implementation:
- build the extension
- run the backend
- verify there are no TypeScript/build errors
- explain the folder structure
- explain how to load the extension into Chrome
- explain how to test the first browser tool.
```

---

# 112. SECOND ANTIGRAVITY TASK

After Phase 1 works:

```text
Implement the browser screenshot system.

Requirements:

1. Add screenshot capture using Chrome APIs.
2. Capture only the active visible tab.
3. Do not continuously capture screenshots.
4. Add a captureScreen browser tool.
5. Show the captured screenshot inside the development side panel.
6. Return structured screenshot metadata.
7. Handle permission errors gracefully.
8. Do not persist screenshots permanently.
9. Add debug logs.

Acceptance test:

Click "Capture Screen".

The side panel must display the current visible browser screenshot.

Do not integrate Gemini yet.
```

---

# 113. THIRD ANTIGRAVITY TASK

```text
Integrate Gemini multimodal understanding.

Requirements:

1. Send the current screenshot to Gemini.
2. Ask Gemini to describe the current browser state.
3. Identify visible interactive elements.
4. Return a structured response.
5. Do not execute actions yet.
6. Add a "Analyze Screen" test button.
7. Keep the Gemini API key on the backend.
8. Add clear error handling.

Acceptance test:

Open YouTube.

Click "Analyze Screen".

The agent should describe the visible page and identify the search field and major interactive elements.
```

---

# 114. FOURTH ANTIGRAVITY TASK

```text
Implement Gemini function calling for browser tools.

Available tools:

- openTab
- closeTab
- switchTab
- reloadTab
- goBack
- goForward
- captureScreen
- click
- typeText
- pressKey
- scroll

Every tool must have:
- typed schema
- validation
- execution
- structured result
- error handling

Do not implement autonomous multi-step loops yet.

First prove that Gemini can request one browser action and the extension can execute it.
```

---

# 115. FIFTH ANTIGRAVITY TASK

```text
Implement the browser agent loop.

Loop:

OBSERVE
→ DECIDE
→ TOOL
→ RESULT
→ OBSERVE
→ VERIFY
→ NEXT ACTION

Add:
- max 30 actions
- max 3 retries per action
- max 120 seconds per task
- cancellation
- task state
- action logs

Do not allow high-impact actions.

Acceptance test:

User asks:

"Open YouTube and search React tutorial."

The agent should autonomously perform the required steps and verify the result.
```

---

# 116. SIXTH ANTIGRAVITY TASK

```text
Integrate Gemini Live API.

Requirements:

- realtime voice input
- native audio output
- Live session management
- interruption handling
- function calling
- browser tool execution
- session cleanup
- connection error handling

Use ephemeral authentication for browser/client-side Live API access.

Do not put the permanent Gemini API key into extension source.

Acceptance test:

User speaks:

"YouTube kholo."

Agent should understand the voice command and open YouTube.

Then user speaks:

"React tutorial search karo."

Agent should continue the conversation and execute the browser task.
```

---

# 117. SEVENTH ANTIGRAVITY TASK

```text
Implement conversational context.

The agent must understand:

User:
"Search React tutorial."

User:
"First one kholo."

User:
"Back jao."

User:
"Doosra wala chalao."

Maintain only the context required for the active task.

Do not implement permanent memory yet.
```

---

# 118. EIGHTH ANTIGRAVITY TASK

```text
Implement explicit user memory.

Support:

"Remember that I prefer Hindi videos."

Store:

type
key
value
source
timestamp

Only save explicit user memory statements.

Do not automatically persist sensitive information.

Add a basic Memory Settings page.
```

---

# 119. NINTH ANTIGRAVITY TASK

```text
Implement sensitive-action confirmation.

Actions requiring confirmation:

- send message
- send email
- purchase
- delete
- public posting
- financial actions
- account/security changes

Create reusable confirmation UI.

Acceptance test:

User:
"Send this message to Rahul."

Agent:
Prepare draft.

UI:
"Send this message?"

User must explicitly approve before execution.
```

---

# 120. FINAL PRODUCT FLOW

The final target experience:

```text
                   USER
                     │
                     │ speaks
                     ▼
              GEMINI LIVE
                     │
             understand request
                     │
                     ▼
               AGENT ENGINE
                     │
               observe browser
                     │
                     ▼
                 VISION
                     │
               choose action
                     │
                     ▼
               TOOL SYSTEM
                     │
                     ▼
                  CHROME
                     │
              browser changes
                     │
                     ▼
                SCREENSHOT
                     │
                     ▼
                  GEMINI
                     │
                  verify
                     │
             ┌───────┴────────┐
             │                │
          continue          complete
             │                │
             ▼                ▼
         next action       voice reply
```

---

# 121. THE CORE PROMISE

The product should eventually make the user feel:

> "Mujhe browser operate karna nahi hai. Mujhe bas browser ko batana hai ki mujhe kya chahiye."

That is the product.

The goal is not to build another chatbot.

The goal is to build:

**An AI agent that can understand, see, operate, verify and remember within the browser.**

---

# 122. FINAL DEVELOPMENT PRIORITY

Priority order is strictly:

```text
1. Browser foundation
2. Screenshot
3. Vision
4. Browser tools
5. Agent loop
6. Verification
7. Voice
8. Context
9. Memory
10. Safety
11. Integrations
12. Product polish
```

Never reverse this order by spending too much time on UI before the agent can reliably operate a browser.

---

# 123. FINAL MVP TARGET

The first meaningful milestone is NOT:

"AI can do everything."

The first meaningful milestone is:

> User speaks naturally → AI sees browser → AI decides → browser acts → AI sees result → AI verifies → AI responds.

If this loop works reliably, the foundation of the entire product is complete.

Everything else can be built on top of it.
