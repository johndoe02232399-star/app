import { useState, useEffect, useCallback, useRef, lazy, Suspense } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, useNavigate } from "react-router-dom";
import axios from "axios";
import { Scale, Brain, Code, GitBranch, FolderSearch, Activity, AlertTriangle, CheckCircle, XCircle, Play, Pause, RefreshCw, Eye, X, FileJson, Clock, Zap, Mic, MicOff, Trophy, Star, Target, Flame, Volume2, VolumeX, ChevronRight, Save, GitCommit, Map, Building2 } from "lucide-react";

// Lazy load Code City for performance
const CodeCity = lazy(() => import('./components/CodeCity'));

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// ==================== API Services ====================
const apiService = {
  getDashboardStats: () => axios.get(`${API}/dashboard/stats`),
  getEquilexCases: () => axios.get(`${API}/equilex/cases`),
  getModmindAgents: () => axios.get(`${API}/modmind/agents`),
  getSyntaxIssues: () => axios.get(`${API}/syntax/issues`),
  getGitStatus: () => axios.get(`${API}/git/status`),
  getFileWatcherStatus: () => axios.get(`${API}/filewatcher/status`),
  sendAgentCommand: (agentId, command, params = {}) => 
    axios.post(`${API}/modmind/agents/command`, { agent_id: agentId, command, params }),
  startCodeScan: (directoryPath, extensions = [".py", ".js", ".sh"]) =>
    axios.post(`${API}/syntax/scan`, { directory_path: directoryPath, extensions }),
  pollFileWatcher: () => axios.post(`${API}/filewatcher/poll`),
  processVoiceCommand: (commandText) => axios.post(`${API}/voice/command`, { command_text: commandText }),
  getGamificationStats: () => axios.get(`${API}/gamification/stats`),
  // Gemini AI endpoints
  geminiChat: (message, sessionId = null, context = "general") => 
    axios.post(`${API}/gemini/chat`, { message, session_id: sessionId, context, include_history: true }),
  geminiAnalyze: (content, analysisType, options = {}) =>
    axios.post(`${API}/gemini/analyze`, { content, analysis_type: analysisType, options }),
  geminiQuickAsk: (question) => axios.post(`${API}/gemini/quick-ask?question=${encodeURIComponent(question)}`),
  getGeminiSession: (sessionId) => axios.get(`${API}/gemini/sessions/${sessionId}`),
  clearGeminiSession: (sessionId) => axios.delete(`${API}/gemini/sessions/${sessionId}`),
  // Checkpoint endpoints
  createCheckpoint: (name, description = "", tags = []) =>
    axios.post(`${API}/checkpoint/create`, { name, description, tags }),
  listCheckpoints: () => axios.get(`${API}/checkpoint/list`),
  getCheckpoint: (id) => axios.get(`${API}/checkpoint/${id}`),
  diffCheckpoint: (id) => axios.post(`${API}/checkpoint/diff/${id}`),
  deleteCheckpoint: (id) => axios.delete(`${API}/checkpoint/${id}`),
};

// ==================== Tilt Navigation Hook ====================
const useTiltNavigation = (onTilt) => {
  const [tiltEnabled, setTiltEnabled] = useState(false);
  const [tiltData, setTiltData] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!tiltEnabled) return;

    const handleOrientation = (event) => {
      const { beta, gamma } = event; // beta: front-back, gamma: left-right
      const x = Math.max(-30, Math.min(30, gamma || 0));
      const y = Math.max(-30, Math.min(30, beta || 0));
      
      setTiltData({ x, y });
      
      // Trigger navigation on significant tilt
      if (Math.abs(gamma) > 25) {
        onTilt(gamma > 0 ? 'right' : 'left');
      }
      if (Math.abs(beta) > 40) {
        onTilt(beta > 0 ? 'down' : 'up');
      }
    };

    if (window.DeviceOrientationEvent) {
      window.addEventListener('deviceorientation', handleOrientation);
    }

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [tiltEnabled, onTilt]);

  return { tiltEnabled, setTiltEnabled, tiltData };
};

// ==================== Particle Effect Hook ====================
const useParticleEffect = () => {
  const [particles, setParticles] = useState([]);

  const triggerParticles = useCallback((count = 20) => {
    const newParticles = Array.from({ length: count }, (_, i) => ({
      id: Date.now() + i,
      left: Math.random() * 100,
      delay: Math.random() * 0.5,
    }));
    setParticles(newParticles);
    setTimeout(() => setParticles([]), 2500);
  }, []);

  return { particles, triggerParticles };
};

// ==================== Screen Shake Hook ====================
const useScreenShake = () => {
  const [shaking, setShaking] = useState(false);

  const triggerShake = useCallback(() => {
    setShaking(true);
    setTimeout(() => setShaking(false), 500);
  }, []);

  return { shaking, triggerShake };
};

// ==================== Voice Recognition Hook ====================
const useVoiceRecognition = () => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [isSupported, setIsSupported] = useState(false);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      setIsSupported(true);
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event) => {
        const current = event.resultIndex;
        const transcript = event.results[current][0].transcript;
        setTranscript(transcript);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
      };
    }
  }, []);

  const startListening = () => {
    if (recognitionRef.current && !isListening) {
      setTranscript("");
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  };

  return { isListening, transcript, isSupported, startListening, stopListening };
};

