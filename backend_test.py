#!/usr/bin/env python3
"""
Code City 2.0 Integration Hub - Backend API Testing
Tests all API endpoints for the cyberpunk dashboard
"""

import requests
import sys
import json
from datetime import datetime
from typing import Dict, Any

class CodeCityAPITester:
    def __init__(self, base_url="https://modular-dashboard-9.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []
        
    def log_test(self, name: str, success: bool, details: str = ""):
        """Log test result"""
        self.tests_run += 1
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} | {name}")
        if details:
            print(f"    {details}")
        if success:
            self.tests_passed += 1
        else:
            self.failed_tests.append({"name": name, "details": details})
        print()

    def test_api_endpoint(self, endpoint: str, method: str = "GET", data: Dict = None, expected_status: int = 200) -> tuple:
        """Test a single API endpoint"""
        url = f"{self.api_url}{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        try:
            if method == "GET":
                response = requests.get(url, headers=headers, timeout=10)
            elif method == "POST":
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == "PATCH":
                response = requests.patch(url, json=data, headers=headers, timeout=10)
            elif method == "DELETE":
                response = requests.delete(url, headers=headers, timeout=10)
            else:
                return False, f"Unsupported method: {method}"
            
            success = response.status_code == expected_status
            
            if success:
                try:
                    json_data = response.json()
                    return True, json_data
                except:
                    return True, response.text
            else:
                return False, f"Expected {expected_status}, got {response.status_code}: {response.text}"
                
        except requests.exceptions.RequestException as e:
            return False, f"Request failed: {str(e)}"
        except Exception as e:
            return False, f"Unexpected error: {str(e)}"

    def test_root_endpoint(self):
        """Test root API endpoint"""
        success, result = self.test_api_endpoint("/")
        if success:
            expected_keys = ["message", "version", "status"]
            if isinstance(result, dict) and all(key in result for key in expected_keys):
                self.log_test("Root API Endpoint", True, f"Message: {result.get('message')}")
            else:
                self.log_test("Root API Endpoint", False, "Missing expected keys in response")
        else:
            self.log_test("Root API Endpoint", False, result)

    def test_dashboard_stats(self):
        """Test dashboard stats endpoint"""
        success, result = self.test_api_endpoint("/dashboard/stats")
        if success:
            expected_modules = ["equilex", "modmind", "syntax", "file_watcher", "git_status"]
            if isinstance(result, dict) and all(module in result for module in expected_modules):
                # Check each module has expected structure
                equilex_keys = ["total_cases", "open_cases", "critical_cases", "in_progress"]
                modmind_keys = ["total_agents", "online_agents", "tasks_completed", "tasks_failed"]
                syntax_keys = ["total_issues", "critical_issues", "resolved_issues", "unresolved_issues"]
                
                all_good = True
                details = []
                
                if all(key in result["equilex"] for key in equilex_keys):
                    details.append(f"EquiLex: {result['equilex']['total_cases']} cases")
                else:
                    all_good = False
                    details.append("EquiLex missing keys")
                
                if all(key in result["modmind"] for key in modmind_keys):
                    details.append(f"ModMind: {result['modmind']['total_agents']} agents")
                else:
                    all_good = False
                    details.append("ModMind missing keys")
                
                if all(key in result["syntax"] for key in syntax_keys):
                    details.append(f"Syntax: {result['syntax']['total_issues']} issues")
                else:
                    all_good = False
                    details.append("Syntax missing keys")
                
                self.log_test("Dashboard Stats", all_good, " | ".join(details))
            else:
                self.log_test("Dashboard Stats", False, f"Missing modules. Got: {list(result.keys()) if isinstance(result, dict) else 'Invalid response'}")
        else:
            self.log_test("Dashboard Stats", False, result)

    def test_equilex_endpoints(self):
        """Test EquiLex legal case endpoints"""
        # Test get cases
        success, result = self.test_api_endpoint("/equilex/cases")
        if success:
            if isinstance(result, dict) and "cases" in result and "total" in result:
                cases = result["cases"]
                if isinstance(cases, list) and len(cases) > 0:
                    # Check first case structure
                    case = cases[0]
                    required_keys = ["id", "case_number", "title", "description", "status", "severity"]
                    if all(key in case for key in required_keys):
                        self.log_test("EquiLex Get Cases", True, f"Found {len(cases)} cases")
                        
                        # Test get specific case
                        case_id = case["id"]
                        success2, result2 = self.test_api_endpoint(f"/equilex/cases/{case_id}")
                        if success2:
                            self.log_test("EquiLex Get Specific Case", True, f"Case: {case['case_number']}")
                        else:
                            self.log_test("EquiLex Get Specific Case", False, result2)
                    else:
                        self.log_test("EquiLex Get Cases", False, f"Case missing required keys: {list(case.keys())}")
                else:
                    self.log_test("EquiLex Get Cases", False, "No cases returned or invalid format")
            else:
                self.log_test("EquiLex Get Cases", False, "Invalid response structure")
        else:
            self.log_test("EquiLex Get Cases", False, result)

    def test_modmind_endpoints(self):
        """Test ModMind agent control endpoints"""
        # Test get agents
        success, result = self.test_api_endpoint("/modmind/agents")
        if success:
            if isinstance(result, dict) and "agents" in result and "total" in result:
                agents = result["agents"]
                if isinstance(agents, list) and len(agents) > 0:
                    # Check first agent structure
                    agent = agents[0]
                    required_keys = ["id", "name", "agent_type", "status", "tasks_completed", "tasks_failed"]
                    if all(key in agent for key in required_keys):
                        self.log_test("ModMind Get Agents", True, f"Found {len(agents)} agents")
                        
                        # Test get specific agent
                        agent_id = agent["id"]
                        success2, result2 = self.test_api_endpoint(f"/modmind/agents/{agent_id}")
                        if success2:
                            self.log_test("ModMind Get Specific Agent", True, f"Agent: {agent['name']}")
                        else:
                            self.log_test("ModMind Get Specific Agent", False, result2)
                        
                        # Test agent command
                        command_data = {"agent_id": agent_id, "command": "status", "params": {}}
                        success3, result3 = self.test_api_endpoint("/modmind/agents/command", "POST", command_data)
                        if success3:
                            self.log_test("ModMind Agent Command", True, "Command acknowledged")
                        else:
                            self.log_test("ModMind Agent Command", False, result3)
                    else:
                        self.log_test("ModMind Get Agents", False, f"Agent missing required keys: {list(agent.keys())}")
                else:
                    self.log_test("ModMind Get Agents", False, "No agents returned or invalid format")
            else:
                self.log_test("ModMind Get Agents", False, "Invalid response structure")
        else:
            self.log_test("ModMind Get Agents", False, result)

    def test_syntax_endpoints(self):
        """Test Syntax code quality endpoints"""
        # Test get issues
        success, result = self.test_api_endpoint("/syntax/issues")
        if success:
            if isinstance(result, dict) and "issues" in result and "total" in result:
                issues = result["issues"]
                if isinstance(issues, list) and len(issues) > 0:
                    # Check first issue structure
                    issue = issues[0]
                    required_keys = ["id", "file_path", "line_number", "issue_type", "severity", "description"]
                    if all(key in issue for key in required_keys):
                        self.log_test("Syntax Get Issues", True, f"Found {len(issues)} issues")
                        
                        # Test code scan
                        scan_data = {"directory_path": "/test", "extensions": [".py"], "scan_type": "quick"}
                        success2, result2 = self.test_api_endpoint("/syntax/scan", "POST", scan_data)
                        if success2:
                            self.log_test("Syntax Code Scan", True, "Scan completed")
                        else:
                            self.log_test("Syntax Code Scan", False, result2)
                    else:
                        self.log_test("Syntax Get Issues", False, f"Issue missing required keys: {list(issue.keys())}")
                else:
                    self.log_test("Syntax Get Issues", False, "No issues returned or invalid format")
            else:
                self.log_test("Syntax Get Issues", False, "Invalid response structure")
        else:
            self.log_test("Syntax Get Issues", False, result)

    def test_git_endpoints(self):
        """Test Git integration endpoints"""
        # Test git status
        success, result = self.test_api_endpoint("/git/status")
        if success:
            if isinstance(result, dict):
                required_keys = ["main_branch", "branches", "submodules"]
                if all(key in result for key in required_keys):
                    branches = result["branches"]
                    if isinstance(branches, list) and len(branches) > 0:
                        self.log_test("Git Status", True, f"Main: {result['main_branch']}, {len(branches)} branches")
                        
                        # Test branches endpoint
                        success2, result2 = self.test_api_endpoint("/git/branches")
                        if success2:
                            self.log_test("Git Branches", True, f"Branches endpoint working")
                        else:
                            self.log_test("Git Branches", False, result2)
                        
                        # Test submodules endpoint
                        success3, result3 = self.test_api_endpoint("/git/submodules")
                        if success3:
                            self.log_test("Git Submodules", True, f"Submodules endpoint working")
                        else:
                            self.log_test("Git Submodules", False, result3)
                    else:
                        self.log_test("Git Status", False, "No branches found")
                else:
                    self.log_test("Git Status", False, f"Missing required keys: {list(result.keys())}")
            else:
                self.log_test("Git Status", False, "Invalid response structure")
        else:
            self.log_test("Git Status", False, result)

    def test_filewatcher_endpoints(self):
        """Test File Watcher endpoints"""
        # Test watcher status
        success, result = self.test_api_endpoint("/filewatcher/status")
        if success:
            if isinstance(result, dict):
                required_keys = ["watch_directory", "is_active", "files_detected"]
                if all(key in result for key in required_keys):
                    self.log_test("File Watcher Status", True, f"Active: {result['is_active']}, Files: {result['files_detected']}")
                    
                    # Test files endpoint
                    success2, result2 = self.test_api_endpoint("/filewatcher/files")
                    if success2:
                        self.log_test("File Watcher Files", True, "Files endpoint working")
                    else:
                        self.log_test("File Watcher Files", False, result2)
                    
                    # Test poll endpoint
                    success3, result3 = self.test_api_endpoint("/filewatcher/poll", "POST")
                    if success3:
                        self.log_test("File Watcher Poll", True, "Poll endpoint working")
                    else:
                        self.log_test("File Watcher Poll", False, result3)
                else:
                    self.log_test("File Watcher Status", False, f"Missing required keys: {list(result.keys())}")
            else:
                self.log_test("File Watcher Status", False, "Invalid response structure")
        else:
            self.log_test("File Watcher Status", False, result)

    def test_gemini_endpoints(self):
        """Test Gemini AI integration endpoints"""
        # Test Gemini chat endpoint with different contexts
        contexts = ["general", "equilex", "modmind", "syntax"]
        
        for context in contexts:
            chat_data = {
                "message": f"Test message for {context} context",
                "context": context,
                "include_history": False
            }
            success, result = self.test_api_endpoint("/gemini/chat", "POST", chat_data)
            if success:
                if isinstance(result, dict) and "response" in result and "session_id" in result:
                    self.log_test(f"Gemini Chat ({context})", True, f"Response received, session: {result['session_id'][:8]}...")
                else:
                    self.log_test(f"Gemini Chat ({context})", False, "Invalid response structure")
            else:
                self.log_test(f"Gemini Chat ({context})", False, result)
        
        # Test Gemini analyze endpoint with different analysis types
        analysis_types = ["code_review", "legal_summary", "threat_analysis"]
        
        for analysis_type in analysis_types:
            analyze_data = {
                "content": f"Sample content for {analysis_type} analysis",
                "analysis_type": analysis_type,
                "options": {}
            }
            success, result = self.test_api_endpoint("/gemini/analyze", "POST", analyze_data)
            if success:
                if isinstance(result, dict) and "analysis" in result and "analysis_type" in result:
                    self.log_test(f"Gemini Analyze ({analysis_type})", True, f"Analysis completed")
                else:
                    self.log_test(f"Gemini Analyze ({analysis_type})", False, "Invalid response structure")
            else:
                self.log_test(f"Gemini Analyze ({analysis_type})", False, result)
        
        # Test Gemini quick-ask endpoint
        success, result = self.test_api_endpoint("/gemini/quick-ask?question=What is Code City?", "POST")
        if success:
            if isinstance(result, dict) and "question" in result and "answer" in result:
                self.log_test("Gemini Quick Ask", True, "Quick ask working")
            else:
                self.log_test("Gemini Quick Ask", False, "Invalid response structure")
        else:
            self.log_test("Gemini Quick Ask", False, result)
        
        # Test session management (create a session first)
        chat_data = {
            "message": "Create session test",
            "context": "general",
            "include_history": True
        }
        success, result = self.test_api_endpoint("/gemini/chat", "POST", chat_data)
        if success and isinstance(result, dict) and "session_id" in result:
            session_id = result["session_id"]
            
            # Test get session
            success2, result2 = self.test_api_endpoint(f"/gemini/sessions/{session_id}")
            if success2:
                self.log_test("Gemini Get Session", True, f"Session retrieved")
            else:
                self.log_test("Gemini Get Session", False, result2)
            
            # Test clear session
            success3, result3 = self.test_api_endpoint(f"/gemini/sessions/{session_id}", "DELETE")
            if success3:
                self.log_test("Gemini Clear Session", True, "Session cleared")
            else:
                self.log_test("Gemini Clear Session", False, result3)
        else:
            self.log_test("Gemini Session Management", False, "Could not create session for testing")

    def test_checkpoint_endpoints(self):
        """Test Checkpoint/Staging system endpoints"""
        # Test create checkpoint
        checkpoint_data = {
            "name": "Test Checkpoint",
            "description": "Testing checkpoint system",
            "tags": ["test", "api"]
        }
        success, result = self.test_api_endpoint("/checkpoint/create", "POST", checkpoint_data, 200)
        if success:
            if isinstance(result, dict) and "id" in result and "name" in result:
                checkpoint_id = result["id"]
                self.log_test("Checkpoint Create", True, f"Created checkpoint: {checkpoint_id}")
                
                # Test list checkpoints
                success2, result2 = self.test_api_endpoint("/checkpoint/list")
                if success2:
                    if isinstance(result2, dict) and "checkpoints" in result2:
                        checkpoints = result2["checkpoints"]
                        if isinstance(checkpoints, list) and len(checkpoints) > 0:
                            self.log_test("Checkpoint List", True, f"Found {len(checkpoints)} checkpoints")
                        else:
                            self.log_test("Checkpoint List", False, "No checkpoints found")
                    else:
                        self.log_test("Checkpoint List", False, "Invalid response structure")
                else:
                    self.log_test("Checkpoint List", False, result2)
                
                # Test get specific checkpoint
                success3, result3 = self.test_api_endpoint(f"/checkpoint/{checkpoint_id}")
                if success3:
                    if isinstance(result3, dict) and "id" in result3:
                        self.log_test("Checkpoint Get", True, f"Retrieved checkpoint: {result3['name']}")
                    else:
                        self.log_test("Checkpoint Get", False, "Invalid response structure")
                else:
                    self.log_test("Checkpoint Get", False, result3)
                
                # Test checkpoint diff
                success4, result4 = self.test_api_endpoint(f"/checkpoint/diff/{checkpoint_id}", "POST")
                if success4:
                    if isinstance(result4, dict) and "checkpoint_id" in result4:
                        self.log_test("Checkpoint Diff", True, f"Diff completed, changes: {result4.get('has_changes', False)}")
                    else:
                        self.log_test("Checkpoint Diff", False, "Invalid response structure")
                else:
                    self.log_test("Checkpoint Diff", False, result4)
                
                # Test delete checkpoint
                success5, result5 = self.test_api_endpoint(f"/checkpoint/{checkpoint_id}", "DELETE")
                if success5:
                    self.log_test("Checkpoint Delete", True, "Checkpoint deleted successfully")
                else:
                    self.log_test("Checkpoint Delete", False, result5)
            else:
                self.log_test("Checkpoint Create", False, "Invalid response structure")
        else:
            self.log_test("Checkpoint Create", False, result)

    def run_all_tests(self):
        """Run all backend API tests"""
        print("🚀 Starting Code City 2.0 Backend API Tests")
        print("=" * 60)
        print()
        
        # Test all endpoints
        self.test_root_endpoint()
        self.test_dashboard_stats()
        self.test_equilex_endpoints()
        self.test_modmind_endpoints()
        self.test_syntax_endpoints()
        self.test_git_endpoints()
        self.test_filewatcher_endpoints()
        self.test_gemini_endpoints()
        self.test_checkpoint_endpoints()
        
        # Print summary
        print("=" * 60)
        print(f"📊 TEST SUMMARY")
        print(f"Total Tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {len(self.failed_tests)}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        
        if self.failed_tests:
            print("\n❌ FAILED TESTS:")
            for test in self.failed_tests:
                print(f"  • {test['name']}: {test['details']}")
        
        return self.tests_passed == self.tests_run

def main():
    """Main test runner"""
    tester = CodeCityAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())