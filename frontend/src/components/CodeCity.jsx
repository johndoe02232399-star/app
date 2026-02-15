import { useRef, useState, useMemo, useEffect, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Text, Html, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { create } from 'zustand';

// Zustand store for city state
const useCityStore = create((set, get) => ({
  buildings: [],
  selectedBuilding: null,
  hoveredBuilding: null,
  cityStats: {
    totalFiles: 0,
    totalLines: 0,
    bugs: 0,
    coverage: 0
  },
  setBuildings: (buildings) => set({ buildings }),
  selectBuilding: (id) => set({ selectedBuilding: id }),
  hoverBuilding: (id) => set({ hoveredBuilding: id }),
  setCityStats: (stats) => set({ cityStats: stats })
}));

// Generate mock city data from code metrics
const generateCityData = (modules) => {
  const buildings = [];
  const districts = [
    { name: 'equilex', x: -15, z: -15, color: '#ADFF2F', type: 'legal' },
    { name: 'modmind', x: 15, z: -15, color: '#39FF14', type: 'agents' },
    { name: 'syntax', x: -15, z: 15, color: '#FF0800', type: 'code' },
    { name: 'obelisk', x: 0, z: 0, color: '#FFEF00', type: 'core' },
    { name: 'watcher', x: 15, z: 15, color: '#BF00FF', type: 'io' },
  ];

  districts.forEach((district, di) => {
    // Main district tower
    buildings.push({
      id: `${district.name}-main`,
      name: district.name.toUpperCase(),
      type: 'tower',
      x: district.x,
      z: district.z,
      height: 8 + Math.random() * 4,
      width: 3,
      depth: 3,
      color: district.color,
      lines: Math.floor(500 + Math.random() * 2000),
      bugs: Math.floor(Math.random() * 5),
      coverage: Math.floor(60 + Math.random() * 40),
      complexity: Math.random(),
      isHot: Math.random() > 0.7,
      district: district.name
    });

    // Surrounding buildings in district
    for (let i = 0; i < 5 + Math.floor(Math.random() * 5); i++) {
      const angle = (i / 8) * Math.PI * 2;
      const radius = 5 + Math.random() * 3;
      buildings.push({
        id: `${district.name}-${i}`,
        name: `${district.name}_module_${i}`,
        type: 'building',
        x: district.x + Math.cos(angle) * radius,
        z: district.z + Math.sin(angle) * radius,
        height: 1 + Math.random() * 5,
        width: 1 + Math.random() * 1.5,
        depth: 1 + Math.random() * 1.5,
        color: district.color,
        lines: Math.floor(100 + Math.random() * 500),
        bugs: Math.floor(Math.random() * 3),
        coverage: Math.floor(40 + Math.random() * 60),
        complexity: Math.random(),
        isHot: Math.random() > 0.8,
        district: district.name
      });
    }
  });

  // Add The Obelisk as the central monument
  buildings.push({
    id: 'the-obelisk',
    name: 'THE OBELISK',
    type: 'obelisk',
    x: 0,
    z: 0,
    height: 15,
    width: 2,
    depth: 2,
    color: '#00F0FF',
    lines: 5000,
    bugs: 0,
    coverage: 95,
    complexity: 0.1,
    isHot: false,
    district: 'core'
  });

  return buildings;
};

// Individual Building Component
const Building = ({ data, isSelected, isHovered, onClick, onHover }) => {
  const meshRef = useRef();
  const [hoverScale, setHoverScale] = useState(1);
  
  useFrame((state) => {
    if (meshRef.current) {
      // Gentle floating animation
      meshRef.current.position.y = data.height / 2 + Math.sin(state.clock.elapsedTime * 2 + data.x) * 0.05;
      
      // Scale animation on hover
      const targetScale = isHovered ? 1.1 : 1;
      meshRef.current.scale.x = THREE.MathUtils.lerp(meshRef.current.scale.x, targetScale, 0.1);
      meshRef.current.scale.z = THREE.MathUtils.lerp(meshRef.current.scale.z, targetScale, 0.1);
      
      // Pulsing for hot buildings (bugs)
      if (data.isHot || data.bugs > 0) {
        const pulse = Math.sin(state.clock.elapsedTime * 4) * 0.1 + 1;
        meshRef.current.scale.y = pulse;
      }
    }
  });

  // Color based on coverage
  const coverageColor = useMemo(() => {
    const hue = (data.coverage / 100) * 0.33; // 0 = red, 0.33 = green
    return new THREE.Color().setHSL(hue, 1, 0.5);
  }, [data.coverage]);

  const buildingColor = isSelected ? '#FFFFFF' : (isHovered ? '#FFEF00' : data.color);

  return (
    <group position={[data.x, 0, data.z]}>
      {/* Building body */}
      <mesh
        ref={meshRef}
        onClick={(e) => { e.stopPropagation(); onClick(data.id); }}
        onPointerOver={(e) => { e.stopPropagation(); onHover(data.id); }}
        onPointerOut={() => onHover(null)}
        castShadow
        receiveShadow
      >
        {data.type === 'obelisk' ? (
          <coneGeometry args={[data.width, data.height, 4]} />
        ) : (
          <boxGeometry args={[data.width, data.height, data.depth]} />
        )}
        <meshStandardMaterial 
          color={buildingColor}
          emissive={data.isHot ? '#FF0000' : (isHovered ? '#FFEF00' : '#000000')}
          emissiveIntensity={data.isHot ? 0.5 : (isHovered ? 0.3 : 0)}
          metalness={0.3}
          roughness={0.7}
        />
      </mesh>

      {/* Bug indicator (fire) */}
      {data.bugs > 0 && (
        <pointLight
          position={[0, data.height + 1, 0]}
          color="#FF0000"
          intensity={data.bugs * 2}
          distance={5}
        />
      )}

      {/* Label on hover/select */}
      {(isHovered || isSelected) && (
        <Html
          position={[0, data.height + 2, 0]}
          center
          style={{
            pointerEvents: 'none',
            whiteSpace: 'nowrap'
          }}
        >
          <div style={{
            background: 'rgba(0,0,0,0.9)',
            border: `2px solid ${data.color}`,
            padding: '8px 12px',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: '12px',
            color: '#EDEDED',
            textAlign: 'center'
          }}>
            <div style={{ color: data.color, fontWeight: 'bold', marginBottom: '4px' }}>
              {data.name}
            </div>
            <div style={{ fontSize: '10px', opacity: 0.8 }}>
              {data.lines} LOC | {data.coverage}% coverage
              {data.bugs > 0 && <span style={{ color: '#FF0000' }}> | {data.bugs} bugs</span>}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
};

// Road/Connection between districts
const Road = ({ from, to, intensity }) => {
  const points = useMemo(() => {
    return [
      new THREE.Vector3(from.x, 0.1, from.z),
      new THREE.Vector3(to.x, 0.1, to.z)
    ];
  }, [from, to]);

  return (
    <line>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={2}
          array={new Float32Array([from.x, 0.1, from.z, to.x, 0.1, to.z])}
          itemSize={3}
        />
      </bufferGeometry>
      <lineBasicMaterial 
        color={intensity > 0.5 ? '#FF0800' : '#39FF14'} 
        opacity={0.5 + intensity * 0.5}
        transparent
        linewidth={2}
      />
    </line>
  );
};

// Ground plane
const Ground = () => {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
      <planeGeometry args={[100, 100]} />
      <meshStandardMaterial 
        color="#0A0A0A"
        metalness={0.8}
        roughness={0.2}
      />
    </mesh>
  );
};

// Grid overlay
const GridOverlay = () => {
  return (
    <gridHelper 
      args={[100, 50, '#1a1a1a', '#1a1a1a']} 
      position={[0, 0.01, 0]}
    />
  );
};

// Ambient particles (data flowing)
const DataParticles = () => {
  const particlesRef = useRef();
  const count = 200;
  
  const positions = useMemo(() => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 60;
      pos[i * 3 + 1] = Math.random() * 20;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    return pos;
  }, []);

  useFrame((state) => {
    if (particlesRef.current) {
      particlesRef.current.rotation.y = state.clock.elapsedTime * 0.02;
      const positions = particlesRef.current.geometry.attributes.position.array;
      for (let i = 0; i < count; i++) {
        positions[i * 3 + 1] += 0.02;
        if (positions[i * 3 + 1] > 20) {
          positions[i * 3 + 1] = 0;
        }
      }
      particlesRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <points ref={particlesRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.1}
        color="#39FF14"
        transparent
        opacity={0.6}
        sizeAttenuation
      />
    </points>
  );
};

// Camera controller with smooth follow
const CameraController = ({ target }) => {
  const { camera } = useThree();
  
  useEffect(() => {
    if (target) {
      // Smooth camera movement would go here
    }
  }, [target, camera]);

  return null;
};

// Main City Scene
const CityScene = ({ onBuildingSelect }) => {
  const buildings = useCityStore((state) => state.buildings);
  const selectedBuilding = useCityStore((state) => state.selectedBuilding);
  const hoveredBuilding = useCityStore((state) => state.hoveredBuilding);
  const selectBuilding = useCityStore((state) => state.selectBuilding);
  const hoverBuilding = useCityStore((state) => state.hoverBuilding);

  const handleBuildingClick = (id) => {
    selectBuilding(id);
    const building = buildings.find(b => b.id === id);
    if (building && onBuildingSelect) {
      onBuildingSelect(building);
    }
  };

  // Generate roads between districts
  const roads = useMemo(() => {
    const mainBuildings = buildings.filter(b => b.type === 'tower' || b.type === 'obelisk');
    const connections = [];
    
    // Connect each district to the obelisk
    const obelisk = mainBuildings.find(b => b.type === 'obelisk');
    if (obelisk) {
      mainBuildings.forEach(b => {
        if (b.type === 'tower') {
          connections.push({
            from: { x: obelisk.x, z: obelisk.z },
            to: { x: b.x, z: b.z },
            intensity: Math.random()
          });
        }
      });
    }
    
    return connections;
  }, [buildings]);

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.3} />
      <directionalLight 
        position={[50, 50, 50]} 
        intensity={1}
        castShadow
        shadow-mapSize={[2048, 2048]}
      />
      <pointLight position={[0, 20, 0]} color="#00F0FF" intensity={0.5} />
      
      {/* Environment */}
      <fog attach="fog" args={['#000000', 30, 80]} />
      <color attach="background" args={['#050505']} />
      
      {/* Ground and grid */}
      <Ground />
      <GridOverlay />
      
      {/* Data particles */}
      <DataParticles />
      
      {/* Roads */}
      {roads.map((road, i) => (
        <Road key={i} {...road} />
      ))}
      
      {/* Buildings */}
      {buildings.map((building) => (
        <Building
          key={building.id}
          data={building}
          isSelected={selectedBuilding === building.id}
          isHovered={hoveredBuilding === building.id}
          onClick={handleBuildingClick}
          onHover={hoverBuilding}
        />
      ))}
      
      {/* Controls */}
      <OrbitControls
        enablePan={true}
        enableZoom={true}
        enableRotate={true}
        maxPolarAngle={Math.PI / 2.1}
        minDistance={5}
        maxDistance={60}
        target={[0, 0, 0]}
      />
    </>
  );
};

// Stats HUD overlay
const CityStatsHUD = () => {
  const cityStats = useCityStore((state) => state.cityStats);
  const buildings = useCityStore((state) => state.buildings);

  const stats = useMemo(() => {
    return {
      totalBuildings: buildings.length,
      totalLines: buildings.reduce((sum, b) => sum + b.lines, 0),
      totalBugs: buildings.reduce((sum, b) => sum + b.bugs, 0),
      avgCoverage: Math.round(buildings.reduce((sum, b) => sum + b.coverage, 0) / buildings.length) || 0,
      hotspots: buildings.filter(b => b.isHot).length
    };
  }, [buildings]);

  return (
    <div style={{
      position: 'absolute',
      top: '1rem',
      left: '1rem',
      background: 'rgba(0,0,0,0.85)',
      border: '2px solid #39FF14',
      padding: '1rem',
      fontFamily: 'JetBrains Mono, monospace',
      fontSize: '0.75rem',
      color: '#EDEDED',
      zIndex: 100,
      minWidth: '200px'
    }}>
      <div style={{ color: '#39FF14', fontWeight: 'bold', marginBottom: '0.5rem', fontSize: '1rem' }}>
        CITY STATS
      </div>
      <div style={{ display: 'grid', gap: '0.25rem' }}>
        <div>Buildings: <span style={{ color: '#FFEF00' }}>{stats.totalBuildings}</span></div>
        <div>Total LOC: <span style={{ color: '#00F0FF' }}>{stats.totalLines.toLocaleString()}</span></div>
        <div>Active Bugs: <span style={{ color: stats.totalBugs > 0 ? '#FF0800' : '#39FF14' }}>{stats.totalBugs}</span></div>
        <div>Avg Coverage: <span style={{ color: stats.avgCoverage > 70 ? '#39FF14' : '#FFEF00' }}>{stats.avgCoverage}%</span></div>
        <div>Hotspots: <span style={{ color: stats.hotspots > 0 ? '#FF0800' : '#39FF14' }}>{stats.hotspots}</span></div>
      </div>
    </div>
  );
};

// Building detail panel
const BuildingDetailPanel = ({ building, onClose }) => {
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
      zIndex: 100,
      minWidth: '280px',
      maxWidth: '320px'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div style={{ color: building.color, fontWeight: 'bold', fontSize: '1.25rem' }}>
          {building.name}
        </div>
        <button
          onClick={onClose}
          style={{
            background: 'transparent',
            border: '2px solid #FF0800',
            color: '#FF0800',
            width: '30px',
            height: '30px',
            cursor: 'pointer',
            fontSize: '1rem'
          }}
        >
          ×
        </button>
      </div>
      
      <div style={{ display: 'grid', gap: '0.75rem', fontSize: '0.875rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ opacity: 0.7 }}>Type:</span>
          <span style={{ color: '#FFEF00' }}>{building.type.toUpperCase()}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ opacity: 0.7 }}>District:</span>
          <span style={{ color: building.color }}>{building.district}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ opacity: 0.7 }}>Lines of Code:</span>
          <span style={{ color: '#00F0FF' }}>{building.lines.toLocaleString()}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ opacity: 0.7 }}>Coverage:</span>
          <span style={{ color: building.coverage > 70 ? '#39FF14' : '#FFEF00' }}>{building.coverage}%</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ opacity: 0.7 }}>Complexity:</span>
          <span style={{ color: building.complexity > 0.7 ? '#FF0800' : '#39FF14' }}>
            {(building.complexity * 100).toFixed(0)}%
          </span>
        </div>
        {building.bugs > 0 && (
          <div style={{ 
            background: 'rgba(255,8,0,0.2)', 
            border: '1px solid #FF0800',
            padding: '0.5rem',
            color: '#FF0800',
            textAlign: 'center'
          }}>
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
          fontFamily: 'inherit',
          fontWeight: 'bold'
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
          fontFamily: 'inherit'
        }}>
          EDIT
        </button>
      </div>
    </div>
  );
};

