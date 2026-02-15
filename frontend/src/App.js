import { useState, useEffect, useCallback } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import axios from "axios";
import { Scale, Brain, Code, GitBranch, FolderSearch, Activity, AlertTriangle, CheckCircle, XCircle, Play, Pause, RefreshCw, Eye, X, FileJson, Clock, Zap } from "lucide-react";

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
};

// ==================== Components ====================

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

// EquiLex Card - Legal Case Discovery
const EquilexCard = ({ data, onViewDetails }) => {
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
            <Scale size={20} />
          </div>
          <div>
            <h3 className="card-title">EquiLex</h3>
            <p className="card-subtitle">Legal Case Discovery</p>
          </div>
        </div>
        <div className="card-status online">
          <Activity size={12} />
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
        
        <div className="section-header" style={{ marginTop: "1rem" }}>
          <h4 className="section-title">Recent Cases</h4>
        </div>
        
        <div className="item-list">
          {loading ? (
            <div className="empty-state">
              <div className="loading-spinner" />
            </div>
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
          onClick={() => onViewDetails("equilex-all")}
          data-testid="equilex-view-all-btn"
        >
          View All Cases
        </button>
        <span className="card-timestamp">Updated: Just now</span>
      </div>
    </CyberCard>
  );
};

// ModMind Card - Agent Control
const ModmindCard = ({ data, onViewDetails }) => {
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

  const handleCommand = async (agentId, command) => {
    try {
      await apiService.sendAgentCommand(agentId, command);
      // Refresh agents
      const response = await apiService.getModmindAgents();
      setAgents(response.data.agents || []);
    } catch (error) {
      console.error("Failed to send command:", error);
    }
  };

  return (
    <CyberCard variant="modmind">
      <div className="card-header">
        <div className="card-title-section">
          <div className="card-icon modmind">
            <Brain size={20} />
          </div>
          <div>
            <h3 className="card-title">ModMind</h3>
            <p className="card-subtitle">Agent Orchestration</p>
          </div>
        </div>
        <div className="card-status running">
          <Zap size={12} />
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
        
        <div className="section-header" style={{ marginTop: "1rem" }}>
          <h4 className="section-title">Active Agents</h4>
        </div>
        
        <div className="item-list">
          {loading ? (
            <div className="empty-state">
              <div className="loading-spinner" />
            </div>
          ) : agents.slice(0, 3).map((agent) => (
            <div 
              key={agent.id} 
              className="list-item"
              onClick={() => onViewDetails("modmind", agent)}
              data-testid={`agent-item-${agent.name}`}
            >
              <div className="list-item-info">
                <p className="list-item-title">{agent.name}</p>
                <p className="list-item-subtitle">{agent.agent_type} | {agent.current_task || "Idle"}</p>
              </div>
              <StatusBadge status={agent.status} />
            </div>
          ))}
        </div>
      </div>
      
      <div className="card-footer">
        <button 
          className="card-action-btn"
          onClick={() => onViewDetails("modmind-all")}
          data-testid="modmind-view-all-btn"
        >
          Control Panel
        </button>
        <span className="card-timestamp">Last heartbeat: 2s ago</span>
      </div>
    </CyberCard>
  );
};

// Syntax Card - Code Quality
const SyntaxCard = ({ data, onViewDetails }) => {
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
            <Code size={20} />
          </div>
          <div>
            <h3 className="card-title">Syntax</h3>
            <p className="card-subtitle">Code Quality & Loop Detection</p>
          </div>
        </div>
        <div className="card-status online">
          <CheckCircle size={12} />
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
        
        <div className="section-header" style={{ marginTop: "1rem" }}>
          <h4 className="section-title">Recent Issues</h4>
          <button 
            className="section-action" 
            onClick={handleScan}
            disabled={scanning}
          >
            {scanning ? "Scanning..." : "Run Scan"}
          </button>
        </div>
        
        <div className="item-list">
          {loading ? (
            <div className="empty-state">
              <div className="loading-spinner" />
            </div>
          ) : issues.slice(0, 3).map((issue) => (
            <div 
              key={issue.id} 
              className="list-item"
              onClick={() => onViewDetails("syntax", issue)}
              data-testid={`issue-item-${issue.id}`}
            >
              <div className="list-item-info">
                <p className="list-item-title">{issue.issue_type.replace("_", " ")}</p>
                <p className="list-item-subtitle">{issue.file_path.split("/").pop()}:{issue.line_number}</p>
              </div>
              <StatusBadge status={issue.severity} />
            </div>
          ))}
        </div>
      </div>
      
      <div className="card-footer">
        <button 
          className="card-action-btn"
          onClick={() => onViewDetails("syntax-all")}
          data-testid="syntax-view-all-btn"
        >
          View All Issues
        </button>
        <span className="card-timestamp">Last scan: 5m ago</span>
      </div>
    </CyberCard>
  );
};

