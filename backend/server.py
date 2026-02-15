from fastapi import FastAPI, APIRouter, WebSocket, WebSocketDisconnect, UploadFile, File
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import asyncio
import json
import re
import tempfile
import hashlib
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

class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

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

class Agent(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    agent_type: str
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
    command: str
    params: Dict[str, Any] = {}

class CodeIssue(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    file_path: str
    line_number: int
    issue_type: str
    severity: Severity
    description: str
    code_snippet: str = ""
    suggestion: str = ""
    detected_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    resolved: bool = False

class CodeScanRequest(BaseModel):
    directory_path: str
    extensions: List[str] = [".py", ".js", ".sh"]
    scan_type: str = "full"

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

# Voice Command Models
class VoiceCommandRequest(BaseModel):
    command_text: str

class VoiceCommandResponse(BaseModel):
    original_text: str
    intent: str
    action: str
    target: Optional[str] = None
    parameters: Dict[str, Any] = {}
    response_message: str

# ==================== VOICE COMMAND PARSER ====================

def parse_voice_command(text: str) -> Dict[str, Any]:
    """Parse natural language voice command into actionable intent"""
    text = text.lower().strip()
    
    # Navigation commands
    nav_patterns = {
        r"(go to|open|show|navigate to|take me to)\s*(equilex|legal|cases?)": {"intent": "navigate", "action": "go_to", "target": "equilex"},
        r"(go to|open|show|navigate to|take me to)\s*(modmind|agents?|control)": {"intent": "navigate", "action": "go_to", "target": "modmind"},
        r"(go to|open|show|navigate to|take me to)\s*(syntax|code|issues?)": {"intent": "navigate", "action": "go_to", "target": "syntax"},
        r"(go to|open|show|navigate to|take me to)\s*(git|branches?|obelisk)": {"intent": "navigate", "action": "go_to", "target": "git"},
        r"(go to|open|show|navigate to|take me to)\s*(files?|watcher|termux)": {"intent": "navigate", "action": "go_to", "target": "filewatcher"},
        r"(go |back\s*)?home|dashboard|main": {"intent": "navigate", "action": "go_to", "target": "home"},
    }
    
    # Action commands
    action_patterns = {
        r"(start|run|begin)\s*(scan|scanning|analysis)": {"intent": "action", "action": "start_scan", "target": "syntax"},
        r"(stop|pause|halt)\s*(all|agents?)?": {"intent": "action", "action": "stop_agents", "target": "modmind"},
        r"(start|run|activate)\s*(all|agents?)": {"intent": "action", "action": "start_agents", "target": "modmind"},
        r"(refresh|reload|update)": {"intent": "action", "action": "refresh", "target": "all"},
        r"(poll|check)\s*(files?|directory)?": {"intent": "action", "action": "poll_files", "target": "filewatcher"},
    }
    
    # Query commands
    query_patterns = {
        r"(how many|count|total)\s*(cases?|legal)": {"intent": "query", "action": "count", "target": "equilex"},
        r"(how many|count|total)\s*(agents?|online)": {"intent": "query", "action": "count", "target": "modmind"},
        r"(how many|count|total)\s*(issues?|bugs?|problems?)": {"intent": "query", "action": "count", "target": "syntax"},
        r"(status|what.s happening|report)": {"intent": "query", "action": "status", "target": "all"},
        r"(critical|urgent|important)": {"intent": "query", "action": "critical", "target": "all"},
    }
    
    # Detail commands
    detail_patterns = {
        r"(show|open|view|details?)\s*(case|first|last)?\s*(\d+|one|two|three)?": {"intent": "detail", "action": "view_detail", "target": "equilex"},
        r"(show|open|view)\s*(agent|reaper|harvester|scout)": {"intent": "detail", "action": "view_detail", "target": "modmind"},
    }
    
    # Check all pattern groups
    all_patterns = [nav_patterns, action_patterns, query_patterns, detail_patterns]
    
    for pattern_group in all_patterns:
        for pattern, result in pattern_group.items():
            if re.search(pattern, text):
                return {**result, "parameters": {}}
    
    # Default fallback - try to understand intent
    if any(word in text for word in ["help", "what can", "how do"]):
        return {
            "intent": "help",
            "action": "show_help",
            "target": None,
            "parameters": {}
        }
    
    return {
        "intent": "unknown",
        "action": "unknown",
        "target": None,
        "parameters": {"original_text": text}
    }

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
            "notes": "Identified 47 potential violations",
            "xp_reward": 150,
            "difficulty": "hard"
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
            "notes": "",
            "xp_reward": 75,
            "difficulty": "medium"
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
            "notes": "Requires immediate executive review",
            "xp_reward": 500,
            "difficulty": "legendary"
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
            "logs": ["[INFO] Scan started", "[INFO] Found 342 files"],
            "level": 42,
            "power": 89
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
            "logs": ["[INFO] Harvest complete", "[WARN] Rate limit approached"],
            "level": 38,
            "power": 72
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
            "logs": ["[INFO] Target acquired", "[INFO] Weakness identified"],
            "level": 55,
            "power": 95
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
            "logs": ["[INFO] Analysis running", "[INFO] 12 issues found"],
            "level": 31,
            "power": 67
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
            "logs": ["[INFO] Crack identified", "[INFO] Narrative generated"],
            "level": 67,
            "power": 98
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
            "resolved": False,
            "bounty": 50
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
            "resolved": False,
            "bounty": 200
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
            "resolved": False,
            "bounty": 25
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
            "resolved": True,
            "bounty": 10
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

# Gamification stats
def get_gamification_stats() -> Dict:
    return {
        "user_level": 23,
        "total_xp": 4750,
        "xp_to_next_level": 5000,
        "rank": "Code Hunter",
        "streak_days": 7,
        "achievements": [
            {"id": "first_scan", "name": "First Blood", "description": "Complete your first code scan", "unlocked": True},
            {"id": "bug_hunter", "name": "Bug Hunter", "description": "Find 100 bugs", "unlocked": True},
            {"id": "night_owl", "name": "Night Owl", "description": "Use the app past midnight", "unlocked": True},
            {"id": "perfectionist", "name": "Perfectionist", "description": "Resolve 50 issues", "unlocked": False},
        ],
        "daily_missions": [
            {"id": "dm1", "name": "Scan 3 directories", "progress": 2, "target": 3, "xp_reward": 50},
            {"id": "dm2", "name": "Resolve 5 issues", "progress": 3, "target": 5, "xp_reward": 75},
            {"id": "dm3", "name": "Deploy 2 agents", "progress": 2, "target": 2, "xp_reward": 100, "completed": True},
        ]
    }

# ==================== API ROUTES ====================

@api_router.get("/")
async def root():
    return {"message": "Code City 2.0 Integration Hub", "version": "2.0.0", "status": "operational"}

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
    cases = generate_mock_legal_cases()
    agents = generate_mock_agents()
    issues = generate_mock_code_issues()
    git = generate_mock_git_status()
    watcher = generate_mock_file_watcher()
    gamification = get_gamification_stats()
    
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
        },
        "gamification": gamification
    }

