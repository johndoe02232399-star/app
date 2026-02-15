# Code City 2.0 Integration Hub - PRD

## Original Problem Statement
MISSION: Establish "Code City 2.0" Integration Hub with:
- Modular Dashboard Cards: EquiLex, ModMind, Syntax
- JSON-over-HTTP bridge for Termux integration
- Mobile-First for Moto G 5G
- High-contrast, gesture-ready interfaces (UI Forge)
- Git repo with Obelisk main branch and agent submodules

## User Personas
- **Primary**: Solo developer/security researcher
- **Context**: Homeless, nerve damage/frostbite making typing difficult
- **Device**: Moto G 5G mobile via Termux
- **Need**: Voice/natural language navigation as accessibility priority

## Core Requirements (Static)
1. Dashboard with modular card system
2. Voice command navigation for accessibility
3. Mobile-first responsive design
4. High-contrast toxic graffiti aesthetic
5. Gamification (XP, levels, achievements, missions)

## What's Been Implemented (2026-01-17)

### Backend (FastAPI)
- ✅ Dashboard stats aggregation API
- ✅ EquiLex - Legal case discovery (CRUD)
- ✅ ModMind - Agent orchestration (status, commands)
- ✅ Syntax - Code quality analysis (issues, scans)
- ✅ Git status API (branches, submodules)
- ✅ File watcher API (Termux bridge polling)
- ✅ Voice command parser (NLP for navigation/actions)
- ✅ Voice transcription endpoint (Whisper via Emergent key)
- ✅ Gamification system (XP, levels, achievements, missions)
- ✅ WebSocket support for real-time updates

### Frontend (React)
- ✅ Wild graffiti aesthetic (toxic greens, canary yellows, candy apple red)
- ✅ XP bar with level progression
- ✅ Achievement badges system
- ✅ Daily missions with progress tracking
- ✅ Voice command bar with Web Speech API
- ✅ Text-to-speech response feedback
- ✅ Mobile-first responsive grid
- ✅ Bottom navigation for mobile
- ✅ Detail panels for items
- ✅ Animated effects (neon flicker, pulse glow, scan lines)

### Voice Commands Supported
- Navigation: "go to equilex", "open modmind", "show syntax"
- Actions: "start scan", "refresh", "poll files"
- Queries: "how many cases", "status", "critical issues"

## P0/P1/P2 Features Remaining

### P0 (Critical)
- None blocking

### P1 (High Priority)
- [ ] Full page views for each module (EquiLex, ModMind, Syntax)
- [ ] Real file system integration with Termux
- [ ] Persistent data storage (currently mock)
- [ ] Push notifications for critical alerts

### P2 (Medium Priority)
- [ ] 3D city visualization (buildings = code files)
- [ ] Real-time WebSocket updates dashboard
- [ ] Offline mode / PWA support
- [ ] Multi-language voice command support
- [ ] Haptic feedback for mobile

### P3 (Nice to Have)
- [ ] Cloud sync for progress
- [ ] Leaderboards
- [ ] Social sharing
- [ ] Custom themes

## Architecture
```
/app
├── backend/
│   ├── server.py          # FastAPI with all routes
│   ├── obelisk/           # Uploaded user scripts
│   └── .env               # EMERGENT_LLM_KEY for Whisper
├── frontend/
│   ├── src/App.js         # Main dashboard component
│   ├── src/App.css        # Graffiti theme styles
│   └── .env               # Backend URL
└── memory/
    └── PRD.md             # This file
```

## Technical Stack
- Backend: FastAPI, MongoDB, Emergent Integrations (Whisper STT)
- Frontend: React 19, Tailwind, Lucide Icons
- Design: Custom graffiti CSS, Web Speech API
- Mobile: Touch-optimized, 412px viewport target

## Next Action Items
1. Implement full EquiLex page with case filtering
2. Add real Termux file system polling
3. Create ModMind agent control panel with start/stop
4. Add Syntax code viewer with line highlighting
5. Implement data persistence in MongoDB

## Update: 2026-01-17 - Gemini AI Integration

### New Features Added
- **Live Gemini AI Chat**: Context-aware AI assistant
  - `/api/gemini/chat` - Full chat with session management
  - `/api/gemini/analyze` - Code review, legal summary, threat analysis
  - `/api/gemini/quick-ask` - One-off questions
  - `/api/gemini/sessions/{id}` - Session history management

### AI Contexts
- **Code City AI** (general): System navigation and overview
- **EquiLex AI**: Legal case analysis and pattern detection
- **ModMind AI**: Agent orchestration and swarm optimization
- **Syntax AI**: Code review and security recommendations

### Frontend Updates
- Floating AI button (FAB) with pulse animation
- Slide-up chat panel (mobile-first)
- Voice input support in chat
- Context-aware suggestion buttons
- Text-to-speech AI responses
- Mobile navigation updated with AI tab

### Technical Stack Addition
- Gemini 3 Flash via Emergent Integrations library
- MongoDB chat history persistence
- Session-based conversation memory

## Update: 2026-01-17 - Enhanced Animations & Checkpoint System

### New Features
- **Checkpoint/Staging System** (git-like version control):
  - `/api/checkpoint/create` - Create conversational checkpoint with state snapshot
  - `/api/checkpoint/list` - List all checkpoints (like git log)
  - `/api/checkpoint/diff/{id}` - Compare current state to checkpoint
  - `/api/checkpoint/{id}` - Get specific checkpoint
  - Frontend SAVE button triggers checkpoint + particle effects

- **Dopamine Animations**:
  - Slot-machine spin for numbers
  - Jackpot flash on level up
  - Coin shower particles on achievements
  - Screen shake on actions
  - Liquid morph borders
  - Rainbow border cycling
  - Shimmer effects on progress bars
  - Bounce-in entrance animations
  - Wiggle hover effects

- **Tilt Navigation** (Mobile):
  - Device orientation API hook
  - Swipe left/right to navigate between tabs
  - 3D card perspective on tilt

### Technical Stack Addition
- Press Start 2P retro font
- hashlib for state hashing
- Custom hooks: useTiltNavigation, useParticleEffect, useScreenShake

### Testing Results
- Checkpoint System: 100% pass
- Dopamine Animations: 100% pass
- Overall: 92% success rate
