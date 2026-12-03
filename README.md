# AI Browser Agent 🌐🤖

## Browser reliability update (2026-11-25)

Text commands, Run Agent, push-to-talk browser requests and live voice browser requests now use the same observation-driven runtime. Each step captures a matching screenshot and structured page state, selects an observed control, executes one action, and inspects the next page state. A plain model reply cannot mark a task complete. Completion requires a quote from the page and a fresh observation confirming that the page has not changed.

For job applications, supply the role/company and applicant details explicitly in the goal or saved memories. The planner inspects job details, follows Apply, fills known details and checks each form step. Missing answers, login/CAPTCHA, resume upload and inaccessible controls are reported as blockers. Existing submission confirmation is retained. After approval, the same observed page/target must still be valid; otherwise the action is rejected. An application is complete only when a submission confirmation is observed.

New tools: `observeBrowser`, `navigate`, `selectOption`, `setChecked`. The planner also has tab listing/switching/closing and page reading. Clicks and typing use snapshot-scoped element IDs; ambiguous labels, hidden/disabled/covered controls and stale page/tab bindings are rejected. Native dropdowns, checkboxes, radio buttons, text fields and open shadow roots are supported. Embedded frames, closed shadow roots, native file dialogs and sites requiring trusted input remain limitations; this is not unrestricted OS/browser control.

Build and reload **both** components after updating:

```powershell
npm run build
npm run dev:backend
```

Reload the unpacked extension from `frontend/dist` in the browser's Extensions page, then refresh the job-site tab to load the updated content script. Use **Run Agent** with a concrete goal. Provide missing details or complete any reported manual step before starting the goal again.

Run `npm test` to build and run the runtime/planner tests and a local headless Chromium form fixture. `npm run test:unit` runs the unit suite alone; `npm run test:browser` uses the existing frontend build. The browser test defaults to installed Edge on Windows; set `TEST_BROWSER` to another Chromium executable when needed. The test needs loopback access to its isolated headless browser. No API key or real job submission is used in these tests. Live Gemini decisions and a real ATS application still need integration testing.

Current limits: 30 actions, 10 minutes of active task time (approval waiting excluded), 3 repeated/failed/unchanged attempts. Stop aborts planning and prevents subsequent actions; an already-dispatched browser action cannot be undone. The page settling check is bounded, so continuously changing pages can stop with an observation error rather than proceeding blindly.

