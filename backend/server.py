from fastapi import FastAPI, APIRouter, WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import asyncio
import json
import re
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI(title="Code City 2.0 Integration Hub")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== ENUMS ====================
class AgentStatus(str, Enum):
    ONLINE = "online"
    OFFLINE = "offline"
    IDLE = "idle"
    ERROR = "error"
    RUNNING = "running"

class Severity(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

class CaseStatus(str, Enum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    CLOSED = "closed"

# ==================== MODELS ====================

# Base Models
class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

# EquiLex Models - Legal Case Discovery
class LegalCase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    case_number: str
    title: str
    description: str
    status: CaseStatus = CaseStatus.OPEN
    severity: Severity = Severity.MEDIUM
    assigned_agent: Optional[str] = None
    discovery_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    last_updated: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    tags: List[str] = []
    documents: List[str] = []
    notes: str = ""

class LegalCaseCreate(BaseModel):
    case_number: str
    title: str
    description: str
    severity: Severity = Severity.MEDIUM
    tags: List[str] = []

# ModMind Models - Agent/Reaper Control
class Agent(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    agent_type: str  # reaper, harvester, scout, syntax
    status: AgentStatus = AgentStatus.OFFLINE
    last_heartbeat: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    tasks_completed: int = 0
    tasks_failed: int = 0
    current_task: Optional[str] = None
    config: Dict[str, Any] = {}
    logs: List[str] = []

class AgentCreate(BaseModel):
    name: str
    agent_type: str
    config: Dict[str, Any] = {}

class AgentCommand(BaseModel):
    agent_id: str
    command: str  # start, stop, restart, configure
    params: Dict[str, Any] = {}

# Syntax Models - Code Quality/Loop Detection
class CodeIssue(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    file_path: str
    line_number: int
    issue_type: str  # loop_detected, syntax_error, security_vuln, code_smell
    severity: Severity
    description: str
    code_snippet: str = ""
    suggestion: str = ""
    detected_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    resolved: bool = False

class CodeScanRequest(BaseModel):
    directory_path: str
    extensions: List[str] = [".py", ".js", ".sh"]
    scan_type: str = "full"  # full, quick, security

class CodeScanResult(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    scan_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    directory_path: str
    total_files: int = 0
    total_issues: int = 0
    critical_count: int = 0
    high_count: int = 0
    medium_count: int = 0
    low_count: int = 0
    issues: List[Dict[str, Any]] = []
    scanned_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Git Integration Models
class GitBranch(BaseModel):
    name: str
    is_main: bool = False
    last_commit: str = ""
    commit_count: int = 0
    status: str = "active"

class GitStatus(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    main_branch: str = "obelisk"
    branches: List[GitBranch] = []
    submodules: List[str] = []
    last_sync: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# File Watcher Models
class WatchedFile(BaseModel):
    filename: str
    filepath: str
    file_type: str
    size: int
    modified_at: datetime
    content_preview: str = ""

class FileWatcherStatus(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    watch_directory: str
    is_active: bool = True
    files_detected: int = 0
    last_check: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    recent_files: List[WatchedFile] = []

# Dashboard Stats
class DashboardStats(BaseModel):
    equilex: Dict[str, Any]
    modmind: Dict[str, Any]
    syntax: Dict[str, Any]
    file_watcher: Dict[str, Any]
    git_status: Dict[str, Any]

# ==================== MOCK DATA GENERATORS ====================

def generate_mock_legal_cases() -> List[Dict]:
    cases = [
        {
            "id": str(uuid.uuid4()),
            "case_number": "EQL-2026-001",
            "title": "Consumer Complaint Analysis - BBB Data",
            "description": "Automated discovery of consumer complaints from BBB scraping operation",
            "status": "in_progress",
            "severity": "high",
            "assigned_agent": "scout_alpha",
            "discovery_date": datetime.now(timezone.utc).isoformat(),
            "last_updated": datetime.now(timezone.utc).isoformat(),
            "tags": ["bbb", "consumer", "automated"],
            "documents": ["complaint_batch_001.json", "analysis_report.pdf"],
            "notes": "Identified 47 potential violations"
        },
        {
            "id": str(uuid.uuid4()),
            "case_number": "EQL-2026-002",
            "title": "Yelp Review Pattern Detection",
            "description": "Suspicious review patterns detected in competitor analysis",
            "status": "open",
            "severity": "medium",
            "assigned_agent": None,
            "discovery_date": datetime.now(timezone.utc).isoformat(),
            "last_updated": datetime.now(timezone.utc).isoformat(),
            "tags": ["yelp", "competitor", "pattern"],
            "documents": ["yelp_data.json"],
            "notes": ""
        },
        {
            "id": str(uuid.uuid4()),
            "case_number": "EQL-2026-003",
            "title": "Market Dominance Protocol Violation",
            "description": "SCOUT SWARM detected potential antitrust concerns",
            "status": "open",
            "severity": "critical",
            "assigned_agent": "threat_modeler",
            "discovery_date": datetime.now(timezone.utc).isoformat(),
            "last_updated": datetime.now(timezone.utc).isoformat(),
            "tags": ["scout_swarm", "antitrust", "critical"],
            "documents": ["market_analysis.pdf", "competitor_vulns.json"],
            "notes": "Requires immediate executive review"
        }
    ]
    return cases

def generate_mock_agents() -> List[Dict]:
    agents = [
        {
            "id": str(uuid.uuid4()),
            "name": "Reaper-Alpha",
            "agent_type": "reaper",
            "status": "running",
            "last_heartbeat": datetime.now(timezone.utc).isoformat(),
            "tasks_completed": 1247,
            "tasks_failed": 3,
            "current_task": "Scanning /storage/ED7B-AD5A/root_2026/",
            "config": {"scan_depth": 5, "extensions": [".py", ".js"]},
            "logs": ["[INFO] Scan started", "[INFO] Found 342 files"]
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Harvester-Beta",
            "agent_type": "harvester",
            "status": "idle",
            "last_heartbeat": datetime.now(timezone.utc).isoformat(),
            "tasks_completed": 892,
            "tasks_failed": 12,
            "current_task": None,
            "config": {"target_sites": ["bbb.org", "yelp.com"]},
            "logs": ["[INFO] Harvest complete", "[WARN] Rate limit approached"]
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Scout-Gamma",
            "agent_type": "scout",
            "status": "running",
            "last_heartbeat": datetime.now(timezone.utc).isoformat(),
            "tasks_completed": 2103,
            "tasks_failed": 7,
            "current_task": "Competitor vulnerability assessment",
            "config": {"mode": "offensive", "protocol": "SCOUT_SWARM"},
            "logs": ["[INFO] Target acquired", "[INFO] Weakness identified"]
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Syntax-Delta",
            "agent_type": "syntax",
            "status": "online",
            "last_heartbeat": datetime.now(timezone.utc).isoformat(),
            "tasks_completed": 567,
            "tasks_failed": 0,
            "current_task": "Code quality analysis",
            "config": {"lint_rules": "strict", "loop_detection": True},
            "logs": ["[INFO] Analysis running", "[INFO] 12 issues found"]
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Threat-Modeler",
            "agent_type": "threat_modeler",
            "status": "running",
            "last_heartbeat": datetime.now(timezone.utc).isoformat(),
            "tasks_completed": 89,
            "tasks_failed": 2,
            "current_task": "Competitor weakness exploitation analysis",
            "config": {"intensity": "high", "mode": "hunter"},
            "logs": ["[INFO] Crack identified", "[INFO] Narrative generated"]
        }
    ]
    return agents

def generate_mock_code_issues() -> List[Dict]:
    issues = [
        {
            "id": str(uuid.uuid4()),
            "file_path": "/home/code_city/obelisk/modmind.py",
            "line_number": 142,
            "issue_type": "loop_detected",
            "severity": "high",
            "description": "Potential infinite loop detected in agent orchestration",
            "code_snippet": "while agent.status != 'complete':",
            "suggestion": "Add timeout or max iterations guard",
            "detected_at": datetime.now(timezone.utc).isoformat(),
            "resolved": False
        },
        {
            "id": str(uuid.uuid4()),
            "file_path": "/home/code_city/obelisk/attack_generator.py",
            "line_number": 87,
            "issue_type": "security_vuln",
            "severity": "critical",
            "description": "Possible command injection vulnerability",
            "code_snippet": "subprocess.call(f'rm -rf {user_input}')",
            "suggestion": "Sanitize user input before shell execution",
            "detected_at": datetime.now(timezone.utc).isoformat(),
            "resolved": False
        },
        {
            "id": str(uuid.uuid4()),
            "file_path": "/home/code_city/obelisk/harvester.py",
            "line_number": 234,
            "issue_type": "code_smell",
            "severity": "medium",
            "description": "Function exceeds recommended complexity",
            "code_snippet": "def process_all_targets(...):",
            "suggestion": "Refactor into smaller, focused functions",
            "detected_at": datetime.now(timezone.utc).isoformat(),
            "resolved": False
        },
        {
            "id": str(uuid.uuid4()),
            "file_path": "/home/code_city/obelisk/scout_swarm.py",
            "line_number": 56,
            "issue_type": "syntax_error",
            "severity": "low",
            "description": "Unused import detected",
            "code_snippet": "import unused_module",
            "suggestion": "Remove unused import",
            "detected_at": datetime.now(timezone.utc).isoformat(),
            "resolved": True
        }
    ]
    return issues

def generate_mock_git_status() -> Dict:
    return {
        "id": str(uuid.uuid4()),
        "main_branch": "obelisk",
        "branches": [
            {"name": "obelisk", "is_main": True, "last_commit": "feat: SCOUT SWARM integration", "commit_count": 147, "status": "active"},
            {"name": "syntax", "is_main": False, "last_commit": "fix: loop detection algorithm", "commit_count": 23, "status": "active"},
            {"name": "modmind", "is_main": False, "last_commit": "add: reaper control panel", "commit_count": 45, "status": "active"},
            {"name": "equilex", "is_main": False, "last_commit": "feat: case discovery analyzer", "commit_count": 31, "status": "active"},
            {"name": "coach-bleek", "is_main": False, "last_commit": "wip: training protocols", "commit_count": 12, "status": "stale"}
        ],
        "submodules": ["syntax", "modmind", "equilex", "coach-bleek", "rap-genius", "threat-modeler"],
        "last_sync": datetime.now(timezone.utc).isoformat()
    }

def generate_mock_file_watcher() -> Dict:
    return {
        "id": str(uuid.uuid4()),
        "watch_directory": "/storage/ED7B-AD5A/root_2026/termux_output/",
        "is_active": True,
        "files_detected": 23,
        "last_check": datetime.now(timezone.utc).isoformat(),
        "recent_files": [
            {"filename": "reaper_scan_001.json", "filepath": "/termux_output/reaper_scan_001.json", "file_type": "json", "size": 4521, "modified_at": datetime.now(timezone.utc).isoformat(), "content_preview": '{"scan_id": "RSC-001", "targets": 47}'},
            {"filename": "harvest_results.json", "filepath": "/termux_output/harvest_results.json", "file_type": "json", "size": 12890, "modified_at": datetime.now(timezone.utc).isoformat(), "content_preview": '{"source": "bbb.org", "records": 234}'},
            {"filename": "code_city_state.json", "filepath": "/termux_output/code_city_state.json", "file_type": "json", "size": 8934, "modified_at": datetime.now(timezone.utc).isoformat(), "content_preview": '{"buildings": 45, "destroyed": 3}'}
        ]
    }

# ==================== API ROUTES ====================

# Root
@api_router.get("/")
async def root():
    return {"message": "Code City 2.0 Integration Hub", "version": "2.0.0", "status": "operational"}

# Status Routes
@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)
    doc = status_obj.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    await db.status_checks.insert_one(doc)
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    for check in status_checks:
        if isinstance(check['timestamp'], str):
            check['timestamp'] = datetime.fromisoformat(check['timestamp'])
    return status_checks

# Dashboard Stats
@api_router.get("/dashboard/stats")
async def get_dashboard_stats():
    """Get aggregated stats for all dashboard cards"""
    cases = generate_mock_legal_cases()
    agents = generate_mock_agents()
    issues = generate_mock_code_issues()
    git = generate_mock_git_status()
    watcher = generate_mock_file_watcher()
    
    return {
        "equilex": {
            "total_cases": len(cases),
            "open_cases": len([c for c in cases if c["status"] == "open"]),
            "critical_cases": len([c for c in cases if c["severity"] == "critical"]),
            "in_progress": len([c for c in cases if c["status"] == "in_progress"])
        },
        "modmind": {
            "total_agents": len(agents),
            "online_agents": len([a for a in agents if a["status"] in ["online", "running"]]),
            "tasks_completed": sum(a["tasks_completed"] for a in agents),
            "tasks_failed": sum(a["tasks_failed"] for a in agents)
        },
        "syntax": {
            "total_issues": len(issues),
            "critical_issues": len([i for i in issues if i["severity"] == "critical"]),
            "resolved_issues": len([i for i in issues if i["resolved"]]),
            "unresolved_issues": len([i for i in issues if not i["resolved"]])
        },
        "file_watcher": {
            "is_active": watcher["is_active"],
            "files_detected": watcher["files_detected"],
            "watch_directory": watcher["watch_directory"]
        },
        "git_status": {
            "main_branch": git["main_branch"],
            "total_branches": len(git["branches"]),
            "submodules": len(git["submodules"])
        }
    }

# EquiLex Routes - Legal Case Discovery
@api_router.get("/equilex/cases")
async def get_legal_cases():
    """Get all legal cases"""
    # Try DB first, fallback to mock
    cases = await db.legal_cases.find({}, {"_id": 0}).to_list(100)
    if not cases:
        cases = generate_mock_legal_cases()
    return {"cases": cases, "total": len(cases)}

@api_router.post("/equilex/cases")
async def create_legal_case(case: LegalCaseCreate):
    """Create a new legal case"""
    case_obj = LegalCase(**case.model_dump())
    doc = case_obj.model_dump()
    doc['discovery_date'] = doc['discovery_date'].isoformat()
    doc['last_updated'] = doc['last_updated'].isoformat()
    await db.legal_cases.insert_one(doc)
    return case_obj.model_dump()

@api_router.get("/equilex/cases/{case_id}")
async def get_legal_case(case_id: str):
    """Get a specific legal case"""
    case = await db.legal_cases.find_one({"id": case_id}, {"_id": 0})
    if not case:
        # Check mock data
        cases = generate_mock_legal_cases()
        case = next((c for c in cases if c["id"] == case_id), None)
    if not case:
        return JSONResponse(status_code=404, content={"error": "Case not found"})
    return case

@api_router.patch("/equilex/cases/{case_id}")
async def update_legal_case(case_id: str, updates: Dict[str, Any]):
    """Update a legal case"""
    updates["last_updated"] = datetime.now(timezone.utc).isoformat()
    result = await db.legal_cases.update_one({"id": case_id}, {"$set": updates})
    if result.modified_count == 0:
        return JSONResponse(status_code=404, content={"error": "Case not found"})
    return {"message": "Case updated", "case_id": case_id}

# ModMind Routes - Agent Control
@api_router.get("/modmind/agents")
async def get_agents():
    """Get all agents"""
    agents = await db.agents.find({}, {"_id": 0}).to_list(100)
    if not agents:
        agents = generate_mock_agents()
    return {"agents": agents, "total": len(agents)}

@api_router.post("/modmind/agents")
async def create_agent(agent: AgentCreate):
    """Register a new agent"""
    agent_obj = Agent(**agent.model_dump())
    doc = agent_obj.model_dump()
    doc['last_heartbeat'] = doc['last_heartbeat'].isoformat()
    await db.agents.insert_one(doc)
    return agent_obj.model_dump()

@api_router.get("/modmind/agents/{agent_id}")
async def get_agent(agent_id: str):
    """Get a specific agent"""
    agent = await db.agents.find_one({"id": agent_id}, {"_id": 0})
    if not agent:
        agents = generate_mock_agents()
        agent = next((a for a in agents if a["id"] == agent_id), None)
    if not agent:
        return JSONResponse(status_code=404, content={"error": "Agent not found"})
    return agent

@api_router.post("/modmind/agents/command")
async def send_agent_command(command: AgentCommand):
    """Send a command to an agent"""
    logger.info(f"Command received: {command.command} for agent {command.agent_id}")
    # Simulate command execution
    return {
        "message": f"Command '{command.command}' sent to agent",
        "agent_id": command.agent_id,
        "status": "acknowledged",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

@api_router.post("/modmind/agents/{agent_id}/heartbeat")
async def agent_heartbeat(agent_id: str):
    """Receive heartbeat from agent"""
    await db.agents.update_one(
        {"id": agent_id},
        {"$set": {"last_heartbeat": datetime.now(timezone.utc).isoformat(), "status": "online"}}
    )
    return {"message": "Heartbeat received", "agent_id": agent_id}

# Syntax Routes - Code Quality
@api_router.get("/syntax/issues")
async def get_code_issues():
    """Get all code issues"""
    issues = await db.code_issues.find({}, {"_id": 0}).to_list(100)
    if not issues:
        issues = generate_mock_code_issues()
    return {"issues": issues, "total": len(issues)}

@api_router.post("/syntax/scan")
async def start_code_scan(request: CodeScanRequest):
    """Start a code scan"""
    scan_id = str(uuid.uuid4())
    # Simulate scan results
    mock_issues = generate_mock_code_issues()
    result = CodeScanResult(
        scan_id=scan_id,
        directory_path=request.directory_path,
        total_files=47,
        total_issues=len(mock_issues),
        critical_count=len([i for i in mock_issues if i["severity"] == "critical"]),
        high_count=len([i for i in mock_issues if i["severity"] == "high"]),
        medium_count=len([i for i in mock_issues if i["severity"] == "medium"]),
        low_count=len([i for i in mock_issues if i["severity"] == "low"]),
        issues=mock_issues
    )
    doc = result.model_dump()
    doc['scanned_at'] = doc['scanned_at'].isoformat()
    await db.code_scans.insert_one(doc)
    return result.model_dump()

@api_router.get("/syntax/scans/{scan_id}")
async def get_scan_result(scan_id: str):
    """Get a specific scan result"""
    scan = await db.code_scans.find_one({"scan_id": scan_id}, {"_id": 0})
    if not scan:
        return JSONResponse(status_code=404, content={"error": "Scan not found"})
    return scan

@api_router.patch("/syntax/issues/{issue_id}/resolve")
async def resolve_issue(issue_id: str):
    """Mark an issue as resolved"""
    result = await db.code_issues.update_one({"id": issue_id}, {"$set": {"resolved": True}})
    return {"message": "Issue resolved", "issue_id": issue_id}

# Git Integration Routes
@api_router.get("/git/status")
async def get_git_status():
    """Get Git repository status"""
    status = await db.git_status.find_one({}, {"_id": 0})
    if not status:
        status = generate_mock_git_status()
    return status

@api_router.get("/git/branches")
async def get_git_branches():
    """Get all branches"""
    status = generate_mock_git_status()
    return {"branches": status["branches"], "main_branch": status["main_branch"]}

@api_router.get("/git/submodules")
async def get_git_submodules():
    """Get all submodules"""
    status = generate_mock_git_status()
    return {"submodules": status["submodules"]}

# File Watcher Routes
@api_router.get("/filewatcher/status")
async def get_file_watcher_status():
    """Get file watcher status"""
    status = await db.file_watcher.find_one({}, {"_id": 0})
    if not status:
        status = generate_mock_file_watcher()
    return status

@api_router.get("/filewatcher/files")
async def get_watched_files():
    """Get recently detected files"""
    status = generate_mock_file_watcher()
    return {"files": status["recent_files"], "total": status["files_detected"]}

@api_router.post("/filewatcher/poll")
async def poll_directory(directory: Optional[str] = None):
    """Poll directory for new files"""
    watcher = generate_mock_file_watcher()
    return {
        "message": "Poll completed",
        "directory": directory or watcher["watch_directory"],
        "files_found": watcher["files_detected"],
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

# WebSocket for real-time updates
connected_clients: List[WebSocket] = []

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    connected_clients.append(websocket)
    logger.info(f"WebSocket client connected. Total clients: {len(connected_clients)}")
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            # Handle incoming messages
            if message.get("type") == "heartbeat":
                await websocket.send_json({"type": "heartbeat_ack", "timestamp": datetime.now(timezone.utc).isoformat()})
            elif message.get("type") == "subscribe":
                await websocket.send_json({"type": "subscribed", "channel": message.get("channel")})
    except WebSocketDisconnect:
        connected_clients.remove(websocket)
        logger.info(f"WebSocket client disconnected. Total clients: {len(connected_clients)}")

async def broadcast_update(update_type: str, data: Dict):
    """Broadcast update to all connected clients"""
    message = {"type": update_type, "data": data, "timestamp": datetime.now(timezone.utc).isoformat()}
    for client in connected_clients:
        try:
            await client.send_json(message)
        except:
            pass

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
