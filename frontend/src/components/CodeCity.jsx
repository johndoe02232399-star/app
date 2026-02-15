import { useState, useMemo, useEffect, useCallback } from 'react';

// Isometric CSS-based Code City visualization
const CodeCity2D = () => {
  const [hoveredBuilding, setHoveredBuilding] = useState(null);
  const [selectedBuilding, setSelectedBuilding] = useState(null);
  const [rotation, setRotation] = useState(0);

  // Generate mock city data
  const cityData = useMemo(() => {
    const districts = [
      { name: 'equilex', x: 100, y: 100, color: '#ADFF2F', label: 'EquiLex' },
      { name: 'modmind', x: 400, y: 100, color: '#39FF14', label: 'ModMind' },
      { name: 'syntax', x: 100, y: 350, color: '#FF0800', label: 'Syntax' },
      { name: 'obelisk', x: 250, y: 225, color: '#00F0FF', label: 'Obelisk' },
      { name: 'watcher', x: 400, y: 350, color: '#BF00FF', label: 'Watcher' },
    ];

    const buildings = [];
    
    districts.forEach((district) => {
      // Main tower
      buildings.push({
        id: `${district.name}-main`,
        name: district.label,
        x: district.x,
        y: district.y,
        width: 60,
        height: district.name === 'obelisk' ? 180 : 80 + Math.random() * 60,
        color: district.color,
        type: 'tower',
        district: district.name,
        lines: Math.floor(800 + Math.random() * 2000),
        bugs: Math.floor(Math.random() * 4),
        coverage: Math.floor(50 + Math.random() * 50),
      });

      // Surrounding buildings
      const angles = [0, 60, 120, 180, 240, 300];
      angles.forEach((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const distance = 70 + Math.random() * 30;
        buildings.push({
          id: `${district.name}-${i}`,
          name: `${district.name}_${i}.py`,
          x: district.x + Math.cos(rad) * distance,
          y: district.y + Math.sin(rad) * distance * 0.5,
          width: 25 + Math.random() * 20,
          height: 30 + Math.random() * 50,
          color: district.color,
          type: 'building',
          district: district.name,
          lines: Math.floor(100 + Math.random() * 500),
          bugs: Math.random() > 0.8 ? 1 : 0,
          coverage: Math.floor(30 + Math.random() * 70),
        });
      });
    });

    return buildings;
  }, []);

  // Stats
  const stats = useMemo(() => ({
    totalBuildings: cityData.length,
    totalLines: cityData.reduce((sum, b) => sum + b.lines, 0),
    totalBugs: cityData.reduce((sum, b) => sum + b.bugs, 0),
    avgCoverage: Math.round(cityData.reduce((sum, b) => sum + b.coverage, 0) / cityData.length),
  }), [cityData]);

  // Sort buildings by Y for proper layering
  const sortedBuildings = useMemo(() => {
    return [...cityData].sort((a, b) => a.y - b.y);
  }, [cityData]);

  return (
    <div style={{
      width: '100%',
      height: '100%',
      background: 'linear-gradient(180deg, #0a0a0a 0%, #050505 100%)',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Grid pattern */}
      <svg width="100%" height="100%" style={{ position: 'absolute', opacity: 0.1 }}>
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#39FF14" strokeWidth="0.5"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
      </svg>

      {/* City canvas */}
      <div style={{
        position: 'relative',
        width: '600px',
        height: '600px',
        margin: '2rem auto',
        transform: `perspective(1000px) rotateX(45deg) rotateZ(${rotation}deg)`,
        transformStyle: 'preserve-3d',
        transition: 'transform 0.5s ease',
      }}>
        {/* Ground plane */}
        <div style={{
          position: 'absolute',
          width: '100%',
          height: '100%',
          background: 'rgba(20, 20, 20, 0.8)',
          border: '2px solid #1a1a1a',
          borderRadius: '8px',
        }} />

        {/* Buildings */}
        {sortedBuildings.map((building) => (
          <Building
            key={building.id}
            data={building}
            isHovered={hoveredBuilding === building.id}
            isSelected={selectedBuilding === building.id}
            onHover={setHoveredBuilding}
            onClick={setSelectedBuilding}
          />
        ))}

        {/* Connection lines */}
        <svg style={{ position: 'absolute', width: '100%', height: '100%', pointerEvents: 'none' }}>
          {cityData.filter(b => b.type === 'tower' && b.district !== 'obelisk').map((tower) => {
            const obelisk = cityData.find(b => b.district === 'obelisk');
            return (
              <line
                key={`line-${tower.id}`}
                x1={tower.x + tower.width / 2}
                y1={tower.y}
                x2={obelisk.x + obelisk.width / 2}
                y2={obelisk.y}
                stroke={tower.color}
                strokeWidth="2"
                strokeOpacity="0.3"
                strokeDasharray="5,5"
              />
            );
          })}
        </svg>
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
      }}>
        <div style={{ color: '#39FF14', fontWeight: 'bold', marginBottom: '0.75rem', fontSize: '1rem' }}>
          CODE CITY
        </div>
        <div style={{ display: 'grid', gap: '0.5rem' }}>
          <div>Buildings: <span style={{ color: '#FFEF00' }}>{stats.totalBuildings}</span></div>
          <div>Total LOC: <span style={{ color: '#00F0FF' }}>{stats.totalLines.toLocaleString()}</span></div>
          <div>Bugs: <span style={{ color: stats.totalBugs > 0 ? '#FF0800' : '#39FF14' }}>{stats.totalBugs}</span></div>
          <div>Coverage: <span style={{ color: '#ADFF2F' }}>{stats.avgCoverage}%</span></div>
        </div>
      </div>

      {/* Rotation controls */}
      <div style={{
        position: 'absolute',
        bottom: '2rem',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        gap: '1rem',
        zIndex: 100,
      }}>
        <button
          onClick={() => setRotation(r => r - 45)}
          style={{
            background: 'rgba(0,0,0,0.8)',
            border: '2px solid #39FF14',
            color: '#39FF14',
            padding: '0.75rem 1.5rem',
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          ← ROTATE
        </button>
        <button
          onClick={() => setRotation(0)}
          style={{
            background: 'rgba(0,0,0,0.8)',
            border: '2px solid #FFEF00',
            color: '#FFEF00',
            padding: '0.75rem 1.5rem',
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          RESET
        </button>
        <button
          onClick={() => setRotation(r => r + 45)}
          style={{
            background: 'rgba(0,0,0,0.8)',
            border: '2px solid #39FF14',
            color: '#39FF14',
            padding: '0.75rem 1.5rem',
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          ROTATE →
        </button>
      </div>

      {/* Selected building detail */}
      {selectedBuilding && (
        <BuildingDetail 
          building={cityData.find(b => b.id === selectedBuilding)}
          onClose={() => setSelectedBuilding(null)}
        />
      )}
    </div>
  );
};

// Individual building component
const Building = ({ data, isHovered, isSelected, onHover, onClick }) => {
  const baseStyle = {
    position: 'absolute',
    left: data.x,
    top: data.y - data.height,
    width: data.width,
    height: data.height,
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    transformOrigin: 'bottom center',
    transform: isHovered ? 'scale(1.1) translateY(-10px)' : 'scale(1)',
    zIndex: isHovered ? 100 : Math.floor(data.y),
  };

  // Building body with 3D effect
  const bodyStyle = {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
    background: `linear-gradient(135deg, ${data.color}40 0%, ${data.color}20 100%)`,
    border: `2px solid ${isSelected ? '#FFFFFF' : data.color}`,
    borderRadius: data.type === 'tower' ? '4px 4px 0 0' : '2px 2px 0 0',
    boxShadow: isHovered 
      ? `0 0 30px ${data.color}, inset 0 0 20px ${data.color}30`
      : `0 10px 20px rgba(0,0,0,0.5)`,
  };

  // Windows pattern
  const windowsStyle = {
    position: 'absolute',
    top: '10%',
    left: '10%',
    right: '10%',
    bottom: '10%',
    background: `repeating-linear-gradient(
      0deg,
      transparent,
      transparent 8px,
      ${data.color}30 8px,
      ${data.color}30 10px
    )`,
    opacity: 0.5,
  };

  // Bug indicator (fire effect)
  const bugIndicator = data.bugs > 0 && (
    <div style={{
      position: 'absolute',
      top: '-10px',
      left: '50%',
      transform: 'translateX(-50%)',
      width: '20px',
      height: '20px',
      background: 'radial-gradient(circle, #FF0800 0%, transparent 70%)',
      borderRadius: '50%',
      animation: 'pulse 1s ease-in-out infinite',
    }}>
      <span style={{ fontSize: '12px' }}>🔥</span>
    </div>
  );

  return (
    <div
      style={baseStyle}
      onMouseEnter={() => onHover(data.id)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onClick(data.id)}
    >
      <div style={bodyStyle}>
        <div style={windowsStyle} />
        {/* Coverage bar */}
        <div style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          width: `${data.coverage}%`,
          height: '4px',
          background: data.coverage > 70 ? '#39FF14' : data.coverage > 40 ? '#FFEF00' : '#FF0800',
        }} />
      </div>
      {bugIndicator}
      
      {/* Hover tooltip */}
      {isHovered && (
        <div style={{
          position: 'absolute',
          bottom: '100%',
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(0,0,0,0.95)',
          border: `2px solid ${data.color}`,
          padding: '0.5rem 0.75rem',
          whiteSpace: 'nowrap',
          fontSize: '0.625rem',
          fontFamily: 'JetBrains Mono, monospace',
          zIndex: 200,
          marginBottom: '8px',
        }}>
          <div style={{ color: data.color, fontWeight: 'bold' }}>{data.name}</div>
          <div style={{ color: '#EDEDED', opacity: 0.8 }}>{data.lines} LOC</div>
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
      background: 'rgba(0,0,0,0.95)',
      border: `3px solid ${building.color}`,
      padding: '1.5rem',
      fontFamily: 'JetBrains Mono, monospace',
      color: '#EDEDED',
      zIndex: 200,
      minWidth: '250px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <span style={{ color: building.color, fontSize: '1.25rem', fontWeight: 'bold' }}>
          {building.name}
        </span>
        <button
          onClick={onClose}
          style={{
            background: 'transparent',
            border: '2px solid #FF0800',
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
      
      <div style={{ display: 'grid', gap: '0.75rem', fontSize: '0.875rem' }}>
        <div>Type: <span style={{ color: '#FFEF00' }}>{building.type.toUpperCase()}</span></div>
        <div>District: <span style={{ color: building.color }}>{building.district}</span></div>
        <div>Lines: <span style={{ color: '#00F0FF' }}>{building.lines.toLocaleString()}</span></div>
        <div>Coverage: <span style={{ color: building.coverage > 70 ? '#39FF14' : '#FFEF00' }}>{building.coverage}%</span></div>
        {building.bugs > 0 && (
          <div style={{ color: '#FF0800', marginTop: '0.5rem' }}>
            ⚠️ {building.bugs} ACTIVE BUG{building.bugs > 1 ? 'S' : ''}
          </div>
        )}
      </div>
      
      <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
        <button style={{
          flex: 1,
          background: building.color,
          border: 'none',
          color: '#000',
          padding: '0.5rem',
          cursor: 'pointer',
          fontWeight: 'bold',
        }}>
          INSPECT
        </button>
        <button style={{
          flex: 1,
          background: 'transparent',
          border: `2px solid ${building.color}`,
          color: building.color,
          padding: '0.5rem',
          cursor: 'pointer',
        }}>
          EDIT
        </button>
      </div>
    </div>
  );
};

// Add CSS animation
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes pulse {
    0%, 100% { opacity: 1; transform: translateX(-50%) scale(1); }
    50% { opacity: 0.7; transform: translateX(-50%) scale(1.2); }
  }
`;
if (!document.getElementById('city-animations')) {
  styleSheet.id = 'city-animations';
  document.head.appendChild(styleSheet);
}

export default CodeCity2D;
