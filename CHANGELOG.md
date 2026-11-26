# CHANGELOG

## Browser observation and job-application reliability — 2026-11-25

- Replaced screenshot-only guessed targeting in the main UI paths with matching screen/DOM observations and exact, snapshot-scoped controls.
- Reject ambiguous, hidden, disabled, covered, disconnected and stale targets; use native setters for controlled fields and a single form-submit path.
- Added current-tab navigation, dropdown selection and checkbox/radio state tools. Exposed tab/page tools to the autonomous planner.
- Require explicit completion evidence and a fresh final observation. Missing information/unsupported controls return blocked status instead of false success.
- Feed actual tool results/errors and observed changes back to planning. Enforce retries, no-progress/action/time limits and cancellation during planning or approval. Keep existing submission review and validate the approved target before dispatch.
- Route normal text, push-to-talk and live voice browser goals through the same runtime; replace placeholder spoken goals with actual transcriptions.
- Add regression tests and a real Chromium DOM fixture without adding dependencies. The fixture uses an isolated temporary browser profile and no real applications.

Changed source/documentation files (generated `backend/dist` and `frontend/dist` are rebuilt):

- `shared/types/index.ts`
- `shared/types/observation.ts` (new)
- `backend/src/types/index.ts`
- `backend/src/repositories/agent.repository.ts`
- `backend/src/repositories/voice.repository.ts`
- `backend/src/services/agentLoop.service.ts`
- `backend/src/services/groundedAction.service.ts` (new)
- `backend/src/services/safety.service.ts`
- `backend/src/services/liveGateway.service.ts`
- `backend/src/services/voice.service.ts`
- `frontend/src/agent/agentRuntime.ts`
- `frontend/src/content/index.ts`
- `frontend/src/content/observation.ts` (new)
- `frontend/src/tools/browser/interaction.ts`
- `frontend/src/tools/browser/observation.ts` (new)
- `frontend/src/tools/browser/tabs.ts`
- `frontend/src/tools/toolRegistry.ts`
- `frontend/src/services/api.ts`
- `frontend/src/voice/liveVoiceClient.ts`
- `frontend/src/sidepanel/App.tsx`
- `tests/agent.test.ts` (new)
- `tests/browser.test.cjs` (new)
- `package.json`
- `README.md`
- `PROJECT_STATE.md`
- `CHANGELOG.md`

## [Phase 6 Upgrade - Gemini 3.8 Live Multimodal WebSocket & Configurable Models] - 2026-09-26