// Git Status Card
const GitStatusCard = ({ data }) => {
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
            <GitBranch size={20} />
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
          <div className="empty-state">
            <div className="loading-spinner" />
          </div>
        ) : (
          <>
            <div className="section-header">
              <h4 className="section-title">Branches</h4>
              <span className="section-action">{gitStatus?.branches?.length || 0} total</span>
            </div>
            
            <div className="git-tree">
              {gitStatus?.branches?.slice(0, 5).map((branch) => (
                <div 
                  key={branch.name} 
                  className={`git-branch ${branch.is_main ? "main" : ""}`}
                  data-testid={`git-branch-${branch.name}`}
                >
                  <div className={`branch-icon ${branch.is_main ? "main" : ""}`}>
                    <GitBranch size={14} />
                  </div>
                  <div className="branch-info">
                    <p className="branch-name">{branch.name}</p>
                    <p className="branch-commit">{branch.last_commit}</p>
                  </div>
                  <span className="branch-count">{branch.commit_count}</span>
                </div>
              ))}
            </div>
            
            <div className="section-header" style={{ marginTop: "1rem" }}>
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
const FileWatcherCard = ({ data }) => {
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
    
    // Poll every 5 seconds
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
            <FolderSearch size={20} />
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
          <div className="empty-state">
            <div className="loading-spinner" />
          </div>
        ) : (
          <>
            <div className="stats-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <StatItem value={watcherStatus?.files_detected || 0} label="Files Detected" />
              <StatItem value={watcherStatus?.recent_files?.length || 0} label="Recent" variant="success" />
            </div>
            
            <div className="section-header" style={{ marginTop: "1rem" }}>
              <h4 className="section-title">Recent Files</h4>
              <button 
                className="section-action" 
                onClick={handlePoll}
                disabled={polling}
              >
                {polling ? "Polling..." : "Poll Now"}
              </button>
            </div>
            
            <div className="item-list">
              {watcherStatus?.recent_files?.slice(0, 3).map((file, index) => (
                <div 
                  key={index} 
                  className="list-item"
                  data-testid={`file-item-${file.filename}`}
                >
                  <div className="list-item-info">
                    <p className="list-item-title">
                      <FileJson size={12} style={{ marginRight: "0.5rem", verticalAlign: "middle" }} />
                      {file.filename}
                    </p>
                    <p className="list-item-subtitle">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <Clock size={14} style={{ color: "var(--text-muted)" }} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      
      <div className="card-footer">
        <span className="card-timestamp" style={{ fontSize: "0.5rem", wordBreak: "break-all" }}>
          {watcherStatus?.watch_directory || "Not configured"}
        </span>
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
              <StatItem value={data.status?.replace("_", " ")} label="Status" />
            </div>
            <h4 className="section-title">{data.title}</h4>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", lineHeight: 1.6 }}>
              {data.description}
            </p>
            <div className="section-header" style={{ marginTop: "1rem" }}>
              <h4 className="section-title">Documents</h4>
            </div>
            <div className="item-list">
              {data.documents?.map((doc, i) => (
                <div key={i} className="list-item">
                  <span className="list-item-title">{doc}</span>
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
              <StatItem value={data.tasks_failed} label="Failed" variant="critical" />
            </div>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              <strong>Type:</strong> {data.agent_type}
            </p>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              <strong>Current Task:</strong> {data.current_task || "None"}
            </p>
            <div className="section-header" style={{ marginTop: "1rem" }}>
              <h4 className="section-title">Recent Logs</h4>
            </div>
            <div className="item-list">
              {data.logs?.map((log, i) => (
                <div key={i} className="list-item" style={{ padding: "0.5rem" }}>
                  <span className="list-item-subtitle" style={{ fontFamily: "var(--font-mono)" }}>{log}</span>
                </div>
              ))}
            </div>
          </div>
        );
      case "syntax":
        return (
          <div>
            <StatusBadge status={data.severity} />
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", marginTop: "1rem" }}>
              <strong>File:</strong> {data.file_path}
            </p>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              <strong>Line:</strong> {data.line_number}
            </p>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", lineHeight: 1.6 }}>
              {data.description}
            </p>
            <div className="section-header" style={{ marginTop: "1rem" }}>
              <h4 className="section-title">Code</h4>
            </div>
            <div style={{ 
              background: "var(--bg-tertiary)", 
              padding: "1rem", 
              borderRadius: "4px",
              fontFamily: "var(--font-mono)",
              fontSize: "0.75rem",
              color: "var(--accent-destructive)",
              overflow: "auto"
            }}>
              {data.code_snippet}
            </div>
            <div className="section-header" style={{ marginTop: "1rem" }}>
              <h4 className="section-title">Suggestion</h4>
            </div>
            <p style={{ color: "var(--accent-secondary)", fontSize: "0.875rem" }}>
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
            <X size={16} />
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
    { id: "equilex", icon: Scale, label: "EquiLex" },
    { id: "modmind", icon: Brain, label: "ModMind" },
    { id: "syntax", icon: Code, label: "Syntax" },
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
          <item.icon className="nav-icon" size={20} />
          <span className="nav-label">{item.label}</span>
        </button>
      ))}
    </nav>
  );
};

// Main Dashboard Component
const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [detailPanel, setDetailPanel] = useState({ isOpen: false, type: null, data: null });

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
    // Refresh stats every 10 seconds
    const interval = setInterval(fetchStats, 10000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  const handleViewDetails = (type, data = null) => {
    if (type.endsWith("-all")) {
      // Navigate to full view (for now just log)
      console.log(`Navigate to ${type}`);
      return;
    }
    setDetailPanel({ isOpen: true, type, data });
  };

  const closeDetailPanel = () => {
    setDetailPanel({ isOpen: false, type: null, data: null });
  };

  return (
    <div className="dashboard-wrapper" data-testid="dashboard">
      <div className="scanlines" />
      
      <div className="dashboard-content">
        <header className="dashboard-header">
          <div>
            <h1 className="header-title glitch">Code City 2.0</h1>
            <p className="header-subtitle">Integration Hub | The Obelisk Protocol</p>
          </div>
          <div className="header-status">
            <span className="status-dot online" />
            <span>System Operational</span>
            <span style={{ marginLeft: "0.5rem", color: "var(--accent-primary)" }}>
              {new Date().toLocaleTimeString()}
            </span>
          </div>
        </header>

        {loading ? (
          <div className="empty-state" style={{ minHeight: "50vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div className="loading-spinner" />
          </div>
        ) : (
          <div className="card-grid">
            <EquilexCard data={stats?.equilex} onViewDetails={handleViewDetails} />
            <ModmindCard data={stats?.modmind} onViewDetails={handleViewDetails} />
            <SyntaxCard data={stats?.syntax} onViewDetails={handleViewDetails} />
            <GitStatusCard data={stats?.git_status} />
            <FileWatcherCard data={stats?.file_watcher} />
          </div>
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