# EquiLex Routes
@api_router.get("/equilex/cases")
async def get_legal_cases():
    cases = await db.legal_cases.find({}, {"_id": 0}).to_list(100)
    if not cases:
        cases = generate_mock_legal_cases()
    return {"cases": cases, "total": len(cases)}

@api_router.post("/equilex/cases")
async def create_legal_case(case: LegalCaseCreate):
    case_obj = LegalCase(**case.model_dump())
    doc = case_obj.model_dump()
    doc['discovery_date'] = doc['discovery_date'].isoformat()
    doc['last_updated'] = doc['last_updated'].isoformat()
    await db.legal_cases.insert_one(doc)
    return case_obj.model_dump()

@api_router.get("/equilex/cases/{case_id}")
async def get_legal_case(case_id: str):
    case = await db.legal_cases.find_one({"id": case_id}, {"_id": 0})
    if not case:
        cases = generate_mock_legal_cases()
        case = next((c for c in cases if c["id"] == case_id), None)
    if not case:
        return JSONResponse(status_code=404, content={"error": "Case not found"})
    return case

@api_router.patch("/equilex/cases/{case_id}")
async def update_legal_case(case_id: str, updates: Dict[str, Any]):
    updates["last_updated"] = datetime.now(timezone.utc).isoformat()
    result = await db.legal_cases.update_one({"id": case_id}, {"$set": updates})
    if result.modified_count == 0:
        return JSONResponse(status_code=404, content={"error": "Case not found"})
    return {"message": "Case updated", "case_id": case_id}

