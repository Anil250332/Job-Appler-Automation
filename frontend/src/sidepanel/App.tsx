import React, { useState, useEffect } from 'react';
import { ExtensionClient } from '../messaging/client';
import { BackendApiClient } from '../services/api';
import { agentRuntime, MAX_ACTIONS } from '../agent/agentRuntime';
import { voiceEngine } from '../voice/voiceEngine';
import { liveVoiceClient, LiveVoiceState } from '../voice/liveVoiceClient';
import { 
  TabInfo, 
  ToolResult, 
  ScreenshotData, 
  ScreenAnalysisResult, 
  AgentDecision, 
  AgentTask,
  MemoryItem,
  ConversationMessage,
  AiProvider
} from '@shared/types/index';
import { 
  Compass, 
  ExternalLink, 
  RotateCw, 
  ArrowLeft, 
  ArrowRight, 
  Globe, 
  Activity, 
  CheckCircle2, 
  AlertCircle,
  Play,
  Camera,
  Eye,
  X,
  Clock,
  Maximize2,
  Sparkles,
  Layers,
  ArrowUpRight,
  Bot,
  Zap,
  Square,
  FastForward,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Brain,
  Trash2,
  Plus,
  ShieldAlert
} from 'lucide-react';
import './App.css';

interface ActivityLogItem {
  id: string;
  toolName: string;
  status: 'success' | 'error' | 'pending';
  message: string;
  time: string;
}