// Main CodeCity Component
const CodeCity = () => {
  const setBuildings = useCityStore((state) => state.setBuildings);
  const selectBuilding = useCityStore((state) => state.selectBuilding);
  const [selectedBuildingData, setSelectedBuildingData] = useState(null);

  // Initialize city data
  useEffect(() => {
    const cityData = generateCityData();
    setBuildings(cityData);
  }, [setBuildings]);

  const handleBuildingSelect = (building) => {
    setSelectedBuildingData(building);
  };

  const handleCloseDetail = () => {
    setSelectedBuildingData(null);
    selectBuilding(null);
  };

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <Canvas
        shadows
        camera={{ position: [30, 25, 30], fov: 60 }}
        style={{ background: '#050505' }}
      >
        <Suspense fallback={null}>
          <CityScene onBuildingSelect={handleBuildingSelect} />
        </Suspense>
      </Canvas>
      
      <CityStatsHUD />
      <BuildingDetailPanel 
        building={selectedBuildingData} 
        onClose={handleCloseDetail}
      />
      
      {/* Navigation hint */}
      <div style={{
        position: 'absolute',
        bottom: '1rem',
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'rgba(0,0,0,0.7)',
        padding: '0.5rem 1rem',
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: '0.625rem',
        color: '#EDEDED',
        opacity: 0.7
      }}>
        Drag to rotate • Scroll to zoom • Click buildings for details
      </div>
    </div>
  );
};

export default CodeCity;
export { useCityStore, generateCityData };