# ModMind Routes
@api_router.get("/modmind/agents")
async def get_agents():
    agents = await db.agents.find({}, {"_id": 0}).to_list(100)
    if not agents:
        agents = generate_mock_agents()
    return {"agents": agents, "total": len(agents)}

@api_router.post("/modmind/agents")
async def create_agent(agent: AgentCreate):
    agent_obj = Agent(**agent.model_dump())
    doc = agent_obj.model_dump()
    doc['last_heartbeat'] = doc['last_heartbeat'].isoformat()
    await db.agents.insert_one(doc)
    return agent_obj.model_dump()

@api_router.get("/modmind/agents/{agent_id}")
async def get_agent(agent_id: str):
    agent = await db.agents.find_one({"id": agent_id}, {"_id": 0})
    if not agent:
        agents = generate_mock_agents()
        agent = next((a for a in agents if a["id"] == agent_id), None)
    if not agent:
        return JSONResponse(status_code=404, content={"error": "Agent not found"})
    return agent

@api_router.post("/modmind/agents/command")
async def send_agent_command(command: AgentCommand):
    logger.info(f"Command received: {command.command} for agent {command.agent_id}")
    return {
        "message": f"Command '{command.command}' sent to agent",
        "agent_id": command.agent_id,
        "status": "acknowledged",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

@api_router.post("/modmind/agents/{agent_id}/heartbeat")
async def agent_heartbeat(agent_id: str):
    await db.agents.update_one(
        {"id": agent_id},
        {"$set": {"last_heartbeat": datetime.now(timezone.utc).isoformat(), "status": "online"}}
    )
    return {"message": "Heartbeat received", "agent_id": agent_id}

# Syntax Routes
@api_router.get("/syntax/issues")
async def get_code_issues():
    issues = await db.code_issues.find({}, {"_id": 0}).to_list(100)
    if not issues:
        issues = generate_mock_code_issues()
    return {"issues": issues, "total": len(issues)}

@api_router.post("/syntax/scan")
async def start_code_scan(request: CodeScanRequest):
    scan_id = str(uuid.uuid4())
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
    scan = await db.code_scans.find_one({"scan_id": scan_id}, {"_id": 0})
    if not scan:
        return JSONResponse(status_code=404, content={"error": "Scan not found"})
    return scan

@api_router.patch("/syntax/issues/{issue_id}/resolve")
async def resolve_issue(issue_id: str):
    result = await db.code_issues.update_one({"id": issue_id}, {"$set": {"resolved": True}})
    return {"message": "Issue resolved", "issue_id": issue_id, "xp_earned": 25}

# Git Integration Routes
@api_router.get("/git/status")
async def get_git_status():
    status = await db.git_status.find_one({}, {"_id": 0})
    if not status:
        status = generate_mock_git_status()
    return status

@api_router.get("/git/branches")
async def get_git_branches():
    status = generate_mock_git_status()
    return {"branches": status["branches"], "main_branch": status["main_branch"]}

@api_router.get("/git/submodules")
async def get_git_submodules():
    status = generate_mock_git_status()
    return {"submodules": status["submodules"]}

# File Watcher Routes
@api_router.get("/filewatcher/status")
async def get_file_watcher_status():
    status = await db.file_watcher.find_one({}, {"_id": 0})
    if not status:
        status = generate_mock_file_watcher()
    return status

@api_router.get("/filewatcher/files")
async def get_watched_files():
    status = generate_mock_file_watcher()
    return {"files": status["recent_files"], "total": status["files_detected"]}

@api_router.post("/filewatcher/poll")
async def poll_directory(directory: Optional[str] = None):
    watcher = generate_mock_file_watcher()
    return {
        "message": "Poll completed",
        "directory": directory or watcher["watch_directory"],
        "files_found": watcher["files_detected"],
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

# Voice Command Routes
@api_router.post("/voice/command")
async def process_voice_command(request: VoiceCommandRequest):
    """Process a text-based voice command"""
    parsed = parse_voice_command(request.command_text)
    
    response_messages = {
        ("navigate", "go_to", "equilex"): "Opening EquiLex legal case discovery",
        ("navigate", "go_to", "modmind"): "Opening ModMind agent control panel",
        ("navigate", "go_to", "syntax"): "Opening Syntax code analysis",
        ("navigate", "go_to", "git"): "Opening Git repository status",
        ("navigate", "go_to", "filewatcher"): "Opening File Watcher",
        ("navigate", "go_to", "home"): "Returning to dashboard",
        ("action", "start_scan", "syntax"): "Starting code scan now",
        ("action", "stop_agents", "modmind"): "Stopping all agents",
        ("action", "start_agents", "modmind"): "Activating all agents",
        ("action", "refresh", "all"): "Refreshing all data",
        ("action", "poll_files", "filewatcher"): "Polling for new files",
        ("query", "count", "equilex"): f"You have 3 total cases, 1 critical",
        ("query", "count", "modmind"): f"5 agents total, 4 currently online",
        ("query", "count", "syntax"): f"4 issues found, 1 critical",
        ("query", "status", "all"): "System operational. All modules online.",
        ("query", "critical", "all"): "1 critical legal case, 1 critical code issue requiring attention",
        ("help", "show_help", None): "You can say: Go to EquiLex, Start scan, Show status, or navigate to any module",
    }
    
    key = (parsed["intent"], parsed["action"], parsed["target"])
    response_msg = response_messages.get(key, f"Command received: {request.command_text}")
    
    return VoiceCommandResponse(
        original_text=request.command_text,
        intent=parsed["intent"],
        action=parsed["action"],
        target=parsed["target"],
        parameters=parsed["parameters"],
        response_message=response_msg
    )

@api_router.post("/voice/transcribe")
async def transcribe_audio(file: UploadFile = File(...)):
    """Transcribe audio file to text using Whisper"""
    try:
        from emergentintegrations.llm.openai import OpenAISpeechToText
        
        stt = OpenAISpeechToText(api_key=os.getenv("EMERGENT_LLM_KEY"))
        
        # Save uploaded file temporarily
        with tempfile.NamedTemporaryFile(delete=False, suffix=".webm") as tmp:
            content = await file.read()
            tmp.write(content)
            tmp_path = tmp.name
        
        # Transcribe
        with open(tmp_path, "rb") as audio_file:
            response = await stt.transcribe(
                file=audio_file,
                model="whisper-1",
                response_format="json",
                language="en"
            )
        
        # Clean up
        os.unlink(tmp_path)
        
        transcribed_text = response.text
        
        # Parse the command
        parsed = parse_voice_command(transcribed_text)
        
        return {
            "transcribed_text": transcribed_text,
            "command": parsed
        }
        
    except Exception as e:
        logger.error(f"Transcription error: {e}")
        return JSONResponse(
            status_code=500,
            content={"error": f"Transcription failed: {str(e)}"}
        )

# Gamification Routes
@api_router.get("/gamification/stats")
async def get_gamification_stats_route():
    return get_gamification_stats()

@api_router.post("/gamification/claim-reward/{mission_id}")
async def claim_mission_reward(mission_id: str):
    return {
        "message": "Reward claimed!",
        "mission_id": mission_id,
        "xp_earned": 100,
        "new_total_xp": 4850
    }

# ==================== CHECKPOINT/STAGING SYSTEM ====================

# Checkpoint storage
checkpoints: Dict[str, Dict] = {}

class CheckpointCreate(BaseModel):
    name: str
    description: str = ""
    tags: List[str] = []

class CheckpointResponse(BaseModel):
    id: str
    name: str
    description: str
    timestamp: str
    state_hash: str
    tags: List[str]
    stats_snapshot: Dict[str, Any]

@api_router.post("/checkpoint/create")
async def create_checkpoint(checkpoint: CheckpointCreate):
    """Create a conversational checkpoint (like git commit)"""
    checkpoint_id = f"chk-{str(uuid.uuid4())[:8]}"
    timestamp = datetime.now(timezone.utc).isoformat()
    
    # Capture current state
    stats = await get_dashboard_stats()
    state_snapshot = {
        "equilex": stats.get("equilex", {}),
        "modmind": stats.get("modmind", {}),
        "syntax": stats.get("syntax", {}),
        "gamification": stats.get("gamification", {})
    }
    
    # Create hash of state
    state_hash = hashlib.md5(json.dumps(state_snapshot, sort_keys=True).encode()).hexdigest()[:12]
    
    checkpoint_data = {
        "id": checkpoint_id,
        "name": checkpoint.name,
        "description": checkpoint.description,
        "timestamp": timestamp,
        "state_hash": state_hash,
        "tags": checkpoint.tags,
        "stats_snapshot": state_snapshot
    }
    
    # Store in memory and DB (make a copy for DB to avoid _id mutation)
    checkpoints[checkpoint_id] = checkpoint_data
    db_doc = dict(checkpoint_data)
    await db.checkpoints.insert_one(db_doc)
    
    return checkpoint_data

@api_router.get("/checkpoint/list")
async def list_checkpoints():
    """List all checkpoints (like git log)"""
    db_checkpoints = await db.checkpoints.find({}, {"_id": 0}).sort("timestamp", -1).to_list(50)
    return {"checkpoints": db_checkpoints, "total": len(db_checkpoints)}

@api_router.get("/checkpoint/{checkpoint_id}")
async def get_checkpoint(checkpoint_id: str):
    """Get a specific checkpoint (like git show)"""
    checkpoint = await db.checkpoints.find_one({"id": checkpoint_id}, {"_id": 0})
    if not checkpoint:
        return JSONResponse(status_code=404, content={"error": "Checkpoint not found"})
    return checkpoint

@api_router.post("/checkpoint/diff/{checkpoint_id}")
async def diff_checkpoint(checkpoint_id: str):
    """Compare current state to checkpoint (like git diff)"""
    checkpoint = await db.checkpoints.find_one({"id": checkpoint_id}, {"_id": 0})
    if not checkpoint:
        return JSONResponse(status_code=404, content={"error": "Checkpoint not found"})
    
    # Get current state
    current_stats = await get_dashboard_stats()
    saved_stats = checkpoint.get("stats_snapshot", {})
    
    # Calculate differences
    diffs = []
    for module in ["equilex", "modmind", "syntax"]:
        current = current_stats.get(module, {})
        saved = saved_stats.get(module, {})
        for key in set(list(current.keys()) + list(saved.keys())):
            if current.get(key) != saved.get(key):
                diffs.append({
                    "module": module,
                    "field": key,
                    "was": saved.get(key),
                    "now": current.get(key)
                })
    
    return {
        "checkpoint_id": checkpoint_id,
        "checkpoint_name": checkpoint.get("name"),
        "created_at": checkpoint.get("timestamp"),
        "differences": diffs,
        "has_changes": len(diffs) > 0
    }

@api_router.delete("/checkpoint/{checkpoint_id}")
async def delete_checkpoint(checkpoint_id: str):
    """Delete a checkpoint"""
    result = await db.checkpoints.delete_one({"id": checkpoint_id})
    if result.deleted_count == 0:
        return JSONResponse(status_code=404, content={"error": "Checkpoint not found"})
    if checkpoint_id in checkpoints:
        del checkpoints[checkpoint_id]
    return {"message": "Checkpoint deleted", "id": checkpoint_id}

# ==================== GEMINI AI WRAPPER ====================

# Gemini Chat Models
class GeminiChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None
    context: Optional[str] = None  # equilex, modmind, syntax, general
    include_history: bool = True

class GeminiChatResponse(BaseModel):
    response: str
    session_id: str
    context: str
    tokens_used: Optional[int] = None

class GeminiAnalysisRequest(BaseModel):
    content: str
    analysis_type: str  # code_review, legal_summary, threat_analysis, agent_config
    options: Dict[str, Any] = {}

class GeminiAnalysisResponse(BaseModel):
    analysis: str
    analysis_type: str
    insights: List[str] = []
    recommendations: List[str] = []
    severity: Optional[str] = None
    confidence: float = 0.0

# Store chat sessions in memory (use MongoDB for production)
gemini_sessions: Dict[str, List[Dict]] = {}

def get_system_prompt(context: str) -> str:
    """Get context-specific system prompt for Gemini"""
    prompts = {
        "equilex": """You are EquiLex AI, a legal case discovery assistant for Code City 2.0.
You help analyze legal cases, consumer complaints, and regulatory violations.
Respond concisely and professionally. Focus on:
- Case severity assessment
- Pattern detection in complaints
- Actionable legal insights
- Risk evaluation
Keep responses under 200 words unless asked for detail.""",
        
        "modmind": """You are ModMind AI, an autonomous agent orchestration assistant for Code City 2.0.
You help manage and optimize AI agents (reapers, harvesters, scouts, threat modelers).
Focus on:
- Agent status and health monitoring
- Task optimization recommendations
- Swarm coordination strategies
- Security protocols
Respond in a tactical, efficient manner. Keep responses action-oriented.""",
        
        "syntax": """You are Syntax AI, a code quality and security analysis assistant for Code City 2.0.
You specialize in:
- Code vulnerability detection
- Loop and performance issue identification
- Security best practices
- Refactoring suggestions
Provide specific, actionable code improvement advice. Be direct and technical.""",
        
        "general": """You are Code City 2.0 AI, the central intelligence for the Integration Hub.
You assist with navigation, system status, and cross-module coordination.
The user may have accessibility needs (difficulty typing), so:
- Keep responses concise and clear
- Offer voice-friendly summaries
- Suggest next actions proactively
Be helpful, efficient, and supportive."""
    }
    return prompts.get(context, prompts["general"])

@api_router.post("/gemini/chat", response_model=GeminiChatResponse)
async def gemini_chat(request: GeminiChatRequest):
    """Live Gemini AI chat endpoint"""
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        
        session_id = request.session_id or str(uuid.uuid4())
        context = request.context or "general"
        
        # Initialize chat with Gemini
        chat = LlmChat(
            api_key=os.getenv("EMERGENT_LLM_KEY"),
            session_id=session_id,
            system_message=get_system_prompt(context)
        ).with_model("gemini", "gemini-3-flash-preview")
        
        # Build message with history context if available
        message_text = request.message
        if request.include_history and session_id in gemini_sessions:
            recent_history = gemini_sessions[session_id][-5:]  # Last 5 messages
            history_context = "\n".join([f"User: {m['user']}\nAI: {m['ai']}" for m in recent_history])
            message_text = f"Previous conversation:\n{history_context}\n\nCurrent message: {request.message}"
        
        # Send message
        user_message = UserMessage(text=message_text)
        response = await chat.send_message(user_message)
        
        # Store in session history
        if session_id not in gemini_sessions:
            gemini_sessions[session_id] = []
        gemini_sessions[session_id].append({
            "user": request.message,
            "ai": response,
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
        
        # Also store in MongoDB for persistence
        await db.gemini_chat_history.insert_one({
            "session_id": session_id,
            "context": context,
            "user_message": request.message,
            "ai_response": response,
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
        
        return GeminiChatResponse(
            response=response,
            session_id=session_id,
            context=context
        )
        
    except Exception as e:
        logger.error(f"Gemini chat error: {e}")
        return JSONResponse(
            status_code=500,
            content={"error": f"Gemini chat failed: {str(e)}"}
        )

@api_router.post("/gemini/analyze", response_model=GeminiAnalysisResponse)
async def gemini_analyze(request: GeminiAnalysisRequest):
    """Gemini AI analysis endpoint for code, legal, and threat analysis"""
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        
        analysis_prompts = {
            "code_review": f"""Analyze this code for security vulnerabilities, bugs, and improvements:

```
{request.content}
```

Respond in JSON format:
{{"analysis": "brief summary", "insights": ["insight1", "insight2"], "recommendations": ["rec1", "rec2"], "severity": "critical/high/medium/low", "confidence": 0.0-1.0}}""",
            
            "legal_summary": f"""Summarize this legal case/complaint for quick review:

{request.content}

Respond in JSON format:
{{"analysis": "case summary", "insights": ["key finding 1", "key finding 2"], "recommendations": ["action1", "action2"], "severity": "critical/high/medium/low", "confidence": 0.0-1.0}}""",
            
            "threat_analysis": f"""Analyze this for security threats and vulnerabilities:

{request.content}

Respond in JSON format:
{{"analysis": "threat assessment", "insights": ["threat1", "threat2"], "recommendations": ["mitigation1", "mitigation2"], "severity": "critical/high/medium/low", "confidence": 0.0-1.0}}""",
            
            "agent_config": f"""Analyze this agent configuration for optimization:

{request.content}

Respond in JSON format:
{{"analysis": "config assessment", "insights": ["optimization1", "optimization2"], "recommendations": ["change1", "change2"], "severity": "info", "confidence": 0.0-1.0}}"""
        }
        
        prompt = analysis_prompts.get(request.analysis_type, analysis_prompts["code_review"])
        
        chat = LlmChat(
            api_key=os.getenv("EMERGENT_LLM_KEY"),
            session_id=f"analysis-{uuid.uuid4()}",
            system_message="You are a security and code analysis AI. Always respond in valid JSON format."
        ).with_model("gemini", "gemini-3-flash-preview")
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        # Try to parse JSON response
        try:
            # Clean response - remove markdown code blocks if present
            clean_response = response.strip()
            if clean_response.startswith("```"):
                clean_response = clean_response.split("```")[1]
                if clean_response.startswith("json"):
                    clean_response = clean_response[4:]
            clean_response = clean_response.strip()
            
            parsed = json.loads(clean_response)
            return GeminiAnalysisResponse(
                analysis=parsed.get("analysis", response),
                analysis_type=request.analysis_type,
                insights=parsed.get("insights", []),
                recommendations=parsed.get("recommendations", []),
                severity=parsed.get("severity"),
                confidence=float(parsed.get("confidence", 0.8))
            )
        except json.JSONDecodeError:
            # Return raw response if JSON parsing fails
            return GeminiAnalysisResponse(
                analysis=response,
                analysis_type=request.analysis_type,
                insights=[],
                recommendations=[],
                confidence=0.7
            )
        
    except Exception as e:
        logger.error(f"Gemini analysis error: {e}")
        return JSONResponse(
            status_code=500,
            content={"error": f"Analysis failed: {str(e)}"}
        )

@api_router.get("/gemini/sessions/{session_id}")
async def get_gemini_session(session_id: str):
    """Get chat history for a session"""
    history = await db.gemini_chat_history.find(
        {"session_id": session_id},
        {"_id": 0}
    ).sort("timestamp", 1).to_list(100)
    
    return {
        "session_id": session_id,
        "messages": history,
        "total": len(history)
    }

@api_router.delete("/gemini/sessions/{session_id}")
async def clear_gemini_session(session_id: str):
    """Clear chat history for a session"""
    if session_id in gemini_sessions:
        del gemini_sessions[session_id]
    await db.gemini_chat_history.delete_many({"session_id": session_id})
    return {"message": "Session cleared", "session_id": session_id}

@api_router.post("/gemini/quick-ask")
async def gemini_quick_ask(question: str):
    """Quick one-off question to Gemini without session tracking"""
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        
        chat = LlmChat(
            api_key=os.getenv("EMERGENT_LLM_KEY"),
            session_id=f"quick-{uuid.uuid4()}",
            system_message="You are a helpful AI assistant for Code City 2.0. Be concise and direct."
        ).with_model("gemini", "gemini-3-flash-preview")
        
        user_message = UserMessage(text=question)
        response = await chat.send_message(user_message)
        
        return {"question": question, "answer": response}
        
    except Exception as e:
        logger.error(f"Quick ask error: {e}")
        return JSONResponse(
            status_code=500,
            content={"error": f"Quick ask failed: {str(e)}"}
        )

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
            if message.get("type") == "heartbeat":
                await websocket.send_json({"type": "heartbeat_ack", "timestamp": datetime.now(timezone.utc).isoformat()})
            elif message.get("type") == "subscribe":
                await websocket.send_json({"type": "subscribed", "channel": message.get("channel")})
    except WebSocketDisconnect:
        connected_clients.remove(websocket)
        logger.info(f"WebSocket client disconnected. Total clients: {len(connected_clients)}")

async def broadcast_update(update_type: str, data: Dict):
    message = {"type": update_type, "data": data, "timestamp": datetime.now(timezone.utc).isoformat()}
    for client in connected_clients:
        try:
            await client.send_json(message)
        except:
            pass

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
