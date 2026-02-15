import { useState, useMemo, useEffect, useRef } from 'react';

// Proper 3D Isometric Code City with elevation and skyline
const CodeCity3D = () => {
  const [selectedBuilding, setSelectedBuilding] = useState(null);
  const [viewAngle, setViewAngle] = useState({ x: 60, y: 0, z: 45 });
  const [zoom, setZoom] = useState(1);
  const containerRef = useRef(null);

  // Generate city from code metrics - height = LOC, width = complexity
  const cityData = useMemo(() => {
    // Simulate real codebase structure
    const codebase = {
      obelisk: { // Center - finished code
        files: [
          { name: 'server.py', lines: 850, complexity: 0.7, bugs: [], coverage: 92 },
          { name: 'models.py', lines: 420, complexity: 0.5, bugs: [], coverage: 88 },
          { name: 'auth.py', lines: 280, complexity: 0.4, bugs: [], coverage: 95 },
        ]
      },
      stacks: { // Inner ring - work in progress
        equilex: [
          { name: 'case_analyzer.py', lines: 340, complexity: 0.6, bugs: [{ line: 142, type: 'logic' }], coverage: 67 },
          { name: 'discovery.py', lines: 220, complexity: 0.5, bugs: [], coverage: 72 },
          { name: 'compliance.py', lines: 180, complexity: 0.4, bugs: [{ line: 88, type: 'syntax' }], coverage: 45 },
        ],
        modmind: [
          { name: 'orchestrator.py', lines: 520, complexity: 0.8, bugs: [{ line: 234, type: 'memory' }], coverage: 58 },
          { name: 'swarm.py', lines: 380, complexity: 0.7, bugs: [], coverage: 62 },
          { name: 'agents.py', lines: 290, complexity: 0.5, bugs: [{ line: 167, type: 'race' }], coverage: 71 },
        ],
        syntax: [
          { name: 'analyzer.py', lines: 410, complexity: 0.6, bugs: [], coverage: 85 },
          { name: 'linter.py', lines: 280, complexity: 0.5, bugs: [{ line: 99, type: 'logic' }], coverage: 78 },
          { name: 'formatter.py', lines: 190, complexity: 0.3, bugs: [], coverage: 91 },
        ],
      },
      bunks: { // Outer ring - stubs and placeholders
        utils: [
          { name: 'helpers.py', lines: 80, complexity: 0.2, bugs: [], coverage: 30 },
          { name: 'constants.py', lines: 45, complexity: 0.1, bugs: [], coverage: 100 },
        ],
        tests: [
          { name: 'test_stub.py', lines: 25, complexity: 0.1, bugs: [], coverage: 0 },
          { name: 'conftest.py', lines: 60, complexity: 0.2, bugs: [], coverage: 50 },
        ],
        config: [
          { name: 'settings.py', lines: 90, complexity: 0.2, bugs: [], coverage: 40 },
          { name: '.env', lines: 15, complexity: 0.1, bugs: [], coverage: 0 },
        ],
      }
    };

    const buildings = [];
    const scale = 0.15; // Scale factor for building heights

    // THE OBELISK - Center
    codebase.obelisk.files.forEach((file, i) => {
      const angle = (i / codebase.obelisk.files.length) * Math.PI * 2;
      const radius = 30;
      buildings.push({
        id: `obelisk-${i}`,
        ...file,
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        height: file.lines * scale,
        width: 20 + file.complexity * 15,
        depth: 20 + file.complexity * 15,
        zone: 'obelisk',
        color: '#00F0FF',
        glowColor: 'rgba(0, 240, 255, 0.5)',
      });
    });

    // Main Obelisk tower
    buildings.push({
      id: 'the-obelisk',
      name: 'THE OBELISK',
      lines: 2000,
      complexity: 1,
      bugs: [],
      coverage: 95,
      x: 0,
      z: 0,
      height: 200,
      width: 40,
      depth: 40,
      zone: 'obelisk',
      color: '#000000',
      glowColor: 'rgba(0, 240, 255, 0.8)',
      isMonument: true,
    });

    // THE STACKS - Inner ring
    const stackColors = {
      equilex: { color: '#ADFF2F', glow: 'rgba(173, 255, 47, 0.5)' },
      modmind: { color: '#39FF14', glow: 'rgba(57, 255, 20, 0.5)' },
      syntax: { color: '#FF6700', glow: 'rgba(255, 103, 0, 0.5)' },
    };

    Object.entries(codebase.stacks).forEach(([district, files], di) => {
      const districtAngle = (di / 3) * Math.PI * 2 + Math.PI / 6;
      const districtRadius = 120;
      const districtX = Math.cos(districtAngle) * districtRadius;
      const districtZ = Math.sin(districtAngle) * districtRadius;

      files.forEach((file, fi) => {
        const fileAngle = (fi / files.length) * Math.PI * 0.8 - Math.PI * 0.4;
        const fileRadius = 35;
        buildings.push({
          id: `stack-${district}-${fi}`,
          ...file,
          x: districtX + Math.cos(districtAngle + fileAngle) * fileRadius,
          z: districtZ + Math.sin(districtAngle + fileAngle) * fileRadius,
          height: file.lines * scale,
          width: 15 + file.complexity * 12,
          depth: 15 + file.complexity * 12,
          zone: 'stacks',
          district,
          ...stackColors[district],
          hasScaffolding: file.coverage < 70,
        });
      });
    });

    // THE BUNKS - Outer ring (suburbia)
    Object.entries(codebase.bunks).forEach(([district, files], di) => {
      const districtAngle = (di / 3) * Math.PI * 2;
      const districtRadius = 220;
      const districtX = Math.cos(districtAngle) * districtRadius;
      const districtZ = Math.sin(districtAngle) * districtRadius;

      files.forEach((file, fi) => {
        const scatter = 40;
        buildings.push({
          id: `bunk-${district}-${fi}`,
          ...file,
          x: districtX + (Math.random() - 0.5) * scatter,
          z: districtZ + (Math.random() - 0.5) * scatter,
          height: Math.max(file.lines * scale, 8),
          width: 10 + file.complexity * 8,
          depth: 10 + file.complexity * 8,
          zone: 'bunks',
          district,
          color: '#4a4a4a',
          glowColor: 'rgba(100, 100, 100, 0.3)',
          isStub: true,
        });
      });
    });

    return buildings;
  }, []);

  // Stats
  const stats = useMemo(() => ({
    totalBuildings: cityData.length,
    totalLines: cityData.reduce((sum, b) => sum + b.lines, 0),
    totalBugs: cityData.reduce((sum, b) => sum + (b.bugs?.length || 0), 0),
    avgCoverage: Math.round(cityData.reduce((sum, b) => sum + b.coverage, 0) / cityData.length),
    obeliskBuildings: cityData.filter(b => b.zone === 'obelisk').length,
    stacksBuildings: cityData.filter(b => b.zone === 'stacks').length,
    bunksBuildings: cityData.filter(b => b.zone === 'bunks').length,
  }), [cityData]);

  // Mouse drag for rotation
  const handleMouseMove = (e) => {
    if (e.buttons === 1) {
      setViewAngle(prev => ({
        ...prev,
        y: prev.y + e.movementX * 0.5,
      }));
    }
  };

  // Scroll for zoom
  const handleWheel = (e) => {
    e.preventDefault();
    setZoom(prev => Math.max(0.3, Math.min(2, prev - e.deltaY * 0.001)));
  };

  return (
    <div 
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onWheel={handleWheel}
      style={{
        width: '100%',
        height: '100%',
        background: 'linear-gradient(180deg, #0a0a0a 0%, #000000 50%, #050510 100%)',
        position: 'relative',
        overflow: 'hidden',
        cursor: 'grab',
      }}
    >
      {/* Starfield background */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'radial-gradient(ellipse at center, transparent 0%, #000 70%)',
        pointerEvents: 'none',
      }}>
        {[...Array(100)].map((_, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              width: Math.random() * 2 + 1,
              height: Math.random() * 2 + 1,
              background: '#fff',
              borderRadius: '50%',
              opacity: Math.random() * 0.5 + 0.2,
            }}
          />
        ))}
      </div>

      {/* 3D City Container */}
      <div style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        transformStyle: 'preserve-3d',
        transform: `
          translateX(-50%) translateY(-50%)
          scale(${zoom})
          rotateX(${viewAngle.x}deg)
          rotateZ(${viewAngle.y}deg)
        `,
        transition: 'transform 0.1s ease-out',
      }}>
        {/* Ground plane with zones */}
        <div style={{
          position: 'absolute',
          width: '600px',
          height: '600px',
          left: '-300px',
          top: '-300px',
          transformStyle: 'preserve-3d',
          transform: 'rotateX(90deg)',
        }}>
          {/* Bunks zone (outer) */}
          <div style={{
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(circle, transparent 60%, rgba(50,50,50,0.3) 100%)',
            borderRadius: '50%',
          }} />
          {/* Stacks zone (middle) */}
          <div style={{
            position: 'absolute',
            left: '15%',
            top: '15%',
            right: '15%',
            bottom: '15%',
            background: 'radial-gradient(circle, transparent 50%, rgba(57,255,20,0.1) 100%)',
            borderRadius: '50%',
          }} />
          {/* Obelisk zone (center) */}
          <div style={{
            position: 'absolute',
            left: '35%',
            top: '35%',
            right: '35%',
            bottom: '35%',
            background: 'radial-gradient(circle, rgba(0,240,255,0.2) 0%, transparent 70%)',
            borderRadius: '50%',
          }} />
          {/* Grid */}
          <svg width="100%" height="100%" style={{ position: 'absolute', opacity: 0.1 }}>
            <defs>
              <pattern id="cityGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#39FF14" strokeWidth="0.5"/>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#cityGrid)" />
          </svg>
        </div>

        {/* Buildings */}
        {cityData.map((building) => (
          <Building3D
            key={building.id}
            data={building}
            isSelected={selectedBuilding === building.id}
            onSelect={() => setSelectedBuilding(building.id)}
          />
        ))}
      </div>

      {/* Stats HUD */}
      <div style={{
        position: 'absolute',
        top: '1rem',
        left: '1rem',
        background: 'rgba(0,0,0,0.9)',
        border: '2px solid #39FF14',
        padding: '1rem',
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: '0.75rem',
        color: '#EDEDED',
        zIndex: 100,
        backdropFilter: 'blur(10px)',
      }}>
        <div style={{ color: '#00F0FF', fontWeight: 'bold', marginBottom: '0.75rem', fontSize: '1.25rem', letterSpacing: '0.1em' }}>
          CODE CITY
        </div>
        <div style={{ display: 'grid', gap: '0.5rem', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '2rem' }}>
            <span style={{ opacity: 0.6 }}>Total LOC:</span>
            <span style={{ color: '#00F0FF', fontWeight: 'bold' }}>{stats.totalLines.toLocaleString()}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ opacity: 0.6 }}>Active Bugs:</span>
            <span style={{ color: stats.totalBugs > 0 ? '#FF0800' : '#39FF14', fontWeight: 'bold' }}>{stats.totalBugs}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ opacity: 0.6 }}>Coverage:</span>
            <span style={{ color: stats.avgCoverage > 70 ? '#39FF14' : '#FFEF00', fontWeight: 'bold' }}>{stats.avgCoverage}%</span>
          </div>
        </div>
        <div style={{ borderTop: '1px solid #333', paddingTop: '0.75rem', fontSize: '0.625rem' }}>
          <div style={{ marginBottom: '0.25rem' }}>
            <span style={{ color: '#00F0FF' }}>■</span> Obelisk: {stats.obeliskBuildings}
          </div>
          <div style={{ marginBottom: '0.25rem' }}>
            <span style={{ color: '#39FF14' }}>■</span> Stacks: {stats.stacksBuildings}
          </div>
          <div>
            <span style={{ color: '#4a4a4a' }}>■</span> Bunks: {stats.bunksBuildings}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div style={{
        position: 'absolute',
        bottom: '1rem',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        gap: '0.5rem',
        zIndex: 100,
      }}>
        <ControlButton onClick={() => setViewAngle(prev => ({ ...prev, y: prev.y - 30 }))}>
          ← ROTATE
        </ControlButton>
        <ControlButton onClick={() => setZoom(prev => Math.min(2, prev + 0.2))}>
          + ZOOM
        </ControlButton>
        <ControlButton onClick={() => setZoom(prev => Math.max(0.3, prev - 0.2))}>
          - ZOOM
        </ControlButton>
        <ControlButton onClick={() => setViewAngle({ x: 60, y: 0, z: 45 })}>
          RESET
        </ControlButton>
        <ControlButton onClick={() => setViewAngle(prev => ({ ...prev, y: prev.y + 30 }))}>
          ROTATE →
        </ControlButton>
      </div>

      {/* Selected building detail */}
      {selectedBuilding && (
        <BuildingDetail
          building={cityData.find(b => b.id === selectedBuilding)}
          onClose={() => setSelectedBuilding(null)}
        />
      )}

      {/* Instructions */}
      <div style={{
        position: 'absolute',
        bottom: '4rem',
        left: '50%',
        transform: 'translateX(-50%)',
        fontFamily: 'JetBrains Mono',
        fontSize: '0.625rem',
        color: '#666',
        textAlign: 'center',
      }}>
        Drag to rotate • Scroll to zoom • Click buildings for details
      </div>
    </div>
  );
};