// ==================== Components ====================

// Status Badge Component
const StatusBadge = ({ status }) => {
  const statusMap = {
    online: "badge-online",
    running: "badge-running",
    idle: "badge-idle",
    offline: "badge-offline",
    critical: "badge-critical",
    high: "badge-high",
    medium: "badge-medium",
    low: "badge-low",
    open: "badge-high",
    in_progress: "badge-running",
    resolved: "badge-online",
    closed: "badge-low",
  };
  
  return (
    <span className={`list-item-badge ${statusMap[status] || "badge-medium"}`}>
      {status?.replace("_", " ")}
    </span>
  );
};

// Stat Item Component
const StatItem = ({ value, label, variant = "default" }) => (
  <div className="stat-item">
    <p className={`stat-value ${variant}`}>{value}</p>
    <p className="stat-label">{label}</p>
  </div>
);

// XP Bar Component
const XPBar = ({ level, currentXP, nextLevelXP, rank }) => {
  const progress = (currentXP / nextLevelXP) * 100;
  
  return (
    <div className="xp-bar-container" data-testid="xp-bar">
      <div className="xp-header">
        <span className="xp-level">LVL {level}</span>
        <span className="xp-rank">{rank}</span>
      </div>
      <div className="xp-bar">
        <div className="xp-fill" style={{ width: `${progress}%` }} />
      </div>
      <p className="xp-text">{currentXP.toLocaleString()} / {nextLevelXP.toLocaleString()} XP</p>
    </div>
  );
};

// Achievement Badge Component
const AchievementBadge = ({ achievement }) => (
  <div 
    className={`achievement-badge ${achievement.unlocked ? 'unlocked' : 'locked'}`}
    title={`${achievement.name}: ${achievement.description}`}
  >
    {achievement.unlocked ? <Trophy size={18} /> : <Star size={18} />}
  </div>
);

// Daily Mission Component
const DailyMission = ({ mission }) => {
  const progress = (mission.progress / mission.target) * 100;
  
  return (
    <div className={`mission-item ${mission.completed ? 'completed' : ''}`}>
      <div className="mission-header">
        <span className="mission-name">{mission.name}</span>
        <span className="mission-xp">+{mission.xp_reward} XP</span>
      </div>
      <div className="mission-progress-bar">
        <div className="mission-progress-fill" style={{ width: `${Math.min(progress, 100)}%` }} />
      </div>
      <p className="mission-progress-text">{mission.progress} / {mission.target}</p>
    </div>
  );
};

// Voice Command Bar Component
const VoiceCommandBar = ({ onCommand, onNavigate }) => {
  const { isListening, transcript, isSupported, startListening, stopListening } = useVoiceRecognition();
  const [textInput, setTextInput] = useState("");
  const [response, setResponse] = useState("");
  const [processing, setProcessing] = useState(false);

  const processCommand = async (command) => {
    if (!command.trim()) return;
    
    setProcessing(true);
    try {
      const result = await apiService.processVoiceCommand(command);
      setResponse(result.data.response_message);
      
      // Handle navigation
      if (result.data.intent === "navigate" && result.data.action === "go_to") {
        onNavigate(result.data.target);
      }
      
      // Handle actions
      if (result.data.intent === "action") {
        onCommand(result.data.action, result.data.target);
      }
      
      // Text-to-speech response
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(result.data.response_message);
        utterance.rate = 1.1;
        utterance.pitch = 0.9;
        speechSynthesis.speak(utterance);
      }
    } catch (error) {
      setResponse("Command failed. Try again.");
    } finally {
      setProcessing(false);
    }
  };

  useEffect(() => {
    if (!isListening && transcript) {
      processCommand(transcript);
    }
  }, [isListening, transcript]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (textInput.trim()) {
      processCommand(textInput);
      setTextInput("");
    }
  };

  return (
    <div className="voice-command-bar" data-testid="voice-command-bar">
      <form onSubmit={handleSubmit} className="voice-input-wrapper">
        <button
          type="button"
          className={`voice-btn ${isListening ? 'listening' : ''}`}
          onClick={isListening ? stopListening : startListening}
          disabled={!isSupported}
          data-testid="voice-btn"
        >
          {isListening ? <Volume2 size={24} /> : <Mic size={24} />}
        </button>
        <input
          type="text"
          className="voice-text-input"
          placeholder={isListening ? "Listening..." : "Type or speak a command..."}
          value={isListening ? transcript : textInput}
          onChange={(e) => setTextInput(e.target.value)}
          disabled={isListening || processing}
          data-testid="voice-text-input"
        />
      </form>
      {response && (
        <div className="voice-response" data-testid="voice-response">
          {response}
        </div>
      )}
    </div>
  );
};

