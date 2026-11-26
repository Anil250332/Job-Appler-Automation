# PROJECT STATE

## Reliability review and fixes — 2026-11-25

Review found partial-text clicks against parent elements, guessed selectors without a DOM map, non-editable typing falsely succeeding, double-submit paths, missing result/error feedback, unenforced retry limits, cancellation races and text-only responses incorrectly classified as completed. Live and push-to-talk voice also bypassed the autonomous verification loop; push-to-talk returned a placeholder transcript.

The existing extension/service architecture is retained. All UI browser goals now run through one runtime. Added matching screenshot/DOM observations, snapshot-scoped control IDs, stale tab/page rejection, strict unique targeting, native form setters, dropdown/checkbox tools, actual error feedback, bounded requests, repeated/no-progress limits and cancellation/approval lifecycle fixes. The planner must explicitly finish with current-page evidence or report a blocker. Completion is re-observed before being accepted. Voice requests pass their complete goal into this same runtime.

Validation: backend and frontend TypeScript/Vite builds; runtime/planner regression suite; real headless Edge fixture covering target ambiguity, parent/hidden/covered controls, stale targets, controlled-input native setter behavior, dropdowns, checkboxes and single submission. Tests use mocked model decisions and local HTML, not a live Gemini API or a real job application. See the latest CHANGELOG entry for the exact changed-file inventory.

Limitations: file upload, login/CAPTCHA and embedded-frame controls require manual handling. Synthetic events are not trusted input on every site. Page-change detection is evidence for the planner, not a deterministic proof of semantic goal completion. The model still decides whether a page quote proves the user's goal. A task that blocks must be restarted after providing the missing details/manual step. No new runtime dependencies were added.

The current runtime limit is 30 actions and 10 minutes of active work, with up to 3 failed/unchanged attempts. Earlier phase summaries below describe the previous implementation and limits.

## Project
AI Browser Agent

## Current Completed Milestones
- [x] **Phase 0 & 1**: Initial Chrome Manifest V3 Foundation, Side Panel UI, Service Worker, Content Script & Backend Layered Architecture.
- [x] **Phase 2**: Browser Screenshot System (`captureVisibleTab`, metadata chips, modal preview).
- [x] **Phase 3**: Gemini Multimodal Vision Integration (`/api/vision/analyze`, element recognition).
- [x] **Phase 4**: Gemini Function Calling & In-Page DOM Interaction Tools (`click`, `typeText`, `scroll`, `pressKey`).
- [x] **Phase 5**: Autonomous Multi-step Browser Agent Loop (`/api/agent/step`, verification & loop protection with 30 max actions, 120s timeout).
- [x] **Phase 6**: Gemini 3.8 Live API Bidirectional Voice Integration (Real-time 16kHz PCM streaming WebSocket gateway at `/ws/live`, native 24kHz audio playback, barge-in interruption handling, live browser tool execution, configurable models via `.env`).
- [x] **Phase 7 & 8**: Contextual & Explicit Memory System (Persistent User Preferences in `data/memories.json`, multi-turn conversation session history, system prompt memory injection, side panel Memory & Preferences Manager).
- [x] **Phase 9**: High-Risk Action Confirmation UI & Dialog Safeguards (`SafetyService` risk classifier, `waiting_confirmation` task state, interactive Approval/Rejection card for sensitive browser actions).

## Implemented Architecture Overview

### 1. Shared Types (`shared/types/index.ts`)
- Strongly typed contracts across frontend and backend: `ToolName`, `ToolCall`, `ToolResult`, `ScreenshotData`, `InteractiveElement`, `ScreenAnalysisResult`, `AgentTask`, `AgentActionLog`, `AgentStepRequest`, `AgentStepResponse`, `VoiceProcessRequest`, `VoiceProcessResponse`, `EphemeralTokenResponse`, `MemoryItem`, `ConversationMessage`, `ActionConfirmation`.

### 2. Backend (`backend/`)
- Strict Layered Architecture: `Routes ➔ Controller ➔ Service ➔ Repository ➔ Database (MongoDB Atlas / JSON file) & Gemini API`.
- **Database Layer**: MongoDB Atlas integration via Mongoose ([mongo.connection.ts](file:///c:/project/ai-browser-agent/backend/src/db/mongo.connection.ts), [memory.model.ts](file:///c:/project/ai-browser-agent/backend/src/db/models/memory.model.ts)) with graceful fallback to local JSON file.
- **Safety Classifier (`src/services/safety.service.ts`)**: Evaluates click targets and form submissions for irreversible or sensitive operations (e.g., payments, orders, deletions, messaging).
- Endpoints:
  - `GET /api/health`: Service status & health check.
  - `GET /api/auth/token`: Ephemeral session token generation.
  - `GET /api/memory`: Fetch saved user memories & preferences.
  - `POST /api/memory`: Create or update explicit memory item.
  - `DELETE /api/memory/:id`: Delete a saved memory.
  - `POST /api/vision/analyze`: Screen observation & UI control analysis.
  - `POST /api/agent/decide`: Single-action tool call reasoning with safety check & memory injection.
  - `POST /api/agent/step`: Multi-step goal planning, verification, safety check & memory injection.
  - `POST /api/voice/process`: Multimodal voice recognition, reasoning & speech response.

### 3. Chrome Extension (`frontend/`)
- **VoiceEngine (`src/voice/voiceEngine.ts`)**: Push-to-talk recording (`MediaRecorder`), speech synthesis, user interruption handling.
- **AgentRuntime (`src/agent/agentRuntime.ts`)**: Autonomous client loop with pause/resume support for sensitive action approval (`approvePendingAction()`, `rejectPendingAction()`), loop safeguards (`MAX_ACTIONS=30`, `MAX_TASK_DURATION=120s`, `MAX_RETRIES=3`, `stopTask()` cancellation), memory & conversation context support.
- **ToolRegistry & Browser Tools (`src/tools/`)**: `openTab`, `closeTab`, `switchTab`, `reloadTab`, `goBack`, `goForward`, `getCurrentTab`, `getTabs`, `captureScreen`, `click`, `typeText`, `pressKey`, `scroll`.
- **Side Panel UI (`src/sidepanel/App.tsx`, `App.css`)**:
  - Nav tabs: **Agent Console** vs **Memory & Preferences**.
  - **Sensitive Action Approval Card**: Gold/red animated alert card with formatted parameters, risk level badge, and one-click "Approve & Execute" vs "Reject Action" controls.
  - **Memory & Preferences Tab**: Live CRUD memory items, quick preset buttons (language, coding focus, Hinglish voice), and current session conversation history transcript.
  - Glowing Voice Assistant Card with recording and speaking indicators.
  - AI Command Center with presets and autonomous loop trigger.
  - Real-time Task Tracker with step timeline and Stop button.
  - Visual Screen Observation panel with thumbnail and full-resolution modal.
  - Live Activity Stream logging all events.

## Next Milestone
- **Phase 10 / Final Polish & Packaging**: End-to-end user testing, comprehensive automated health checks, production extension packaging (`dist/` zip bundle ready for developer mode / Chrome Web Store).