// Control button component
const ControlButton = ({ children, onClick }) => (
  <button
    onClick={onClick}
    style={{
      background: 'rgba(0,0,0,0.8)',
      border: '1px solid #39FF14',
      color: '#39FF14',
      padding: '0.5rem 1rem',
      fontFamily: 'JetBrains Mono',
      fontSize: '0.625rem',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
    }}
    onMouseEnter={(e) => {
      e.target.style.background = '#39FF14';
      e.target.style.color = '#000';
    }}
    onMouseLeave={(e) => {
      e.target.style.background = 'rgba(0,0,0,0.8)';
      e.target.style.color = '#39FF14';
    }}
  >
    {children}
  </button>
);

// 3D Building component with proper elevation
const Building3D = ({ data, isSelected, onSelect }) => {
  const [isHovered, setIsHovered] = useState(false);

  // Calculate building dimensions
  const height = data.height;
  const width = data.width;
  const depth = data.depth;

  // Building position in 3D space
  const transform = `
    translate3d(${data.x}px, ${-height / 2}px, ${data.z}px)
  `;

  // Determine if building has issues
  const hasBugs = data.bugs && data.bugs.length > 0;
  const bugFloors = data.bugs?.map(bug => Math.floor((bug.line / data.lines) * height)) || [];

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        transformStyle: 'preserve-3d',
        transform,
        cursor: 'pointer',
        transition: 'transform 0.3s ease',
      }}
      onClick={onSelect}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Building body - 6 faces for 3D cube */}
      <div style={{
        position: 'relative',
        width: `${width}px`,
        height: `${height}px`,
        transformStyle: 'preserve-3d',
        transform: `translateX(-${width/2}px) translateZ(-${depth/2}px) ${isHovered ? 'translateY(-10px) scale(1.05)' : ''}`,
        transition: 'transform 0.2s ease',
      }}>
        {/* Front face */}
        <div style={{
          position: 'absolute',
          width: `${width}px`,
          height: `${height}px`,
          background: `linear-gradient(180deg, ${data.color}40 0%, ${data.color}20 100%)`,
          border: `1px solid ${isSelected ? '#fff' : data.color}`,
          boxShadow: isHovered ? `0 0 30px ${data.glowColor}` : 'none',
          transform: `translateZ(${depth/2}px)`,
          overflow: 'hidden',
        }}>
          {/* Windows pattern */}
          <div style={{
            position: 'absolute',
            inset: '5%',
            background: `repeating-linear-gradient(
              0deg,
              transparent 0px,
              transparent 6px,
              ${data.color}30 6px,
              ${data.color}30 8px
            ), repeating-linear-gradient(
              90deg,
              transparent 0px,
              transparent 6px,
              ${data.color}20 6px,
              ${data.color}20 8px
            )`,
          }} />
          {/* Bug indicators on specific floors */}
          {bugFloors.map((floor, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                bottom: `${floor}px`,
                left: 0,
                right: 0,
                height: '4px',
                background: '#FF0800',
                boxShadow: '0 0 10px #FF0800',
                animation: 'bugPulse 1s ease-in-out infinite',
              }}
            />
          ))}
        </div>

        {/* Back face */}
        <div style={{
          position: 'absolute',
          width: `${width}px`,
          height: `${height}px`,
          background: `linear-gradient(180deg, ${data.color}30 0%, ${data.color}15 100%)`,
          border: `1px solid ${data.color}50`,
          transform: `translateZ(-${depth/2}px) rotateY(180deg)`,
        }} />

        {/* Left face */}
        <div style={{
          position: 'absolute',
          width: `${depth}px`,
          height: `${height}px`,
          background: `linear-gradient(180deg, ${data.color}35 0%, ${data.color}18 100%)`,
          border: `1px solid ${data.color}50`,
          transform: `translateX(-${depth/2}px) rotateY(-90deg)`,
          transformOrigin: 'right center',
        }} />

        {/* Right face */}
        <div style={{
          position: 'absolute',
          width: `${depth}px`,
          height: `${height}px`,
          background: `linear-gradient(180deg, ${data.color}35 0%, ${data.color}18 100%)`,
          border: `1px solid ${data.color}50`,
          transform: `translateX(${width - depth/2}px) rotateY(90deg)`,
          transformOrigin: 'left center',
        }} />

        {/* Top face */}
        <div style={{
          position: 'absolute',
          width: `${width}px`,
          height: `${depth}px`,
          background: data.isMonument 
            ? `linear-gradient(135deg, #000 0%, ${data.color}40 50%, #000 100%)`
            : `linear-gradient(135deg, ${data.color}50 0%, ${data.color}30 100%)`,
          border: `1px solid ${data.color}`,
          transform: `translateY(-${depth/2}px) rotateX(90deg)`,
          transformOrigin: 'bottom center',
          boxShadow: data.isMonument ? `0 0 20px ${data.glowColor}` : 'none',
        }}>
          {/* Rooftop details */}
          {!data.isMonument && !data.isStub && (
            <div style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              width: '30%',
              height: '30%',
              background: data.color,
              opacity: 0.5,
            }} />
          )}
        </div>

        {/* Bottom face */}
        <div style={{
          position: 'absolute',
          width: `${width}px`,
          height: `${depth}px`,
          background: '#000',
          transform: `translateY(${height - depth/2}px) rotateX(-90deg)`,
          transformOrigin: 'top center',
        }} />

        {/* Scaffolding for WIP buildings */}
        {data.hasScaffolding && (
          <div style={{
            position: 'absolute',
            inset: '-5px',
            border: '2px dashed #FFEF00',
            opacity: 0.5,
            pointerEvents: 'none',
          }} />
        )}

        {/* Glow effect for monument */}
        {data.isMonument && (
          <div style={{
            position: 'absolute',
            inset: '-20px',
            background: `radial-gradient(ellipse at center, ${data.glowColor} 0%, transparent 70%)`,
            pointerEvents: 'none',
            animation: 'obeliskGlow 3s ease-in-out infinite',
          }} />
        )}
      </div>

      {/* Hover label */}
      {isHovered && (
        <div style={{
          position: 'absolute',
          left: '50%',
          bottom: `${height + 20}px`,
          transform: 'translateX(-50%) rotateX(-60deg) rotateZ(0deg)',
          background: 'rgba(0,0,0,0.95)',
          border: `2px solid ${data.color}`,
          padding: '0.5rem 0.75rem',
          fontFamily: 'JetBrains Mono',
          fontSize: '0.625rem',
          color: '#fff',
          whiteSpace: 'nowrap',
          zIndex: 1000,
          pointerEvents: 'none',
        }}>
          <div style={{ color: data.color, fontWeight: 'bold', marginBottom: '0.25rem' }}>
            {data.name}
          </div>
          <div style={{ opacity: 0.8 }}>
            {data.lines} LOC • {data.coverage}% coverage
          </div>
          {hasBugs && (
            <div style={{ color: '#FF0800', marginTop: '0.25rem' }}>
              {data.bugs.length} bug{data.bugs.length > 1 ? 's' : ''} detected
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Building detail panel
const BuildingDetail = ({ building, onClose }) => {
  if (!building) return null;

  return (
    <div style={{
      position: 'absolute',
      top: '1rem',
      right: '1rem',
      width: '300px',
      background: 'rgba(0,0,0,0.95)',
      border: `2px solid ${building.color}`,
      fontFamily: 'JetBrains Mono',
      color: '#EDEDED',
      zIndex: 200,
      backdropFilter: 'blur(10px)',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '1rem',
        borderBottom: `1px solid ${building.color}50`,
      }}>
        <div>
          <div style={{ color: building.color, fontWeight: 'bold', fontSize: '1rem' }}>
            {building.name}
          </div>
          <div style={{ fontSize: '0.625rem', opacity: 0.6, marginTop: '0.25rem' }}>
            {building.zone.toUpperCase()} {building.district ? `/ ${building.district}` : ''}
          </div>
        </div>
        <button
          onClick={onClose}
          style={{
            background: 'transparent',
            border: '1px solid #FF0800',
            color: '#FF0800',
            width: '28px',
            height: '28px',
            cursor: 'pointer',
            fontSize: '1rem',
          }}
        >
          ×
        </button>
      </div>

      {/* Stats */}
      <div style={{ padding: '1rem' }}>
        <div style={{ display: 'grid', gap: '0.75rem', fontSize: '0.75rem' }}>
          <StatRow label="Lines of Code" value={building.lines.toLocaleString()} color="#00F0FF" />
          <StatRow label="Complexity" value={`${(building.complexity * 100).toFixed(0)}%`} color={building.complexity > 0.7 ? '#FF0800' : '#39FF14'} />
          <StatRow label="Coverage" value={`${building.coverage}%`} color={building.coverage > 70 ? '#39FF14' : '#FFEF00'} />
          <StatRow label="Height" value={`${building.height.toFixed(0)} units`} color="#EDEDED" />
        </div>

        {/* Bugs section */}
        {building.bugs && building.bugs.length > 0 && (
          <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(255,8,0,0.1)', border: '1px solid #FF0800' }}>
            <div style={{ color: '#FF0800', fontWeight: 'bold', marginBottom: '0.5rem', fontSize: '0.75rem' }}>
              ACTIVE BUGS
            </div>
            {building.bugs.map((bug, i) => (
              <div key={i} style={{ fontSize: '0.625rem', marginBottom: '0.25rem' }}>
                Line {bug.line}: <span style={{ color: '#FFEF00' }}>{bug.type}</span>
              </div>
            ))}
          </div>
        )}

        {/* Actions */}
        <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
          <ActionButton color={building.color} primary>
            INSPECT CODE
          </ActionButton>
          <ActionButton color={building.color}>
            DEPLOY AGENT
          </ActionButton>
        </div>
      </div>
    </div>
  );
};

// Stat row component
const StatRow = ({ label, value, color }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
    <span style={{ opacity: 0.6 }}>{label}</span>
    <span style={{ color, fontWeight: 'bold' }}>{value}</span>
  </div>
);

// Action button component
const ActionButton = ({ children, color, primary, onClick }) => (
  <button
    onClick={onClick}
    style={{
      flex: 1,
      background: primary ? color : 'transparent',
      border: `1px solid ${color}`,
      color: primary ? '#000' : color,
      padding: '0.5rem',
      fontFamily: 'JetBrains Mono',
      fontSize: '0.625rem',
      cursor: 'pointer',
      fontWeight: primary ? 'bold' : 'normal',
    }}
  >
    {children}
  </button>
);

// Add CSS animations
const addStyles = () => {
  if (document.getElementById('city3d-styles')) return;
  
  const style = document.createElement('style');
  style.id = 'city3d-styles';
  style.textContent = `
    @keyframes bugPulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }
    @keyframes obeliskGlow {
      0%, 100% { opacity: 0.5; }
      50% { opacity: 0.8; }
    }
  `;
  document.head.appendChild(style);
};

// Initialize styles
addStyles();

export default CodeCity3D;