// Gemini AI Chat Component
const GeminiChat = ({ context = "general", onClose }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId] = useState(() => `session-${Date.now()}`);
  const messagesEndRef = useRef(null);
  const { isListening, transcript, isSupported, startListening, stopListening } = useVoiceRecognition();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (!isListening && transcript) {
      setInput(transcript);
    }
  }, [isListening, transcript]);

  const sendMessage = async (messageText) => {
    if (!messageText.trim()) return;
    
    const userMessage = { role: "user", content: messageText, timestamp: new Date().toISOString() };
    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const response = await apiService.geminiChat(messageText, sessionId, context);
      const aiMessage = { 
        role: "assistant", 
        content: response.data.response, 
        timestamp: new Date().toISOString(),
        context: response.data.context
      };
      setMessages(prev => [...prev, aiMessage]);

      // Text-to-speech for AI response
      if ('speechSynthesis' in window && response.data.response.length < 500) {
        const utterance = new SpeechSynthesisUtterance(response.data.response);
        utterance.rate = 1.0;
        utterance.pitch = 0.9;
        speechSynthesis.speak(utterance);
      }
    } catch (error) {
      console.error("Gemini chat error:", error);
      setMessages(prev => [...prev, { 
        role: "error", 
        content: "Failed to get response. Please try again.", 
        timestamp: new Date().toISOString() 
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const contextLabels = {
    equilex: "EquiLex Legal AI",
    modmind: "ModMind Agent AI",
    syntax: "Syntax Code AI",
    general: "Code City AI"
  };

  return (
    <div className="gemini-chat-container" data-testid="gemini-chat">
      <div className="gemini-chat-header">
        <div className="gemini-header-info">
          <Zap size={20} className="gemini-icon" />
          <span className="gemini-title">{contextLabels[context] || "Gemini AI"}</span>
        </div>
        <button className="gemini-close-btn" onClick={onClose} data-testid="gemini-close">
          <X size={18} />
        </button>
      </div>
      
      <div className="gemini-messages">
        {messages.length === 0 && (
          <div className="gemini-welcome">
            <Zap size={32} />
            <p>Ask me anything about {context === "general" ? "Code City" : contextLabels[context]}!</p>
            <div className="gemini-suggestions">
              {context === "equilex" && (
                <>
                  <button onClick={() => sendMessage("Summarize the critical cases")}>Summarize critical cases</button>
                  <button onClick={() => sendMessage("What patterns do you see in complaints?")}>Find patterns</button>
                </>
              )}
              {context === "modmind" && (
                <>
                  <button onClick={() => sendMessage("Which agents need attention?")}>Check agent health</button>
                  <button onClick={() => sendMessage("Optimize my swarm configuration")}>Optimize swarm</button>
                </>
              )}
              {context === "syntax" && (
                <>
                  <button onClick={() => sendMessage("What are the most critical issues?")}>Critical issues</button>
                  <button onClick={() => sendMessage("How can I improve code quality?")}>Improve code</button>
                </>
              )}
              {context === "general" && (
                <>
                  <button onClick={() => sendMessage("Give me a system status report")}>System status</button>
                  <button onClick={() => sendMessage("What should I focus on today?")}>Today's priorities</button>
                </>
              )}
            </div>
          </div>
        )}
        
        {messages.map((msg, idx) => (
          <div key={idx} className={`gemini-message ${msg.role}`}>
            <div className="message-content">{msg.content}</div>
            <div className="message-time">
              {new Date(msg.timestamp).toLocaleTimeString()}
            </div>
          </div>
        ))}
        
        {loading && (
          <div className="gemini-message assistant loading">
            <div className="loading-dots">
              <span></span><span></span><span></span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      
      <form onSubmit={handleSubmit} className="gemini-input-form">
        <button
          type="button"
          className={`gemini-voice-btn ${isListening ? 'listening' : ''}`}
          onClick={isListening ? stopListening : startListening}
          disabled={!isSupported}
        >
          {isListening ? <Volume2 size={18} /> : <Mic size={18} />}
        </button>
        <input
          type="text"
          value={isListening ? transcript : input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={isListening ? "Listening..." : "Ask Gemini..."}
          disabled={loading || isListening}
          className="gemini-input"
        />
        <button type="submit" disabled={loading || !input.trim()} className="gemini-send-btn">
          <ChevronRight size={20} />
        </button>
      </form>
    </div>
  );
};

// Cyber Card Component
const CyberCard = ({ children, variant = "default", className = "", onClick }) => {
  return (
    <div 
      className={`cyber-card ${variant} ${className}`}
      onClick={onClick}
      data-testid={`cyber-card-${variant}`}
    >
      {children}
    </div>
  );
};

// EquiLex Card
const EquilexCard = ({ data, onViewDetails, onNavigate }) => {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCases = async () => {
      try {
        const response = await apiService.getEquilexCases();
        setCases(response.data.cases || []);
      } catch (error) {
        console.error("Failed to fetch cases:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchCases();
  }, []);

  return (
    <CyberCard variant="equilex">
      <div className="card-header">
        <div className="card-title-section">
          <div className="card-icon equilex">
            <Scale size={28} />
          </div>
          <div>
            <h3 className="card-title">EquiLex</h3>
            <p className="card-subtitle">Legal Case Discovery</p>
          </div>
        </div>
        <div className="card-status online">
          <Zap size={12} />
          ACTIVE
        </div>
      </div>
      
      <div className="card-body">
        <div className="stats-grid">
          <StatItem value={data?.total_cases || 0} label="Total Cases" />
          <StatItem value={data?.critical_cases || 0} label="Critical" variant="critical" />
          <StatItem value={data?.open_cases || 0} label="Open" variant="warning" />
          <StatItem value={data?.in_progress || 0} label="In Progress" />
        </div>
        
        <div className="section-header">
          <h4 className="section-title">Recent Cases</h4>
        </div>
        
        <div className="item-list">
          {loading ? (
            <div className="empty-state"><div className="loading-spinner" /></div>
          ) : cases.slice(0, 3).map((caseItem) => (
            <div 
              key={caseItem.id} 
              className="list-item"
              onClick={() => onViewDetails("equilex", caseItem)}
              data-testid={`case-item-${caseItem.case_number}`}
            >
              <div className="list-item-info">
                <p className="list-item-title">{caseItem.case_number}</p>
                <p className="list-item-subtitle">{caseItem.title}</p>
              </div>
              <StatusBadge status={caseItem.severity} />
            </div>
          ))}
        </div>
      </div>
      
      <div className="card-footer">
        <button 
          className="card-action-btn"
          onClick={() => onNavigate("equilex")}
          data-testid="equilex-view-all-btn"
        >
          View All <ChevronRight size={14} style={{ display: 'inline', marginLeft: '0.5rem' }} />
        </button>
        <span className="card-timestamp">Updated: Just now</span>
      </div>
    </CyberCard>
  );
};

// ModMind Card
const ModmindCard = ({ data, onViewDetails, onNavigate }) => {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAgents = async () => {
      try {
        const response = await apiService.getModmindAgents();
        setAgents(response.data.agents || []);
      } catch (error) {
        console.error("Failed to fetch agents:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAgents();
  }, []);

  return (
    <CyberCard variant="modmind">
      <div className="card-header">
        <div className="card-title-section">
          <div className="card-icon modmind">
            <Brain size={28} />
          </div>
          <div>
            <h3 className="card-title">ModMind</h3>
            <p className="card-subtitle">Agent Orchestration</p>
          </div>
        </div>
        <div className="card-status running">
          <Activity size={12} />
          {data?.online_agents || 0} ONLINE
        </div>
      </div>
      
      <div className="card-body">
        <div className="stats-grid">
          <StatItem value={data?.total_agents || 0} label="Total Agents" />
          <StatItem value={data?.online_agents || 0} label="Online" variant="success" />
          <StatItem value={data?.tasks_completed || 0} label="Completed" />
          <StatItem value={data?.tasks_failed || 0} label="Failed" variant="critical" />
        </div>
        
        <div className="section-header">
          <h4 className="section-title">Active Agents</h4>
        </div>
        
        <div className="item-list">
          {loading ? (
            <div className="empty-state"><div className="loading-spinner" /></div>
          ) : agents.slice(0, 3).map((agent) => (
            <div 
              key={agent.id} 
              className="list-item"
              onClick={() => onViewDetails("modmind", agent)}
              data-testid={`agent-item-${agent.name}`}
            >
              <div className="list-item-info">
                <p className="list-item-title">{agent.name}</p>
                <p className="list-item-subtitle">{agent.agent_type} | Lvl {agent.level || 1}</p>
              </div>
              <StatusBadge status={agent.status} />
            </div>
          ))}
        </div>
      </div>
      
      <div className="card-footer">
        <button 
          className="card-action-btn"
          onClick={() => onNavigate("modmind")}
          data-testid="modmind-view-all-btn"
        >
          Control Panel <ChevronRight size={14} style={{ display: 'inline', marginLeft: '0.5rem' }} />
        </button>
        <span className="card-timestamp">Heartbeat: 2s ago</span>
      </div>
    </CyberCard>
  );
};

// Syntax Card
const SyntaxCard = ({ data, onViewDetails, onNavigate }) => {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    const fetchIssues = async () => {
      try {
        const response = await apiService.getSyntaxIssues();
        setIssues(response.data.issues || []);
      } catch (error) {
        console.error("Failed to fetch issues:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchIssues();
  }, []);

  const handleScan = async () => {
    setScanning(true);
    try {
      await apiService.startCodeScan("/home/code_city/obelisk");
      const response = await apiService.getSyntaxIssues();
      setIssues(response.data.issues || []);
    } catch (error) {
      console.error("Scan failed:", error);
    } finally {
      setScanning(false);
    }
  };

  return (
    <CyberCard variant="syntax">
      <div className="card-header">
        <div className="card-title-section">
          <div className="card-icon syntax">
            <Code size={28} />
          </div>
          <div>
            <h3 className="card-title">Syntax</h3>
            <p className="card-subtitle">Code Quality & Loop Detection</p>
          </div>
        </div>
        <div className="card-status online">
          <Target size={12} />
          MONITORING
        </div>
      </div>
      
      <div className="card-body">
        <div className="stats-grid">
          <StatItem value={data?.total_issues || 0} label="Total Issues" />
          <StatItem value={data?.critical_issues || 0} label="Critical" variant="critical" />
          <StatItem value={data?.resolved_issues || 0} label="Resolved" variant="success" />
          <StatItem value={data?.unresolved_issues || 0} label="Unresolved" variant="warning" />
        </div>
        
        <div className="section-header">
          <h4 className="section-title">Recent Issues</h4>
          <button className="section-action" onClick={handleScan} disabled={scanning}>
            {scanning ? "Scanning..." : "Run Scan"}
          </button>
        </div>
        
        <div className="item-list">
          {loading ? (
            <div className="empty-state"><div className="loading-spinner" /></div>
          ) : issues.slice(0, 3).map((issue) => (
            <div 
              key={issue.id} 
              className="list-item"
              onClick={() => onViewDetails("syntax", issue)}
              data-testid={`issue-item-${issue.id}`}
            >
              <div className="list-item-info">
                <p className="list-item-title">{issue.issue_type.replace("_", " ")}</p>
                <p className="list-item-subtitle">{issue.file_path.split("/").pop()}:{issue.line_number} | {issue.bounty || 0} pts</p>
              </div>
              <StatusBadge status={issue.severity} />
            </div>
          ))}
        </div>
      </div>
      
      <div className="card-footer">
        <button 
          className="card-action-btn"
          onClick={() => onNavigate("syntax")}
          data-testid="syntax-view-all-btn"
        >
          Hunt Bugs <ChevronRight size={14} style={{ display: 'inline', marginLeft: '0.5rem' }} />
        </button>
        <span className="card-timestamp">Last scan: 5m ago</span>
      </div>
    </CyberCard>
  );
};

// Git Status Card
const GitStatusCard = () => {
  const [gitStatus, setGitStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchGitStatus = async () => {
      try {
        const response = await apiService.getGitStatus();
        setGitStatus(response.data);
      } catch (error) {
        console.error("Failed to fetch git status:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchGitStatus();
  }, []);

  return (
    <CyberCard variant="git">
      <div className="card-header">
        <div className="card-title-section">
          <div className="card-icon git">
            <GitBranch size={28} />
          </div>
          <div>
            <h3 className="card-title">The Obelisk</h3>
            <p className="card-subtitle">Version Control</p>
          </div>
        </div>
        <div className="card-status online">
          <CheckCircle size={12} />
          SYNCED
        </div>
      </div>
      
      <div className="card-body">
        {loading ? (
          <div className="empty-state"><div className="loading-spinner" /></div>
        ) : (
          <>
            <div className="section-header">
              <h4 className="section-title">Branches</h4>
              <span className="section-action">{gitStatus?.branches?.length || 0} total</span>
            </div>
            
            <div className="git-tree">
              {gitStatus?.branches?.slice(0, 4).map((branch) => (
                <div 
                  key={branch.name} 
                  className={`git-branch ${branch.is_main ? "main" : ""}`}
                  data-testid={`git-branch-${branch.name}`}
                >
                  <div className={`branch-icon ${branch.is_main ? "main" : ""}`}>
                    <GitBranch size={16} />
                  </div>
                  <div className="branch-info">
                    <p className="branch-name">{branch.name}</p>
                    <p className="branch-commit">{branch.last_commit}</p>
                  </div>
                  <span className="branch-count">{branch.commit_count}</span>
                </div>
              ))}
            </div>
            
            <div className="section-header">
              <h4 className="section-title">Submodules</h4>
            </div>
            
            <div className="submodules-grid">
              {gitStatus?.submodules?.map((submodule) => (
                <span key={submodule} className="submodule-tag">{submodule}</span>
              ))}
            </div>
          </>
        )}
      </div>
    </CyberCard>
  );
};

// File Watcher Card
const FileWatcherCard = () => {
  const [watcherStatus, setWatcherStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [polling, setPolling] = useState(false);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const response = await apiService.getFileWatcherStatus();
        setWatcherStatus(response.data);
      } catch (error) {
        console.error("Failed to fetch watcher status:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  const handlePoll = async () => {
    setPolling(true);
    try {
      await apiService.pollFileWatcher();
      const response = await apiService.getFileWatcherStatus();
      setWatcherStatus(response.data);
    } catch (error) {
      console.error("Poll failed:", error);
    } finally {
      setPolling(false);
    }
  };

  return (
    <CyberCard variant="watcher">
      <div className="card-header">
        <div className="card-title-section">
          <div className="card-icon watcher">
            <FolderSearch size={28} />
          </div>
          <div>
            <h3 className="card-title">File Watcher</h3>
            <p className="card-subtitle">Termux Bridge</p>
          </div>
        </div>
        <div className={`card-status ${watcherStatus?.is_active ? "online" : "offline"}`}>
          {watcherStatus?.is_active ? <CheckCircle size={12} /> : <XCircle size={12} />}
          {watcherStatus?.is_active ? "ACTIVE" : "INACTIVE"}
        </div>
      </div>
      
      <div className="card-body">
        {loading ? (
          <div className="empty-state"><div className="loading-spinner" /></div>
        ) : (
          <>
            <div className="stats-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <StatItem value={watcherStatus?.files_detected || 0} label="Files Detected" />
              <StatItem value={watcherStatus?.recent_files?.length || 0} label="Recent" variant="success" />
            </div>
            
            <div className="section-header">
              <h4 className="section-title">Recent Files</h4>
              <button className="section-action" onClick={handlePoll} disabled={polling}>
                {polling ? "Polling..." : "Poll Now"}
              </button>
            </div>
            
            <div className="item-list">
              {watcherStatus?.recent_files?.slice(0, 3).map((file, index) => (
                <div key={index} className="list-item" data-testid={`file-item-${file.filename}`}>
                  <div className="list-item-info">
                    <p className="list-item-title">
                      <FileJson size={14} style={{ marginRight: '0.5rem', verticalAlign: 'middle' }} />
                      {file.filename}
                    </p>
                    <p className="list-item-subtitle">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <Clock size={16} style={{ color: 'var(--canary-yellow)', opacity: 0.7 }} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </CyberCard>
  );
};

// Detail Panel Component
const DetailPanel = ({ isOpen, onClose, type, data }) => {
  if (!data) return null;

  const renderContent = () => {
    switch (type) {
      case "equilex":
        return (
          <div>
            <div className="stats-grid" style={{ marginBottom: "1rem" }}>
              <StatItem value={data.case_number} label="Case Number" />
              <StatItem value={data.xp_reward || 100} label="XP Reward" variant="warning" />
            </div>
            <h4 className="section-title" style={{ marginBottom: '0.5rem' }}>{data.title}</h4>
            <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", lineHeight: 1.6, opacity: 0.8 }}>
              {data.description}
            </p>
            <div className="section-header">
              <h4 className="section-title">Documents</h4>
            </div>
            <div className="item-list">
              {data.documents?.map((doc, i) => (
                <div key={i} className="list-item">
                  <span className="list-item-title"><FileJson size={14} style={{ marginRight: '0.5rem' }} />{doc}</span>
                </div>
              ))}
            </div>
          </div>
        );
      case "modmind":
        return (
          <div>
            <div className="stats-grid" style={{ marginBottom: "1rem" }}>
              <StatItem value={data.tasks_completed} label="Completed" variant="success" />
              <StatItem value={data.level || 1} label="Agent Level" variant="warning" />
            </div>
            <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", marginBottom: '0.5rem' }}>
              <strong style={{ color: 'var(--canary-yellow)' }}>Type:</strong> {data.agent_type}
            </p>
            <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", marginBottom: '0.5rem' }}>
              <strong style={{ color: 'var(--canary-yellow)' }}>Power:</strong> {data.power || 50}%
            </p>
            <p style={{ color: "var(--text-primary)", fontSize: "0.875rem" }}>
              <strong style={{ color: 'var(--canary-yellow)' }}>Current Task:</strong> {data.current_task || "Idle"}
            </p>
            <div className="section-header">
              <h4 className="section-title">Logs</h4>
            </div>
            <div className="item-list">
              {data.logs?.map((log, i) => (
                <div key={i} className="list-item" style={{ padding: "0.5rem" }}>
                  <span className="list-item-subtitle" style={{ fontFamily: "var(--font-mono)", fontSize: '0.75rem' }}>{log}</span>
                </div>
              ))}
            </div>
          </div>
        );
      case "syntax":
        return (
          <div>
            <StatusBadge status={data.severity} />
            <div className="stats-grid" style={{ margin: "1rem 0" }}>
              <StatItem value={data.bounty || 0} label="Bounty Points" variant="warning" />
              <StatItem value={data.line_number} label="Line Number" />
            </div>
            <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", marginBottom: '0.5rem' }}>
              <strong style={{ color: 'var(--canary-yellow)' }}>File:</strong> {data.file_path}
            </p>
            <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", lineHeight: 1.6 }}>
              {data.description}
            </p>
            <div className="section-header">
              <h4 className="section-title">Code</h4>
            </div>
            <div style={{ 
              background: "rgba(0,0,0,0.5)", 
              padding: "1rem", 
              border: "2px solid var(--candy-apple-red)",
              fontFamily: "var(--font-mono)",
              fontSize: "0.75rem",
              color: "var(--candy-apple-red)",
              overflow: "auto"
            }}>
              {data.code_snippet}
            </div>
            <div className="section-header">
              <h4 className="section-title">Fix Suggestion</h4>
            </div>
            <p style={{ color: "var(--lime-acid)", fontSize: "0.875rem" }}>
              {data.suggestion}
            </p>
          </div>
        );
      default:
        return <p>No details available</p>;
    }
  };

  return (
    <>
      <div className={`overlay ${isOpen ? "visible" : ""}`} onClick={onClose} />
      <div className={`detail-panel ${isOpen ? "open" : ""}`} data-testid="detail-panel">
        <div className="detail-panel-header">
          <h3 className="detail-panel-title">
            {type === "equilex" && "Case Details"}
            {type === "modmind" && "Agent Details"}
            {type === "syntax" && "Issue Details"}
          </h3>
          <button className="detail-panel-close" onClick={onClose} data-testid="detail-panel-close">
            <X size={20} />
          </button>
        </div>
        <div className="detail-panel-body">
          {renderContent()}
        </div>
      </div>
    </>
  );
};

// Mobile Navigation
const MobileNav = ({ activeTab, setActiveTab }) => {
  const navItems = [
    { id: "dashboard", icon: Activity, label: "Home" },
    { id: "city", icon: Building2, label: "City" },
    { id: "modmind", icon: Brain, label: "ModMind" },
    { id: "syntax", icon: Code, label: "Syntax" },
    { id: "gemini", icon: Zap, label: "AI" },
  ];

  return (
    <nav className="mobile-nav" data-testid="mobile-nav">
      {navItems.map((item) => (
        <button
          key={item.id}
          className={`nav-item ${activeTab === item.id ? "active" : ""}`}
          onClick={() => setActiveTab(item.id)}
          data-testid={`nav-${item.id}`}
        >
          <item.icon className="nav-icon" size={22} />
          <span className="nav-label">{item.label}</span>
        </button>
      ))}
    </nav>
  );
};

// Checkpoint Badge Component
const CheckpointBadge = ({ checkpoint, onClose }) => {
  if (!checkpoint) return null;
  
  return (
    <div className="checkpoint-badge" onClick={onClose}>
      Checkpoint: {checkpoint.name}
    </div>
  );
};

// Particle Container Component
const ParticleContainer = ({ particles }) => (
  <div className="particle-container">
    {particles.map((particle) => (
      <div
        key={particle.id}
        className="particle"
        style={{
          left: `${particle.left}%`,
          animationDelay: `${particle.delay}s`,
        }}
      />
    ))}
  </div>
);

// Main Dashboard Component
const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [detailPanel, setDetailPanel] = useState({ isOpen: false, type: null, data: null });
  const [showVoiceBar, setShowVoiceBar] = useState(true);
  const [showGeminiChat, setShowGeminiChat] = useState(false);
  const [geminiContext, setGeminiContext] = useState("general");
  const [lastCheckpoint, setLastCheckpoint] = useState(null);
  const [showCheckpointBadge, setShowCheckpointBadge] = useState(false);

  // Use custom hooks
  const { particles, triggerParticles } = useParticleEffect();
  const { shaking, triggerShake } = useScreenShake();
  
  const handleTilt = useCallback((direction) => {
    console.log('Tilt:', direction);
    // Navigate based on tilt
    const tabs = ["dashboard", "equilex", "modmind", "syntax", "gemini"];
    const currentIndex = tabs.indexOf(activeTab);
    if (direction === 'right' && currentIndex < tabs.length - 1) {
      setActiveTab(tabs[currentIndex + 1]);
    } else if (direction === 'left' && currentIndex > 0) {
      setActiveTab(tabs[currentIndex - 1]);
    }
  }, [activeTab]);
  
  const { tiltEnabled, setTiltEnabled, tiltData } = useTiltNavigation(handleTilt);

  const fetchStats = useCallback(async () => {
    try {
      const response = await apiService.getDashboardStats();
      setStats(response.data);
    } catch (error) {
      console.error("Failed to fetch stats:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 10000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  // Open Gemini chat when tab changes to gemini
  useEffect(() => {
    if (activeTab === "gemini") {
      setShowGeminiChat(true);
      setGeminiContext("general");
    } else if (["equilex", "modmind", "syntax"].includes(activeTab)) {
      setGeminiContext(activeTab);
    }
  }, [activeTab]);

  // Create checkpoint function
  const createCheckpoint = async (name) => {
    try {
      const response = await apiService.createCheckpoint(name, `Checkpoint at ${new Date().toLocaleString()}`, [activeTab]);
      setLastCheckpoint(response.data);
      setShowCheckpointBadge(true);
      triggerParticles(30);
      triggerShake();
      setTimeout(() => setShowCheckpointBadge(false), 3000);
    } catch (error) {
      console.error('Failed to create checkpoint:', error);
    }
  };

  const handleViewDetails = (type, data = null) => {
    setDetailPanel({ isOpen: true, type, data });
  };

  const closeDetailPanel = () => {
    setDetailPanel({ isOpen: false, type: null, data: null });
  };

  const handleNavigate = (target) => {
    console.log("Navigating to:", target);
    setActiveTab(target === "home" ? "dashboard" : target);
  };

  const handleVoiceCommand = (action, target) => {
    console.log("Voice command:", action, target);
    if (action === "refresh") {
      fetchStats();
    }
    // Open Gemini for AI commands
    if (action === "ask_ai" || target === "gemini") {
      setShowGeminiChat(true);
    }
    // Checkpoint command
    if (action === "checkpoint" || target === "save") {
      createCheckpoint(`Voice checkpoint ${Date.now()}`);
    }
  };

  const openGeminiWithContext = (context) => {
    setGeminiContext(context);
    setShowGeminiChat(true);
  };

  const gamification = stats?.gamification;

  return (
    <div className={`dashboard-wrapper ${shaking ? 'shake' : ''}`} data-testid="dashboard">
      {/* Particle Effects */}
      <ParticleContainer particles={particles} />
      
      {/* Checkpoint Badge */}
      {showCheckpointBadge && (
        <CheckpointBadge 
          checkpoint={lastCheckpoint} 
          onClose={() => setShowCheckpointBadge(false)} 
        />
      )}
      
      <div className="dashboard-content">
        <header className="dashboard-header">
          <div>
            <h1 className="header-title">Code City 2.0</h1>
            <p className="header-subtitle">Integration Hub // The Obelisk Protocol</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button 
              className="card-action-btn" 
              style={{ padding: '0.5rem 0.75rem', fontSize: '0.625rem' }}
              onClick={() => createCheckpoint(`Checkpoint ${new Date().toLocaleTimeString()}`)}
              data-testid="checkpoint-btn"
            >
              <Save size={14} style={{ marginRight: '0.25rem' }} />
              SAVE
            </button>
            <div className="header-status">
              <span className="status-dot online" />
              <span>System Online</span>
              <span style={{ marginLeft: "0.5rem", color: "var(--canary-yellow)" }}>
                {new Date().toLocaleTimeString()}
              </span>
            </div>
          </div>
        </header>

        {gamification && (
          <>
            <XPBar 
              level={gamification.user_level}
              currentXP={gamification.total_xp}
              nextLevelXP={gamification.xp_to_next_level}
              rank={gamification.rank}
            />
            
            <div className="achievements-bar">
              {gamification.achievements?.map((achievement) => (
                <AchievementBadge key={achievement.id} achievement={achievement} />
              ))}
            </div>
          </>
        )}

        {loading ? (
          <div className="empty-state" style={{ minHeight: "50vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div className="loading-spinner" />
          </div>
        ) : (
        {/* City View Mode */}
        {activeTab === 'city' ? (
          <div style={{ 
            position: 'fixed', 
            inset: 0, 
            zIndex: 50,
            background: '#050505'
          }}>
            <Suspense fallback={
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                height: '100vh',
                color: '#39FF14',
                fontFamily: 'JetBrains Mono'
              }}>
                Loading Code City...
              </div>
            }>
              <CodeCity />
            </Suspense>
            <button
              onClick={() => setActiveTab('dashboard')}
              style={{
                position: 'absolute',
                top: '1rem',
                right: '1rem',
                background: 'rgba(0,0,0,0.8)',
                border: '2px solid #FF0800',
                color: '#FF0800',
                padding: '0.5rem 1rem',
                cursor: 'pointer',
                fontFamily: 'JetBrains Mono',
                zIndex: 200
              }}
            >
              EXIT CITY
            </button>
          </div>
        ) : (
          <div className="card-grid">
            <EquilexCard data={stats?.equilex} onViewDetails={handleViewDetails} onNavigate={handleNavigate} />
            <ModmindCard data={stats?.modmind} onViewDetails={handleViewDetails} onNavigate={handleNavigate} />
            <SyntaxCard data={stats?.syntax} onViewDetails={handleViewDetails} onNavigate={handleNavigate} />
            <GitStatusCard />
            <FileWatcherCard />
            
            {/* Enter City Card */}
            <CyberCard variant="default" className="full-width" onClick={() => setActiveTab('city')}>
              <div className="card-header">
                <div className="card-title-section">
                  <div className="card-icon" style={{ color: '#00F0FF' }}>
                    <Building2 size={28} />
                  </div>
                  <div>
                    <h3 className="card-title">Enter Code City</h3>
                    <p className="card-subtitle">3D Codebase Visualization</p>
                  </div>
                </div>
              </div>
              <div className="card-body" style={{ textAlign: 'center', padding: '2rem' }}>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                  Explore your codebase as a living city. Buildings represent files, districts represent modules.
                </p>
                <button className="card-action-btn" style={{ margin: '0 auto' }}>
                  ENTER CITY <ChevronRight size={14} style={{ display: 'inline', marginLeft: '0.5rem' }} />
                </button>
              </div>
            </CyberCard>
            
            {/* Daily Missions Card */}
            {gamification?.daily_missions && (
              <CyberCard variant="default" className="full-width">
                <div className="card-header">
                  <div className="card-title-section">
                    <div className="card-icon" style={{ color: 'var(--canary-yellow)' }}>
                      <Flame size={28} />
                    </div>
                    <div>
                      <h3 className="card-title">Daily Missions</h3>
                      <p className="card-subtitle">{gamification.streak_days} Day Streak</p>
                    </div>
                  </div>
                </div>
                <div className="card-body">
                  <div className="daily-missions">
                    {gamification.daily_missions.map((mission) => (
                      <DailyMission key={mission.id} mission={mission} />
                    ))}
                  </div>
                </div>
              </CyberCard>
            )}
          </div>
        )}

        {showVoiceBar && (
          <VoiceCommandBar 
            onCommand={handleVoiceCommand}
            onNavigate={handleNavigate}
          />
        )}

        {/* Floating Gemini AI Button */}
        <button 
          className="gemini-fab"
          onClick={() => setShowGeminiChat(true)}
          data-testid="gemini-fab"
        >
          <Zap size={24} />
        </button>

        {/* Gemini Chat Panel */}
        {showGeminiChat && (
          <GeminiChat 
            context={geminiContext}
            onClose={() => setShowGeminiChat(false)}
          />
        )}
      </div>

      <MobileNav activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <DetailPanel 
        isOpen={detailPanel.isOpen}
        onClose={closeDetailPanel}
        type={detailPanel.type}
        data={detailPanel.data}
      />
    </div>
  );
};

// App Component
function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