export const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<'console' | 'memory'>('console');
  const [aiProvider, setAiProvider] = useState<AiProvider>(
    () => (localStorage.getItem('ai_provider') as AiProvider) || 'mercury3'
  );
  const [originUrl, setOriginUrl] = useState<string>('');
  const [activeTab, setActiveTab] = useState<TabInfo | null>(null);
  const [customUrl, setCustomUrl] = useState('https://www.youtube.com');
  const [naturalCommand, setNaturalCommand] = useState('');
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [executingAI, setExecutingAI] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [liveVoiceState, setLiveVoiceState] = useState<LiveVoiceState>('idle');
  const [voiceStatus, setVoiceStatus] = useState<string>('Click to speak');
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [lastScreenshot, setLastScreenshot] = useState<ScreenshotData | null>(null);
  const [analysis, setAnalysis] = useState<ScreenAnalysisResult | null>(null);
  const [lastDecision, setLastDecision] = useState<AgentDecision | null>(null);
  const [activeTask, setActiveTask] = useState<AgentTask | null>(null);
  const [pendingSingleConfirmation, setPendingSingleConfirmation] = useState<AgentDecision | null>(null);
  const [showImageModal, setShowImageModal] = useState(false);

  // Memory & Conversation State (Phase 7 & 8)
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [conversationHistory, setConversationHistory] = useState<ConversationMessage[]>([]);
  const [newMemKey, setNewMemKey] = useState('');
  const [newMemVal, setNewMemVal] = useState('');

  const addLog = (toolName: string, status: 'success' | 'error' | 'pending', message: string) => {
    const newLog: ActivityLogItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      toolName,
      status,
      message,
      time: new Date().toLocaleTimeString()
    };
    setLogs((prev) => [newLog, ...prev.slice(0, 49)]);
  };

  const refreshActiveTab = async () => {
    try {
      const result = await ExtensionClient.executeTool<Record<string, never>, TabInfo>('getCurrentTab', {});
      if (result.success && result.data) {
        setActiveTab(result.data);
      }
    } catch {
      // Ignored if sidepanel opened without tab context
    }
  };

  const loadMemories = async () => {
    try {
      const items = await BackendApiClient.getMemories();
      setMemories(items);
    } catch {
      // Backend may be starting
    }
  };

  useEffect(() => {
    refreshActiveTab();
    loadMemories();
    addLog('system', 'success', 'Extension side panel ready');
  }, []);

  const handleCaptureScreen = async () => {
    setLoading(true);
    addLog('captureScreen', 'pending', 'Capturing visible browser screen...');

    try {
      const result = await ExtensionClient.executeTool<Record<string, never>, ScreenshotData>('captureScreen', {});
      if (result.success && result.data) {
        setLastScreenshot(result.data);
        addLog('captureScreen', 'success', `Captured screen (${result.data.width || '100%'}x${result.data.height || '100%'}) for: ${result.data.title}`);
      } else {
        addLog('captureScreen', 'error', `Capture failed: ${result.error?.message || 'Unknown error'}`);
      }
    } catch (err) {
      addLog('captureScreen', 'error', `Exception: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzeScreen = async () => {
    setAnalyzing(true);
    addLog('geminiVision', 'pending', 'Sending screen to Gemini Vision for analysis...');

    try {
      let currentScreen = lastScreenshot;
      if (!currentScreen) {
        addLog('captureScreen', 'pending', 'Taking fresh screenshot for analysis...');
        const capResult = await ExtensionClient.executeTool<Record<string, never>, ScreenshotData>('captureScreen', {});
        if (capResult.success && capResult.data) {
          currentScreen = capResult.data;
          setLastScreenshot(capResult.data);
        } else {
          throw new Error(capResult.error?.message || 'Failed to capture screenshot');
        }
      }

      const result = await BackendApiClient.analyzeScreen({
        screenshot: currentScreen.dataUrl,
        url: currentScreen.url,
        title: currentScreen.title
      });

      setAnalysis(result);
      addLog('geminiVision', 'success', `Identified page: ${result.pageType} (${result.interactiveElements.length} elements found)`);
    } catch (err) {
      addLog('geminiVision', 'error', `Analysis error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemKey.trim() || !newMemVal.trim()) return;
    try {
      await BackendApiClient.addMemory(newMemKey.trim(), newMemVal.trim());
      addLog('memory', 'success', `Saved memory preference: "${newMemKey.trim()}"`);
      setNewMemKey('');
      setNewMemVal('');
      await loadMemories();
    } catch (err) {
      addLog('memory', 'error', `Failed to save memory: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDeleteMemory = async (id: string, keyName: string) => {
    try {
      await BackendApiClient.deleteMemory(id);
      addLog('memory', 'success', `Deleted memory: "${keyName}"`);
      await loadMemories();
    } catch (err) {
      addLog('memory', 'error', `Failed to delete memory: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleExecuteAICommand = async (commandToRun?: string) => {
    setExecutingAI(true);
    setLastDecision(null);
    try { await handleStartAutonomousTask(commandToRun); }
    finally { setExecutingAI(false); }
  };

  const handleApproveSingleDecision = async () => {
    if (!pendingSingleConfirmation?.toolCall) return;
    const { name, params } = pendingSingleConfirmation.toolCall;
    setPendingSingleConfirmation(null);
    addLog('safety', 'success', `User approved action: ${name}. Executing...`);
    try {
      const toolResult = await ExtensionClient.executeTool(name, params);
      if (toolResult.success) {
        addLog('geminiAgent', 'success', `Tool ${name} executed successfully!`);
        setTimeout(refreshActiveTab, 600);
      } else {
        addLog('geminiAgent', 'error', `Tool execution failed: ${toolResult.error?.message}`);
      }
    } catch (err) {
      addLog('geminiAgent', 'error', `Tool execution error: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleRejectSingleDecision = () => {
    if (pendingSingleConfirmation) {
      addLog('safety', 'error', `User rejected action: ${pendingSingleConfirmation.toolCall?.name}`);
      setPendingSingleConfirmation(null);
    }
  };

  const handleStartAutonomousTask = async (goalToRun?: string, customOrigin?: string) => {
    const goal = (goalToRun || naturalCommand).trim();
    if (!goal) return;
    const effectiveOrigin = customOrigin ?? (originUrl.trim() || undefined);

    setLoading(true);
    const userMsg: ConversationMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      type: 'text',
      text: goal,
      timestamp: Date.now()
    };
    const updatedHistory = [...conversationHistory, userMsg];
    setConversationHistory(updatedHistory);

    try {
      const task = await agentRuntime.startTask(
        goal,
        {
          onTaskUpdate: (updatedTask) => {
            setActiveTask(updatedTask);
          },
          onLog: (tool, status, message) => {
            addLog(tool, status, message);
          }
        },
        {
          memories,
          conversationHistory: updatedHistory,
          provider: aiProvider,
          originUrl: effectiveOrigin
        }
      );

      if (task.finalResponse) {
        setConversationHistory((prev) => [
          ...prev,
          {
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            role: 'assistant',
            type: 'text',
            text: task.finalResponse!,
            timestamp: Date.now()
          }
        ]);
      }
      await refreshActiveTab();
    } catch (err) {
      addLog('agentEngine', 'error', `Task failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleStopTask = () => {
    agentRuntime.stopTask();
    voiceEngine.stopSpeaking();
    setIsSpeaking(false);
    addLog('agentEngine', 'pending', 'User clicked Stop. Halting autonomous agent...');
  };

  const handleToggleVoice = async () => {
    if (isSpeaking) {
      voiceEngine.stopSpeaking();
      setIsSpeaking(false);
      setVoiceStatus('Speech cancelled');
      addLog('voiceLive', 'pending', 'Voice playback interrupted by user');
      return;
    }

    if (!isRecording) {
      try {
        await voiceEngine.startRecording();
        setIsRecording(true);
        setVoiceStatus('🔴 Recording... Click mic when done speaking');
        addLog('voiceLive', 'pending', 'Audio recording active. Speak your command in Hindi/English...');
      } catch (err) {
        addLog('voiceLive', 'error', `Microphone access error: ${err instanceof Error ? err.message : String(err)}`);
        setVoiceStatus('Microphone error');
      }
    } else {
      setIsRecording(false);
      setVoiceStatus('⚡ Processing audio with Gemini Multimodal...');
      addLog('voiceLive', 'pending', 'Audio captured. Sending to Gemini...');

      try {
        const audio = await voiceEngine.stopRecording();

        let screenshotUrl: string | undefined = undefined;
        try {
          const capRes = await ExtensionClient.executeTool<Record<string, never>, ScreenshotData>('captureScreen', {});
          if (capRes.success && capRes.data) screenshotUrl = capRes.data.dataUrl;
        } catch {
          // non-blocking
        }

        const userMsg: ConversationMessage = {
          id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role: 'user',
          type: 'voice',
          text: '[Spoken Voice Command]',
          timestamp: Date.now()
        };
        const updatedHistory = [...conversationHistory, userMsg];
        setConversationHistory(updatedHistory);

        const voiceRes = await BackendApiClient.processVoice({
          audioBase64: audio.base64,
          mimeType: audio.mimeType,
          screenshot: screenshotUrl,
          currentUrl: activeTab?.url,
          currentTitle: activeTab?.title,
          memories,
          conversationHistory: updatedHistory
        });

        const reply = voiceRes.replyText || 'Command processed.';
        setNaturalCommand(voiceRes.transcript || reply);
        setVoiceStatus(`🤖 ${reply}`);
        addLog('voiceLive', 'success', `Gemini Voice: ${reply}`);

        setConversationHistory((prev) => [
          ...prev,
          {
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            role: 'assistant',
            type: 'voice',
            text: reply,
            timestamp: Date.now()
          }
        ]);

        // Speak response aloud
        setIsSpeaking(true);
        voiceEngine.speak(reply, () => {
          setIsSpeaking(false);
          setVoiceStatus('Click to speak');
        });

        // Re-plan the spoken goal with a fresh observation; never dispatch a blind voice tool.
        if (voiceRes.toolCall) {
          if (!voiceRes.transcript?.trim()) throw new Error('No clear transcript. Please repeat the browser goal.');
          await handleStartAutonomousTask(voiceRes.transcript);
        }
      } catch (err) {
        addLog('voiceLive', 'error', `Voice processing failed: ${err instanceof Error ? err.message : String(err)}`);
        setVoiceStatus('Voice processing error');
      }
    }
  };

  const handleToggleLiveVoice = async () => {
    if (liveVoiceClient.active) {
      liveVoiceClient.stop();
      setIsLiveMode(false);
      setLiveVoiceState('idle');
      setVoiceStatus('Live session ended');
      addLog('voiceLive', 'pending', 'Gemini Live bidirectional session ended');
      return;
    }

    try {
      setIsLiveMode(true);
      setLiveVoiceState('connecting');
      setVoiceStatus('Connecting to Gemini Live API...');
      addLog('voiceLive', 'pending', 'Connecting to Gemini Live bidirectional WebSocket stream...');

      liveVoiceClient.setCallbacks({
        onStateChange: (state, message) => {
          setLiveVoiceState(state);
          if (message) setVoiceStatus(message);
        },
        onTranscript: (text) => {
          setNaturalCommand(text);
          addLog('voiceLive', 'success', `Gemini Live: ${text}`);
        },
        onTaskUpdate: task => setActiveTask(task),
        taskOptions: { memories, conversationHistory },
        onToolExecuted: (toolName) => {
          addLog('voiceLive', 'pending', `Executing live tool: ${toolName}`);
          setTimeout(refreshActiveTab, 500);
        },
        onError: (err) => {
          addLog('voiceLive', 'error', `Gemini Live Error: ${err}`);
          setVoiceStatus('Live connection error');
          setIsLiveMode(false);
        }
      });

      await liveVoiceClient.start();
    } catch (err) {
      addLog('voiceLive', 'error', `Failed to start Gemini Live: ${err instanceof Error ? err.message : String(err)}`);
      setVoiceStatus('Live error');
      setIsLiveMode(false);
    }
  };

  const handleOpenTab = async (url: string) => {
    setLoading(true);
    addLog('openTab', 'pending', `Opening URL: ${url}`);

    try {
      const result: ToolResult = await ExtensionClient.executeTool('openTab', { url, active: true });
      if (result.success) {
        addLog('openTab', 'success', `Successfully opened tab: ${url}`);
        await refreshActiveTab();
      } else {
        addLog('openTab', 'error', `Failed: ${result.error?.message || 'Unknown error'}`);
      }
    } catch (err) {
      addLog('openTab', 'error', `Exception: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleNavigation = async (tool: 'goBack' | 'goForward' | 'reloadTab') => {
    setLoading(true);
    addLog(tool, 'pending', `Executing ${tool}...`);
    try {
      const result = await ExtensionClient.executeTool(tool, {});
      if (result.success) {
        addLog(tool, 'success', `Executed ${tool} successfully`);
        setTimeout(refreshActiveTab, 500);
      } else {
        addLog(tool, 'error', `Failed ${tool}: ${result.error?.message}`);
      }
    } catch (err) {
      addLog(tool, 'error', `Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="brand-info">
          <div className="brand-logo">
            <Compass size={20} />
          </div>
          <div>
            <h1 className="brand-title">AI Browser Agent</h1>
            <span className="brand-subtitle">Manifest V3 Runtime</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <select
            aria-label="AI Model Provider"
            value={aiProvider}
            onChange={(e) => {
              const next = e.target.value as AiProvider;
              setAiProvider(next);
              localStorage.setItem('ai_provider', next);
            }}
            style={{
              background: '#1e293b',
              color: '#e2e8f0',
              border: '1px solid #334155',
              borderRadius: '6px',
              padding: '4px 6px',
              fontSize: '11px',
              cursor: 'pointer'
            }}
          >
            <option value="mercury3">Mercury 3 (Fast)</option>
            <option value="gemini">Gemini</option>
          </select>
          <div className="status-badge">
            <span className="status-dot"></span>
            Ready
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="nav-tabs">
        <button
          className={`nav-tab-btn ${currentView === 'console' ? 'active' : ''}`}
          onClick={() => setCurrentView('console')}
        >
          <Bot size={13} /> Agent Console
        </button>
        <button
          className={`nav-tab-btn ${currentView === 'memory' ? 'active' : ''}`}
          onClick={() => setCurrentView('memory')}
        >
          <Brain size={13} /> Memory &amp; Preferences ({memories.length})
        </button>
      </div>

      {/* Body Content */}
      <main className="app-body">
        {currentView === 'console' ? (
          <>
            {/* Active Tab Card */}
            <section className="section-card">
              <div className="section-title">
                <Globe size={14} /> Active Browser Tab
              </div>
              <div className="tab-info-box">
                {activeTab?.favIconUrl && (
                  <img src={activeTab.favIconUrl} alt="tab-icon" className="tab-icon" />
                )}
                <div className="tab-details">
                  <div className="tab-title">{activeTab?.title || 'No active tab selected'}</div>
                  <div className="tab-url">{activeTab?.url || 'chrome://'}</div>
                </div>
                <button
                  className="tool-btn"
                  style={{ padding: '6px 8px' }}
                  title="Refresh Tab Info"
                  onClick={refreshActiveTab}
                  disabled={loading}
                >
                  <RotateCw size={13} />
                </button>
              </div>
            </section>

            <section className="section-card" aria-label="Job application">
              <div style={{ display: 'flex', gap: '6px', marginBottom: '8px', alignItems: 'center' }}>
                <input
                  type="text"
                  value={originUrl}
                  onChange={(e) => setOriginUrl(e.target.value)}
                  placeholder="Origin Point URL (auto-uses current tab)"
                  style={{
                    flex: 1,
                    background: '#0f172a',
                    color: '#e2e8f0',
                    border: '1px solid #334155',
                    borderRadius: '6px',
                    padding: '5px 8px',
                    fontSize: '11px'
                  }}
                />
                <button
                  type="button"
                  className="tool-btn"
                  style={{ padding: '5px 8px', fontSize: '11px', whiteSpace: 'nowrap' }}
                  onClick={() => activeTab?.url && setOriginUrl(activeTab.url)}
                  title="Use current active tab as Origin Point"
                >
                  Set Origin
                </button>
              </div>
              <button
                type="button"
                className="tool-btn primary"
                style={{ width: '100%' }}
                disabled={loading || executingAI || activeTask?.status === 'running' || activeTask?.status === 'waiting_confirmation'}
                onClick={() => {
                  const jobOrigin = originUrl.trim() || activeTab?.url || '';
                  if (!originUrl.trim() && jobOrigin) setOriginUrl(jobOrigin);
                  handleStartAutonomousTask(
                    'Continuously apply to jobs on the current tab until I stop you. Inspect the page first. If a job list is shown, skip any job already visited/applied and open the next unapplied job (if all visible jobs are already visited/applied, scroll down first). Click Apply; if recruiter questions, radio options, or dropdowns appear, pick a sensible or first available option and click Save/Next/Submit without waiting for me. After applying to a job (or if it is already applied), return to the job list (goBack, or closeTab/switchTab if it opened in a new tab), scroll if needed, and move to the next unapplied job. Do not stop or finish after one job.',
                    jobOrigin
                  );
                }}
              >
                Start Job Application
              </button>
              <small>Atakne par automatically Origin Point par wapas aakar continue karega.</small>
            </section>

            {/* AI Agent Natural Voice & Multimodal Command Center (Phase 4, 5, 6) */}
            <section className="section-card" style={{ border: '1px solid rgba(99, 102, 241, 0.4)' }}>
              <div className="section-title" style={{ color: '#a5b4fc', justifyContent: 'space-between' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Bot size={15} /> Voice &amp; AI Command Center
                </span>
                {isLiveMode && (
                  <span className="voice-speaking-badge" style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8', borderColor: '#38bdf8' }}>
                    <Zap size={12} /> Live: {liveVoiceState}
                  </span>
                )}
                {isSpeaking && !isLiveMode && (
                  <span className="voice-speaking-badge" onClick={handleToggleVoice} style={{ cursor: 'pointer' }}>
                    <Volume2 size={12} /> Speaking (Click to mute)
                  </span>
                )}
              </div>

              {/* Voice Interface Card (Gemini Live & Push-to-Talk) */}
              <div className={`voice-card ${isLiveMode ? 'live-active' : ''}`}>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', justifyContent: 'center' }}>
                  <button
                    className={`voice-mic-btn ${isLiveMode ? 'recording' : ''}`}
                    onClick={handleToggleLiveVoice}
                    style={{ background: isLiveMode ? 'linear-gradient(135deg, #ef4444, #f97316)' : 'linear-gradient(135deg, #6366f1, #8b5cf6)' }}
                    title={isLiveMode ? 'Click to disconnect Gemini Live' : 'Click to start Gemini Live bidirectional conversation'}
                  >
                    {isLiveMode ? <MicOff size={24} /> : <Zap size={24} />}
                  </button>
                  <button
                    className={`voice-mic-btn ${isRecording ? 'recording' : ''}`}
                    onClick={handleToggleVoice}
                    style={{ width: '42px', height: '42px' }}
                    title={isRecording ? 'Click to finish speaking' : 'Click to record push-to-talk command'}
                  >
                    {isRecording ? <MicOff size={18} /> : isSpeaking ? <VolumeX size={18} /> : <Mic size={18} />}
                  </button>
                </div>
                <div className="voice-status-text" style={{ color: isLiveMode ? '#38bdf8' : undefined }}>
                  {voiceStatus}
                </div>
                <div className="voice-hint-text">
                  {isLiveMode
                    ? '🟢 Gemini Live Active: Speak freely & interrupt anytime'
                    : isRecording
                    ? '🔴 Recording voice... Click mic when done speaking'
                    : '⚡ Click Purple Zap for Live Chat or Mic for Push-to-Talk'}
                </div>
              </div>

              <div className="ai-command-container" style={{ marginTop: '12px' }}>
                <form
                  className="ai-input-wrapper"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleExecuteAICommand();
                  }}
                >
                  <input
                    type="text"
                    className="ai-command-input"
                    placeholder="e.g. YouTube kholo aur React tutorial chalao..."
                    value={naturalCommand}
                    onChange={(e) => setNaturalCommand(e.target.value)}
                    disabled={activeTask?.status === 'running' || executingAI}
                  />
                  {(activeTask?.status === 'running' || activeTask?.status === 'waiting_confirmation') ? (
                    <button
                      type="button"
                      className="tool-btn stop-btn"
                      onClick={handleStopTask}
                      title="Stop Autonomous Agent Task"
                    >
                      <Square size={13} /> Stop
                    </button>
                  ) : (
                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button
                        type="button"
                        className="tool-btn primary"
                        onClick={() => handleStartAutonomousTask()}
                        disabled={!naturalCommand.trim() || executingAI}
                        title="Run full autonomous multi-step loop"
                      >
                        <FastForward size={13} /> Run Agent
                      </button>
                      <button
                        type="submit"
                        className="tool-btn"
                        disabled={!naturalCommand.trim() || executingAI}
                        title="Observe the page and execute the goal"
                      >
                        {executingAI ? <RotateCw size={13} className="spin" /> : <Zap size={13} />}
                      </button>
                    </div>
                  )}
                </form>

                <div className="example-chips-container">
                  <span
                    className="example-chip"
                    onClick={() => {
                      setNaturalCommand('Open YouTube and search React tutorial');
                      handleStartAutonomousTask('Open YouTube and search React tutorial');
                    }}
                  >
                    🚀 Autonomous: YouTube &amp; Search React
                  </span>
                  <span
                    className="example-chip"
                    onClick={() => {
                      setNaturalCommand('Open Google and search MERN Stack');
                      handleStartAutonomousTask('Open Google and search MERN Stack');
                    }}
                  >
                    🚀 Autonomous: Google Search
                  </span>
                  <span
                    className="example-chip"
                    onClick={() => {
                      setNaturalCommand('Scroll down');
                      handleExecuteAICommand('Scroll down');
                    }}
                  >
                    📜 Scroll Down
                  </span>
                </div>

                {/* Live Autonomous Task Progress Tracker */}
                {activeTask && (
                  <div className="task-tracker-card">
                    <div className="task-tracker-header">
                      <span className={`task-status-pill ${activeTask.status}`}>
                        {activeTask.status}
                      </span>
                      <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                        Steps: {activeTask.actions.length} / {MAX_ACTIONS}
                      </span>
                    </div>

                    <div className="task-goal-text">&ldquo;{activeTask.goal}&rdquo;</div>
                    <div className="task-current-step">
                      {activeTask.status === 'running' && <RotateCw size={11} className="spin" />}
                      {activeTask.currentStep}
                    </div>

                    {activeTask.finalResponse && (
                      <div style={{ fontSize: '11px', color: activeTask.status === 'completed' ? '#34d399' : '#fbbf24', fontWeight: 600 }}>
                        {activeTask.status === 'completed' ? '✓' : '•'} {activeTask.finalResponse}
                      </div>
                    )}

                    {activeTask.actions.length > 0 && (
                      <div className="task-steps-timeline">
                        {activeTask.actions.map((act) => (
                          <div key={act.stepNumber} className="timeline-item">
                            <span>
                              Step {act.stepNumber}: <strong>{act.toolName}</strong>
                            </span>
                            <span style={{ color: act.success ? 'var(--success)' : 'var(--danger)' }}>
                              {act.success ? '✓' : '✗'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Sensitive Action Approval Card (Autonomous Task) */}
                {activeTask?.pendingConfirmation && (
                  <div className="confirmation-card">
                    <div className="confirmation-header">
                      <span className="confirmation-title">
                        <ShieldAlert size={14} color="#fbbf24" /> Action Approval Required
                      </span>
                      <span className={`risk-level-badge ${activeTask.pendingConfirmation.riskLevel}`}>
                        {activeTask.pendingConfirmation.riskLevel} Risk
                      </span>
                    </div>
                    <div className="confirmation-prompt">
                      {activeTask.pendingConfirmation.prompt}
                    </div>
                    <div className="confirmation-details">
                      &gt; {activeTask.pendingConfirmation.toolName}({JSON.stringify(activeTask.pendingConfirmation.params)})
                    </div>
                    <div className="confirmation-actions">
                      <button
                        type="button"
                        className="confirmation-btn approve"
                        onClick={() => agentRuntime.approvePendingAction()}
                      >
                        <CheckCircle2 size={13} /> Approve &amp; Execute
                      </button>
                      <button
                        type="button"
                        className="confirmation-btn reject"
                        onClick={() => agentRuntime.rejectPendingAction()}
                      >
                        <X size={13} /> Reject Action
                      </button>
                    </div>
                  </div>
                )}

                {/* Sensitive Action Approval Card (Single AI Action) */}
                {pendingSingleConfirmation && (
                  <div className="confirmation-card">
                    <div className="confirmation-header">
                      <span className="confirmation-title">
                        <ShieldAlert size={14} color="#fbbf24" /> Action Approval Required
                      </span>
                      <span className={`risk-level-badge ${pendingSingleConfirmation.riskLevel || 'medium'}`}>
                        {pendingSingleConfirmation.riskLevel || 'medium'} Risk
                      </span>
                    </div>
                    <div className="confirmation-prompt">
                      {pendingSingleConfirmation.confirmationPrompt || 'This action is sensitive and requires your explicit approval.'}
                    </div>
                    {pendingSingleConfirmation.toolCall && (
                      <div className="confirmation-details">
                        &gt; {pendingSingleConfirmation.toolCall.name}({JSON.stringify(pendingSingleConfirmation.toolCall.params)})
                      </div>
                    )}
                    <div className="confirmation-actions">
                      <button
                        type="button"
                        className="confirmation-btn approve"
                        onClick={handleApproveSingleDecision}
                      >
                        <CheckCircle2 size={13} /> Approve &amp; Execute
                      </button>
                      <button
                        type="button"
                        className="confirmation-btn reject"
                        onClick={handleRejectSingleDecision}
                      >
                        <X size={13} /> Reject Action
                      </button>
                    </div>
                  </div>
                )}

                {lastDecision && !activeTask && !pendingSingleConfirmation && (
                  <div className="ai-thought-box">
                    <div className="ai-thought-label">AI Decision:</div>
                    <div>{lastDecision.thought}</div>
                    {lastDecision.toolCall && (
                      <div style={{ marginTop: '4px', color: '#93c5fd', fontFamily: 'monospace', fontSize: '10px' }}>
                        &gt; Called: <strong>{lastDecision.toolCall.name}</strong>({JSON.stringify(lastDecision.toolCall.params)})
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* Browser Tools Testing */}
            <section className="section-card">
              <div className="section-title">
                <Play size={14} /> Browser Tools Test
              </div>

              <div className="quick-buttons">
                <button
                  className="tool-btn primary"
                  onClick={() => handleOpenTab('https://www.youtube.com')}
                  disabled={loading}
                >
                  <ExternalLink size={14} /> Open YouTube
                </button>
                <button
                  className="tool-btn"
                  onClick={() => handleOpenTab('https://www.google.com')}
                  disabled={loading}
                >
                  <ExternalLink size={14} /> Open Google
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '12px' }}>
                <button
                  className="tool-btn"
                  onClick={() => handleNavigation('goBack')}
                  disabled={loading}
                  title="Navigate Back"
                >
                  <ArrowLeft size={13} /> Back
                </button>
                <button
                  className="tool-btn"
                  onClick={() => handleNavigation('goForward')}
                  disabled={loading}
                  title="Navigate Forward"
                >
                  <ArrowRight size={13} /> Forward
                </button>
                <button
                  className="tool-btn"
                  onClick={() => handleNavigation('reloadTab')}
                  disabled={loading}
                  title="Reload Tab"
                >
                  <RotateCw size={13} /> Reload
                </button>
              </div>

              <form
                className="custom-url-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (customUrl) handleOpenTab(customUrl);
                }}
              >
                <input
                  type="text"
                  className="url-input"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://example.com"
                  disabled={loading}
                />
                <button type="submit" className="tool-btn primary" disabled={loading || !customUrl}>
                  Open
                </button>
              </form>
            </section>

            {/* Visual Screen Observation & Gemini Vision (Phase 2 & 3) */}
            <section className="section-card">
              <div className="section-title" style={{ justifyContent: 'space-between' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Camera size={14} /> Screen Observation
                </span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    className="tool-btn"
                    style={{ padding: '4px 8px', fontSize: '11px' }}
                    onClick={handleCaptureScreen}
                    disabled={loading || analyzing}
                    title="Capture raw screenshot"
                  >
                    <Camera size={12} /> Capture
                  </button>
                  <button
                    className="tool-btn primary"
                    style={{ padding: '4px 10px', fontSize: '11px' }}
                    onClick={handleAnalyzeScreen}
                    disabled={loading || analyzing}
                    title="Send screen to Gemini Vision"
                  >
                    {analyzing ? (
                      <>
                        <RotateCw size={12} className="spin" /> Analyzing...
                      </>
                    ) : (
                      <>
                        <Sparkles size={12} /> Analyze Screen
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="screenshot-preview-container">
                {lastScreenshot ? (
                  <>
                    <div
                      className="screenshot-thumbnail-wrapper"
                      onClick={() => setShowImageModal(true)}
                      title="Click to view full screenshot"
                    >
                      <img src={lastScreenshot.dataUrl} alt="Screen capture" />
                      <div className="screenshot-overlay-hint">
                        <Maximize2 size={10} style={{ display: 'inline', marginRight: '4px' }} />
                        Click to enlarge
                      </div>
                    </div>

                    <div className="screenshot-meta">
                      <span className="meta-chip">
                        <Globe size={11} /> {lastScreenshot.title.slice(0, 24)}...
                      </span>
                      <span className="meta-chip">
                        <Clock size={11} /> {new Date(lastScreenshot.timestamp).toLocaleTimeString()}
                      </span>
                      {lastScreenshot.width && (
                        <span className="meta-chip">
                          <Eye size={11} /> {lastScreenshot.width}x{lastScreenshot.height}
                        </span>
                      )}
                    </div>

                    {/* Gemini Vision Analysis Results */}
                    {analysis && (
                      <div className="analysis-results-box">
                        <div className="analysis-header">
                          <span className="analysis-title">
                            <Sparkles size={13} /> AI Visual Understanding
                          </span>
                          <span className="page-type-tag">{analysis.pageType}</span>
                        </div>

                        <div className="analysis-summary">{analysis.summary}</div>

                        {analysis.interactiveElements.length > 0 && (
                          <>
                            <div className="elements-subheading">
                              <Layers size={11} style={{ display: 'inline', marginRight: '4px' }} />
                              Visible Interactive Controls ({analysis.interactiveElements.length})
                            </div>
                            <div className="interactive-elements-list">
                              {analysis.interactiveElements.map((el, idx) => (
                                <div key={idx} className="element-card">
                                  <span className={`element-type-badge ${el.type}`}>{el.type}</span>
                                  <div className="element-info">
                                    <div className="element-label">{el.label || el.id}</div>
                                    <div className="element-desc">{el.description}</div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </>
                        )}

                        {analysis.suggestedActions.length > 0 && (
                          <>
                            <div className="elements-subheading">Suggested Agent Actions</div>
                            <div className="suggested-actions-list">
                              {analysis.suggestedActions.map((action, idx) => (
                                <span key={idx} className="suggested-action-chip">
                                  <ArrowUpRight size={10} style={{ display: 'inline', marginRight: '3px' }} />
                                  {action}
                                </span>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="screenshot-placeholder">
                    <Camera size={24} style={{ opacity: 0.5 }} />
                    <span>No screenshot captured yet.</span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '10px' }}>
                      Click &ldquo;Analyze Screen&rdquo; to capture and understand the active page with Gemini.
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Activity & Logs */}
            <section className="section-card" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <div className="section-title">
                <Activity size={14} /> Activity Stream
              </div>
              <div className="activity-list">
                {logs.length === 0 ? (
                  <div className="activity-empty">No activity recorded yet</div>
                ) : (
                  logs.map((log) => (
                    <div key={log.id} className={`activity-item ${log.status}`}>
                      {log.status === 'success' ? (
                        <CheckCircle2 size={14} color="var(--success)" style={{ flexShrink: 0 }} />
                      ) : log.status === 'error' ? (
                        <AlertCircle size={14} color="var(--danger)" style={{ flexShrink: 0 }} />
                      ) : (
                        <RotateCw size={14} color="var(--accent-primary)" className="spin" style={{ flexShrink: 0 }} />
                      )}
                      <span className="activity-time">{log.time}</span>
                      <span className="activity-msg">
                        <strong>[{log.toolName}]</strong> {log.message}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </>
        ) : (
          /* Memory & Preferences View (Phase 7 & 8) */
          <>
            <section className="section-card">
              <div className="section-title" style={{ justifyContent: 'space-between' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Brain size={15} color="#818cf8" /> Persistent Memory &amp; Preferences
                </span>
                <span className="meta-chip" style={{ color: '#818cf8' }}>
                  {memories.length} item{memories.length === 1 ? '' : 's'}
                </span>
              </div>

              <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                These preferences are automatically injected into Gemini&apos;s system prompt across all autonomous runs and voice sessions.
              </p>

              {/* Memory List */}
              <div className="memory-list">
                {memories.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '16px', color: 'var(--text-muted)', fontSize: '12px' }}>
                    No memories saved yet. Add one below or tell the agent your preference via voice/text!
                  </div>
                ) : (
                  memories.map((mem) => (
                    <div key={mem.id} className="memory-item-card">
                      <div style={{ flex: 1 }}>
                        <div className="memory-key">{mem.key}</div>
                        <div className="memory-val">{mem.value}</div>
                        <div style={{ fontSize: '9px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Source: {mem.source} • {new Date(mem.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <button
                        className="memory-delete-btn"
                        onClick={() => handleDeleteMemory(mem.id, mem.key)}
                        title="Delete memory"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Add Memory Form */}
              <form className="memory-add-form" onSubmit={handleAddMemory}>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    type="text"
                    className="url-input"
                    placeholder="Preference Key (e.g. language_preference)"
                    value={newMemKey}
                    onChange={(e) => setNewMemKey(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <input
                    type="text"
                    className="url-input"
                    placeholder="Value (e.g. Hindi and English mix)"
                    value={newMemVal}
                    onChange={(e) => setNewMemVal(e.target.value)}
                    style={{ flex: 1.5 }}
                  />
                </div>
                <button
                  type="submit"
                  className="tool-btn primary"
                  disabled={!newMemKey.trim() || !newMemVal.trim()}
                  style={{ justifyContent: 'center' }}
                >
                  <Plus size={13} /> Add Explicit Preference
                </button>
              </form>

              {/* Quick Preset Chips */}
              <div style={{ marginTop: '12px' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '6px', fontWeight: 600 }}>
                  QUICK PRESETS
                </div>
                <div className="example-chips-container">
                  <span
                    className="example-chip"
                    onClick={() => {
                      setNewMemKey('preferred_search_engine');
                      setNewMemVal('Google');
                    }}
                  >
                    + Search Engine: Google
                  </span>
                  <span
                    className="example-chip"
                    onClick={() => {
                      setNewMemKey('coding_language_focus');
                      setNewMemVal('TypeScript and React');
                    }}
                  >
                    + Focus: TypeScript/React
                  </span>
                  <span
                    className="example-chip"
                    onClick={() => {
                      setNewMemKey('voice_accent');
                      setNewMemVal('Hinglish conversational tone');
                    }}
                  >
                    + Accent: Hinglish Conversational
                  </span>
                </div>
              </div>
            </section>

            {/* Conversation History Card */}
            <section className="section-card">
              <div className="section-title" style={{ justifyContent: 'space-between' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Bot size={15} /> Session Context ({conversationHistory.length} messages)
                </span>
                {conversationHistory.length > 0 && (
                  <button
                    className="tool-btn"
                    style={{ padding: '2px 8px', fontSize: '10px' }}
                    onClick={() => {
                      setConversationHistory([]);
                      addLog('memory', 'pending', 'Session conversation history cleared');
                    }}
                  >
                    Clear History
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '200px', overflowY: 'auto' }}>
                {conversationHistory.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '16px', color: 'var(--text-muted)', fontSize: '11px' }}>
                    No messages in current session yet.
                  </div>
                ) : (
                  conversationHistory.map((msg, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '8px 10px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        background: msg.role === 'user' ? 'rgba(99, 102, 241, 0.12)' : 'rgba(255, 255, 255, 0.04)',
                        border: `1px solid ${msg.role === 'user' ? 'rgba(99, 102, 241, 0.3)' : 'var(--border-subtle)'}`,
                        alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                        maxWidth: '90%'
                      }}
                    >
                      <strong style={{ color: msg.role === 'user' ? '#818cf8' : '#34d399', fontSize: '10px' }}>
                        {msg.role === 'user' ? 'User:' : 'Agent:'}
                      </strong>{' '}
                      {msg.text}
                    </div>
                  ))
                )}
              </div>
            </section>
          </>
        )}
      </main>

      {/* Full-Screen Image Preview Modal */}
      {showImageModal && lastScreenshot && (
        <div className="image-modal-backdrop" onClick={() => setShowImageModal(false)}>
          <div className="image-modal-header" onClick={(e) => e.stopPropagation()}>
            <span className="image-modal-title">{lastScreenshot.title}</span>
            <button
              className="tool-btn"
              style={{ padding: '4px 8px' }}
              onClick={() => setShowImageModal(false)}
            >
              <X size={14} /> Close
            </button>
          </div>
          <div className="image-modal-content" onClick={(e) => e.stopPropagation()}>
            <img src={lastScreenshot.dataUrl} alt="Full screen preview" />
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="app-footer">
        <span>Phase 2 Architecture</span>
        <span>Vision Pipeline Ready</span>
      </footer>
    </div>
  );
};

export default App;