Implementation references: [Chrome Tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs), [Gemini function calling](https://ai.google.dev/gemini-api/docs/function-calling).

An autonomous, voice-enabled AI browser assistant built for Google Chrome (Manifest V3), powered by Google Gemini Live multimodal AI, React, TypeScript, and Node.js Express.

---

## 🌟 Key Capabilities

1. **🎙️ Voice Interaction (Push-to-Talk)**:
   - Speak commands naturally in Hindi, English, or Hinglish (e.g. *"YouTube kholo"*, *"Arijit Singh search karo"*, *"Scroll down"*).
   - Audio transcription & reasoning with multimodal Gemini.
   - Natural spoken vocal confirmations with instant user interruption handling.

2. **👁️ Visual Screen Observation**:
   - High-fidelity on-demand screen captures using Chrome's `captureVisibleTab`.
   - Multimodal Gemini Vision screen understanding: identifies page types, input fields, buttons, videos, and suggested next actions.
   - Expandable high-res modal viewer & live metadata chips.

3. **🤖 Autonomous Multi-Step Agent Loop**:
   - Executes multi-step goals autonomously: $\text{Observe} \rightarrow \text{Plan} \rightarrow \text{Act} \rightarrow \text{Observe} \rightarrow \text{Verify} \rightarrow \text{Finish}$.
   - **Loop Protection & Safety**: Cap of 30 actions per task, 120s timeout, max 3 retries, and emergency **Stop** button.

4. **⚡ Browser Tool Layer**:
   - `openTab`, `closeTab`, `switchTab`, `reloadTab`, `goBack`, `goForward`, `getCurrentTab`, `getTabs`.
   - In-page DOM interactions: `click`, `typeText` (with auto-submit), `scroll`, `pressKey`.

5. **🛡️ Ephemeral Token Security**:
   - Backend short-lived session token provisioning prevents exposing permanent Gemini API keys to client-side code.

---

## 🏗 System Architecture

```text
ai-browser-agent/
├── shared/                   # Shared TypeScript definitions & contracts
│   └── types/index.ts        # Tool schemas, Action types, Message contracts
├── backend/                  # Layered Express Node.js Service
│   ├── src/
│   │   ├── config/           # Environment and server configuration
│   │   ├── routes/           # API endpoints (Routes layer)
│   │   │   ├── index.ts      # API router aggregator
│   │   │   ├── health.route.ts
│   │   │   ├── vision.route.ts
│   │   │   ├── agent.route.ts
│   │   │   ├── voice.route.ts
│   │   │   └── auth.route.ts
│   │   ├── controllers/      # Request handlers & validation (Controller layer)
│   │   ├── services/         # Business logic (Service layer)
│   │   ├── repositories/     # AI & DB queries (Repository layer)
│   │   ├── db/               # Gemini API client & DB persistence
│   │   └── server.ts         # Server entrypoint
│   ├── package.json
│   └── tsconfig.json
├── frontend/                 # Chrome Extension (Manifest V3)
│   ├── public/
│   │   └── manifest.json     # Chrome Extension Manifest V3 configuration
│   ├── src/
│   │   ├── agent/            # Autonomous Agent Loop Runtime & Safeguards
│   │   ├── voice/            # Push-to-Talk VoiceEngine & Speech Synthesis
│   │   ├── background/       # Service Worker & Message Router
│   │   ├── content/          # Content scripts (DOM & Page interactions)
│   │   ├── tools/            # Isolated browser automation tools
│   │   │   ├── browser/      # Tabs, Navigation, Interaction, Screenshot
│   │   │   └── toolRegistry.ts# Central typed tool execution registry
│   │   ├── services/         # Backend API client
│   │   ├── messaging/        # Typed runtime message bus client
│   │   └── sidepanel/        # React + TypeScript Side Panel UI
│   ├── sidepanel.html        # Extension Side Panel entry HTML
│   ├── vite.config.ts        # Multi-entry Vite bundler config
│   ├── package.json
│   └── tsconfig.json
├── PROJECT_STATE.md          # Current project state & roadmap progress
├── CHANGELOG.md              # Detailed version history
└── README.md
```

---

## 📡 Backend API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health status & uptime |
| `GET` | `/api/auth/token` | Ephemeral short-lived session token generation |
| `POST` | `/api/vision/analyze` | Multimodal screenshot observation & UI analysis |
| `POST` | `/api/agent/decide` | Single-action tool decision via Gemini Function Calling |
| `POST` | `/api/agent/step` | Multi-step autonomous planning & goal verification |
| `POST` | `/api/voice/process` | Spoken audio transcription, tool calling & vocal reply |

---

## 🚀 Getting Started

### 1. Setup & Installation

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Configure Backend Environment

Copy `.env.example` to `.env` inside `backend/` and set your Gemini API key:

```env
PORT=3001
NODE_ENV=development
GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. Running Backend Server

```bash
cd backend
npm run dev
# Server will start on http://localhost:3001
```

### 4. Building Chrome Extension

```bash
cd frontend
npm run build
# The compiled extension will be output to frontend/dist/
```

### 5. Loading Extension in Google Chrome

1. Open **Google Chrome** and navigate to `chrome://extensions/`.
2. Enable **Developer mode** (toggle at top right corner).
3. Click **Load unpacked** (top left).
4. Select the `c:\project\ai-browser-agent\frontend\dist` folder.
5. Click on the extension icon in Chrome toolbar to open the **Side Panel**.

---

## 🧪 Testing Features

1. **Voice Control**: Click the glowing **Microphone** button, speak *"YouTube kholo"* or *"Search React tutorial"*, and click mic again to execute and hear spoken feedback.
2. **Autonomous Multi-Step Goal**: In the Command bar, click *"🚀 Autonomous: YouTube & Search React"* or type a custom goal, then click **Run Agent**. Watch the agent open the tab, type in the search bar, verify the results, and mark completion.
3. **Screen Observation**: Click **"✨ Analyze Screen"** to see Gemini breakdown of visible UI elements and page summaries.
#   J o b - A p p l e r  
 