### Added
- Integrated Gemini 3.8 Live API (`gemini-3.8-live` / `BidiGenerateContent`) via bidirectional WebSocket Gateway (`backend/src/services/liveGateway.service.ts` at `/ws/live`).
- Added full `.env` model configurability: `GEMINI_LIVE_MODEL` (default: `gemini-3.8-live`) and `GEMINI_MODEL` (default: `gemini-2.5-flash`).
- Created Client-side Web Audio Streamer ([liveVoiceClient.ts](file:///c:/project/ai-browser-agent/frontend/src/voice/liveVoiceClient.ts)):
  - 16kHz 16-bit PCM continuous microphone audio streaming.
  - 24kHz PCM native voice playback with buffer scheduling.
  - Interruption / Barge-in detection (clears audio buffer queue when user speaks).
  - Real-time Function Calling over WebSocket dispatching in-page actions (`openTab`, `click`, `typeText`, `scroll`).
- Added Live Streaming Mode UI button with state badges in Side Panel React UI.

## [Database - MongoDB Atlas & Multi-User Architecture] - 2026-09-26

### Added
- Installed `mongoose` and configured MongoDB Atlas connection manager in `backend/src/db/mongo.connection.ts`.
- Created Multi-User Mongoose schema and model in `backend/src/db/models/memory.model.ts` with `userId`, `key`, `value`, `confidence`, and timestamps.
- Updated `MemoryRepository` (`backend/src/repositories/memory.repository.ts`) with dual-mode support: MongoDB Atlas when connected with fallback to local JSON database (`memories.json`).
- Updated `server.ts` to initialize database connection upon startup.
- Added `MONGODB_URI` environment variable in `backend/.env` and `config/index.ts`.

## [Phase 9 - High-Risk Action Confirmation UI & Dialog Safeguards] - 2026-09-26

### Added
- Implemented `SafetyService` in `backend/src/services/safety.service.ts`:
  - Automatically evaluates tool targets (click text, selectors, form input values) for sensitive and irreversible keywords (e.g., payments, orders, deletions, message sending, checkout).
  - Classifies risk levels (`medium` vs `high`) and constructs user-facing confirmation prompts.
- Integrated safety checks across `AgentLoopService` and `AgentService`:
  - Sets `requiresConfirmation: true` and pauses autonomous loop execution in `waiting_confirmation` task state.
- Enhanced `AgentRuntime` client loop in `frontend/src/agent/agentRuntime.ts`:
  - Added async approval resolution mechanism with `approvePendingAction()` and `rejectPendingAction()`.
  - Safely logs rejection and prevents irreversible actions when rejected by the user.
- Added animated **Action Approval Card** in Side Panel React UI (`App.tsx`, `App.css`):
  - Glowing gold/red warning banner displaying risk level, target tool, parameters, and dedicated "Approve & Execute" vs "Reject Action" buttons.

## [Phase 7 & 8 - Contextual & Explicit Memory System] - 2026-09-26

### Added
- Implemented full backend layered memory architecture adhering to `Routes ➔ Controller ➔ Service ➔ Repository ➔ Database (JSON file)`:
  - `backend/src/db/memory.db.ts`: Persistent storage in `backend/data/memories.json` with in-memory fallback.
  - `backend/src/repositories/memory.repository.ts`: Memory CRUD operations (`getAll`, `getByKey`, `save`, `delete`).
  - `backend/src/services/memory.service.ts`: Preference normalization and management.
  - `backend/src/controllers/memory.controller.ts`: Input validation and standard response format.
  - `backend/src/routes/memory.route.ts`: Endpoints (`GET /api/memory`, `POST /api/memory`, `DELETE /api/memory/:id`).
- Updated Backend AI Services (`agent.service.ts`, `agentLoop.service.ts`, `voice.service.ts`):
  - Context injection: User memories and preferences + session conversation history automatically injected into Gemini system instructions.
- Frontend Memory & Context Management:
  - Added `BackendApiClient.getMemories()`, `addMemory()`, `deleteMemory()`.
  - Updated `agentRuntime.ts` to accept and forward `memories` and `conversationHistory`.
  - Added **Memory & Preferences** navigation tab with live CRUD interface, quick preset chips, and chronological session transcript tracker.

## [Phase 6 - Gemini Live Voice Integration] - 2026-09-26

### Added
- Implemented client-side `VoiceEngine` in `frontend/src/voice/voiceEngine.ts`:
  - Push-to-talk audio recording via `MediaRecorder`.
  - Native speech synthesis with voice output.
  - User interruption & cancel handling.
- Implemented backend Voice Processing & Ephemeral Token Provisioning:
  - `Routes`: `POST /api/voice/process` and `GET /api/auth/token`.
  - `Controller`: `VoiceController.processVoice` and `AuthController.getEphemeralToken`.
  - `Service`: `VoiceService.processVoiceInput` with multimodal audio ingestion.
  - `Repository`: `VoiceRepository.processVoiceWithTools`.
- Enhanced Side Panel React UI:
  - Added glowing **Voice Assistant Card** with recording animation, status messages, and speaking indicator.
  - Full voice-driven tool execution with spoken vocal confirmations.

## [Phase 5 - Autonomous Multi-Step Agent Loop] - 2026-09-26

### Added
- Implemented autonomous multi-step client runtime in `frontend/src/agent/agentRuntime.ts`:
  - Observe ➔ Decide ➔ Act ➔ Verify ➔ Finish loop.
  - Safeguards & Loop Protection: `MAX_ACTIONS = 30`, `MAX_TASK_DURATION_MS = 120s`, `MAX_RETRIES = 3`.
  - Instant task cancellation (`stopTask()`).
- Implemented backend Multi-Step Planning & Goal Verification pipeline (`POST /api/agent/step`).
- Enhanced Side Panel React UI with **"🚀 Run Agent"** and **Task Progress Tracker**.

## [Phase 4 - Gemini Tool Calling & Execution] - 2026-09-26

### Added
- Implemented in-page DOM interaction tools in `frontend/src/tools/browser/interaction.ts` (`click`, `typeText`, `pressKey`, `scroll`).
- Registered all interaction tools in centralized `ToolRegistry`.
- Implemented backend Gemini Function Calling engine (`POST /api/agent/decide`).
- Added **AI Command Center** in Side Panel React UI.

## [Phase 3 - Gemini Vision Integration] - 2026-09-26

### Added
- Added `ScreenAnalysisResult`, `InteractiveElement`, and `AnalyzeScreenRequest` type contracts.
- Implemented backend Gemini multimodal vision pipeline (`POST /api/vision/analyze`).
- Added `BackendApiClient` and **"✨ Analyze Screen"** button.

## [Phase 2 - Browser Screenshot System] - 2026-09-26

### Added
- Implemented `captureScreen` tool in `frontend/src/tools/browser/screenshot.ts`.
- Registered `captureScreen` in centralized `ToolRegistry`.
- Added **Screen Observation** panel.

## [Phase 1 - Initial Foundation] - 2026-09-26

### Added
- Created shared TypeScript definitions in `shared/types/index.ts`.
- Setup Chrome Extension (Manifest V3) in `frontend/`.
- Setup Node.js + Express backend in `backend/`.
