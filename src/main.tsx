import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { classifyGesture, swipeSectorSpeed } from './gestures'
import { engine, initialSettings } from './audio'
import './style.css'

type World = { name: string; kind: 'ice' | 'forest' | 'stone' | 'lava' | 'sand'; surface: string[]; inside: string[] }
const worlds: World[] = [
  { name: 'Лёд', kind: 'ice', surface: ['#e6f0f2', '#b7d3dd', '#54798a', '#f7fbfa'], inside: ['#122d3a', '#376074', '#8fb4bd'] },
  { name: 'Лес', kind: 'forest', surface: ['#526941', '#8a9b57', '#344d37', '#819a80'], inside: ['#241e19', '#4d4433', '#6c6950'] },
  { name: 'Камень', kind: 'stone', surface: ['#a99f90', '#d0c8b8', '#6e685f', '#e4ded1'], inside: ['#211f1b', '#514d43', '#8d8677'] },
  { name: 'Лава', kind: 'lava', surface: ['#151617', '#44403e', '#8e321c', '#ef5a1f'], inside: ['#210b08', '#a32910', '#ff6a19'] },
  { name: 'Песок', kind: 'sand', surface: ['#d7af73', '#f0ce91', '#a77a4f', '#f6ddae'], inside: ['#49311e', '#986334', '#d8a367'] },
]
const R = 1.55
const edges = [-R, -.78, 0, .78, R]
const color = (hex: string) => new THREE.Color(hex)
const fract = (x: number) => x - Math.floor(x)
const rand = (x: number) => fract(Math.sin(x * 127.1 + 31.7) * 43758.5453)
function terrain(x: number, y: number, z: number, kind: World['kind']) {
  const warp = Math.sin(4*y+2*z) + .55*Math.cos(7*z-2*x)
  const fold = Math.sin(7*x+4*y-2*z+warp*2)
  const ridge = 1-Math.abs(fold)
  const grain = Math.sin(48*x+warp*3)*Math.cos(37*y-21*z)+.45*Math.sin(81*z+29*x)
  const basin = Math.cos(8*x+warp)*Math.cos(7*z-4*y)
  if (kind === 'ice') return .17*ridge**3 + .06*basin + .034*grain*ridge
  if (kind === 'forest') return .055*fold+.055*basin+.022*grain
  if (kind === 'stone') return .09*fold+.04*grain-.15*Math.max(0,basin)**4+.055*Math.exp(-((basin-.7)**2)/.008)
  if (kind === 'lava') return .10*Math.min(1,Math.abs(fold)*6)+.048*basin+.029*grain
  return .105*Math.sin(13*y+5*z+warp*2)+.042*fold+.014*grain

}
const surfacePalettes = Object.fromEntries(worlds.map(world => [world.kind, world.surface.map(color)]))
function surfaceColor(world: World, x: number, y: number, z: number, height: number) {
  const n = Math.sin(x * 10.8 + z * 9.4) * Math.cos(y * 11.7 - x * 3.6)
  const m = Math.sin(x * 29.3 + y * 23.6) * Math.cos(z * 27.4)
  const palette = surfacePalettes[world.kind]
  if (world.kind === 'ice') return palette[2].clone().lerp(palette[0], THREE.MathUtils.smoothstep(height + m*.024, -.042, .03)).lerp(palette[3], Math.max(0,height)*2)
  const shade = THREE.MathUtils.clamp(.5 + n * .25 + m * .13 + height * 1.6, 0, 1)
  if (world.kind === 'lava') {
    const fissure = Math.abs(Math.sin(x * 13 + Math.sin(y * 8) * 2 + z * 6)) < .085 || (shade > .82 && m > .32)
    return fissure ? palette[3].clone().lerp(palette[2], .25) : palette[0].clone().lerp(palette[1], shade * .78)
  }
  if (world.kind === 'forest') {
    const water = Math.sin(x * 5.8 + Math.cos(z * 4.2)) + Math.cos(y * 7.1 - x * 3.3)
    if (water > 1.43 && y > -.42) return color('#4b7472').lerp(color('#7e9e96'), shade * .5)
    return shade > .72 ? palette[1].clone().lerp(palette[3], .35) : palette[2].clone().lerp(palette[0], shade)
  }
  if (world.kind === 'stone') {
    const crater = Math.sin(x * 15.5 + y * 5.2) * Math.sin(z * 14.6 - y * 9.1)
    if (crater > .91) return palette[2].clone().lerp(palette[0], .25)
  }
  if (world.kind === 'sand') return palette[2].clone().lerp(palette[shade > .74 ? 3 : 0], shade)
  return palette[2].clone().lerp(palette[shade > .7 ? 3 : 0], shade)
}
function makeSurface(world: World, sector: number) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const nx = 64, nt = 176
  const start = edges[sector], end = edges[sector + 1]
  for (let i = 0; i <= nx; i++) {
    const x = start + (end - start) * i / nx
    const radius = Math.sqrt(Math.max(0, R * R - x * x))
    for (let j = 0; j <= nt; j++) {
      const theta = 2 * Math.PI * j / nt
      const cy = Math.sin(theta), cz = Math.cos(theta)
      const h = terrain(x / R, cy * radius / R, cz * radius / R, world.kind)
      const r = Math.max(0, radius + h * Math.min(1, radius * 4))
      const yy = cy * r, zz = cz * r
      positions.push(x, yy, zz)
      const c = surfaceColor(world, x / R, yy / R, zz / R, h)
      colors.push(c.r, c.g, c.b)
    }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nt; j++) {
    const a = i * (nt + 1) + j, b = a + nt + 1
    indices.push(a, b, a + 1, a + 1, b, b + 1)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
function makeCut(world: World, x: number) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const radius = Math.sqrt(Math.max(0, R * R - x * x))
  const rings = 30, around = 176
  const palette = world.inside.map(color)
  for (let i = 0; i <= rings; i++) {
    const r = radius * i / rings
    for (let j = 0; j <= around; j++) {
      const t = 2 * Math.PI * j / around
      const grain = Math.sin(t * 15 + i * 3) * .014 + Math.cos(t * 29 - i * 7) * .008
      const relief = terrain(x/R, Math.sin(t)*radius/R, Math.cos(t)*radius/R, world.kind)
      const radial = r + relief*i/rings + grain*Math.sin(Math.PI*i/rings)
      positions.push(x + grain*Math.sin(Math.PI*i/rings), Math.sin(t)*radial, Math.cos(t)*radial)
      const layer = Math.sin(i * 1.25 + Math.sin(t * 9) * 1.1) * .5 + .5
      let c = palette[0].clone().lerp(palette[1], .22 + layer * .4)
      if (i > rings - 5) c.lerp(palette[2], (i - rings + 5) / 5 * .85)
      if (world.kind === 'lava' && (Math.sin(t * 19 + i * 2.4) > .76 || i > rings - 3)) c.lerp(palette[2], .8)
      colors.push(c.r, c.g, c.b)
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < around; j++) {
    const a = i * (around + 1) + j, b = a + around + 1
    indices.push(a, b, a + 1, a + 1, b, b + 1)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
function Details({ world, sector }: { world: World; sector: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const count = world.kind === 'forest' ? 700 : world.kind === 'ice' ? 115 : world.kind === 'stone' ? 100 : world.kind === 'lava' ? 95 : 90
  useEffect(() => {
    if (!ref.current) return
    const dummy = new THREE.Object3D()
    let placed = 0, attempt = 0
    while (placed < count && attempt < count * 12) {
      attempt++
      const x = -R + rand(attempt * 3.13 + sector * 35) * R * 2
      if (x < edges[sector] + .035 || x > edges[sector + 1] - .035) continue
      const theta = rand(attempt * 7.77 + sector * 43) * Math.PI * 2
      const radius = Math.sqrt(R * R - x * x)
      const y = Math.sin(theta) * radius, z = Math.cos(theta) * radius
      const h = terrain(x / R, y / R, z / R, world.kind)
      const p = new THREE.Vector3(x, y + Math.sin(theta)*h, z + Math.cos(theta)*h)
      dummy.position.copy(p)
      dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize())
      const size = world.kind === 'forest' ? .055 + rand(attempt * 13) * .065 : .027 + rand(attempt * 13) * .05
      dummy.scale.set(size, size * (world.kind === 'ice' ? 1.5 : world.kind === 'forest' ? 1.8 : 1.2), size)
      if (world.kind === 'forest' && Math.sin(x/R*5.8+Math.cos(z/R*4.2))+Math.cos(y/R*7.1-x/R*3.3)>1.38) continue
      dummy.rotateY(theta)
      dummy.scale.multiplyScalar(.45 + rand(attempt*17)*.65)
      ref.current.setColorAt(placed, new THREE.Color().setScalar(.45 + rand(attempt*8)*.55))
      dummy.updateMatrix()
      ref.current.setMatrixAt(placed++, dummy.matrix)
    }
    ref.current.count = placed
    ref.current.instanceMatrix.needsUpdate = true
  }, [world, sector, count])
  const geometry = <icosahedronGeometry args={[1, world.kind === 'forest' ? 1 : 0]} />
  const tint = { ice: '#d8eff0', forest: '#254b2c', stone: '#777267', lava: '#f45118', sand: '#a37a4a' }[world.kind]
  return <instancedMesh ref={ref} args={[undefined, undefined, count]}>{geometry}<meshStandardMaterial color={tint} roughness={.94} emissive={world.kind === 'lava' ? '#a32a09' : '#000000'} emissiveIntensity={world.kind === 'lava' ? 1.8 : 0} /></instancedMesh>
}
function FissureMist({sector}: {sector:number}) {
  const plume = useRef<THREE.Points>(null)
  const geometry = useMemo(() => {
    const points = []
    for (let i = 0; i < 85; i++) {
      const spread = rand(i + 7)
      const angle = .65 + .22*Math.sin(sector*3) + spread*.12
      const radius = Math.sqrt(R*R - edges[sector+1]**2) + spread*.28
      points.push(edges[sector+1] + (rand(i+30)-.5)*(.025+spread*.14), Math.sin(angle)*radius, Math.cos(angle)*radius)
    }
    return new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(points,3))
  },[sector])
  return <points ref={plume} geometry={geometry}><shaderMaterial transparent depthWrite={false}
    vertexShader={`void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=75./-p.z;}`}
    fragmentShader={`void main(){float a=1.-smoothstep(0.,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(.18,.16,.15,a*.055);}`} /></points>
}
function Sector({ world, index, geometry, selected, speed }: { world: World; index: number; geometry: { surface: THREE.BufferGeometry; left: THREE.BufferGeometry; right: THREE.BufferGeometry }; selected: boolean; speed: number }) {
  const group = useRef<THREE.Group>(null)
  useFrame((_, delta) => {
    if (!group.current) return
    group.current.rotation.x += Math.min(delta, .05) * speed
    group.current.position.z = THREE.MathUtils.damp(group.current.position.z, selected ? .09 : 0, 9, delta)
  })
  return <group ref={group} userData={{ sector: index }} position={[(index - 1.5) * .125, 0, 0]} >
    <mesh castShadow receiveShadow geometry={geometry.surface}><meshStandardMaterial vertexColors roughness={world.kind === 'ice' ? .78 : 1} metalness={0} side={THREE.DoubleSide} flatShading emissive={selected ? '#567b91' : '#000000'} emissiveIntensity={selected ? .55 : 0} /></mesh>
    {index > 0 && <mesh receiveShadow geometry={geometry.left}><meshStandardMaterial vertexColors roughness={1} side={THREE.DoubleSide} flatShading /></mesh>}
    {index < 3 && <mesh receiveShadow geometry={geometry.right}><meshStandardMaterial vertexColors roughness={1} side={THREE.DoubleSide} flatShading /></mesh>}
    {world.kind === 'lava' && index < 3 && <FissureMist sector={index} />}
    <Details world={world} sector={index} />
  </group>
}
type Slab = { surface: THREE.BufferGeometry; left: THREE.BufferGeometry; right: THREE.BufferGeometry }
const geometryCache = new Map<World, Slab[]>()
function getGeometry(world:World) {
  let slabs = geometryCache.get(world)
  if (!slabs) {
    const cuts = edges.slice(1,-1).map(x=>makeCut(world,x))
    slabs = Array.from({length:4},(_,i)=>({surface:makeSurface(world,i),left:cuts[Math.max(0,i-1)],right:cuts[Math.min(2,i)]}))
    geometryCache.set(world,slabs)
  }
  return slabs
}
function Planet({ world, selectedSector, sectorSpeeds, spinSpeed, manualAngle, touchMode }: { world: World; selectedSector: number | null; sectorSpeeds: number[]; spinSpeed: number; manualAngle: number; touchMode: boolean }) {
  const spinning = useRef<THREE.Group>(null)
  const rotation = useRef(0)
  const geometries = useMemo(() => getGeometry(world), [world])
  useFrame((_, delta) => {
    rotation.current += Math.min(delta, .05) * spinSpeed
    if (spinning.current) spinning.current.rotation.y = (touchMode ? Math.sin(rotation.current * 8) * .075 : rotation.current) + manualAngle
  })
  return <group rotation={[.13, -.48, -.66]}><group ref={spinning}>
    {geometries.map((g, i) => <Sector key={i} world={world} index={i} geometry={g} selected={selectedSector === i} speed={sectorSpeeds[i]} />)}
  </group></group>
}
function CameraFit() {
  const { camera, size, setDpr, gl } = useThree()
  const lastShadowFrame = useRef(-1)
  useFrame(({clock}) => {
    if (clock.elapsedTime - lastShadowFrame.current >= 1/15) {
      gl.shadowMap.needsUpdate = true
      lastShadowFrame.current = clock.elapsedTime
    }
  })
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    const pixelBudget = 1920 * 1080
    setDpr(Math.min(window.devicePixelRatio, 1.25, Math.sqrt(pixelBudget/(size.width*size.height))))
    camera.position.z = Math.max(7.2, 5.6 * size.height / size.width)
    camera.updateProjectionMatrix()
  }, [camera, gl, setDpr, size.width, size.height])
  return null
}
function SectorPicker({ picker }: { picker: React.RefObject<((x: number, y: number) => number | null) | null> }) {
  const { camera, gl, scene } = useThree()
  useEffect(() => {
    const raycaster = new THREE.Raycaster()
    const point = new THREE.Vector2()
    picker.current = (x, y) => {
      const bounds = gl.domElement.getBoundingClientRect()
      point.set((x - bounds.left) / bounds.width * 2 - 1, -(y - bounds.top) / bounds.height * 2 + 1)
      raycaster.setFromCamera(point, camera)
      for (const hit of raycaster.intersectObjects(scene.children, true)) {
        let object: THREE.Object3D | null = hit.object
        while (object) {
          if (typeof object.userData.sector === 'number') return object.userData.sector
          object = object.parent
        }
      }
      return null
    }
    return () => { picker.current = null }
  }, [camera, gl, scene, picker])
  return null
}
function App() {
  const [index, setIndex] = useState(0)
  const [selectedSector, setSelectedSector] = useState<number | null>(null)
  const [settings, setSettings] = useState(initialSettings)
  const {spin:spinSpeed, speeds:sectorSpeeds} = settings[index]
  const setSectorSpeeds = (update:(values:number[])=>number[]) => setSettings(previous =>
    previous.map((world,i)=>i===index ? {...world,speeds:update(world.speeds)} : world))
  const setSpinSpeed = (update:(value:number)=>number) => setSettings(previous =>
    previous.map((world,i)=>i===index ? {...world,spin:update(world.spin)} : world))
  const [manualAngle, setManualAngle] = useState(0)
  const [touchMode, setTouchMode] = useState(() => window.matchMedia('(pointer: coarse), (max-width: 700px)').matches)
  const [offset, setOffset] = useState(0)
  const [animating, setAnimating] = useState(false)
  useEffect(() => { void engine.update(settings) }, [settings])
  useEffect(() => () => engine.dispose(), [])
  const picker = useRef<((x: number, y: number) => number | null) | null>(null)
  const pointer = useRef<{ x: number; y: number; type: string; sector: number | null; lastStep: number; gesture: 'horizontal' | 'vertical' | null } | null>(null)
  const wheel = useRef({ x: 0, y: 0, axis: null as 'x' | 'y' | null, last: 0 })
  const locked = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const frame = useRef<number | null>(null)
  const switchWorld = (direction: number, target?: number) => {
    if (locked.current) return
    locked.current = true
    setAnimating(true)
    setOffset(-direction * window.innerWidth)
    timer.current = setTimeout(() => {
      setIndex(value => target ?? (value + direction + worlds.length) % worlds.length)
      setSelectedSector(null)
      setManualAngle(0)
      setAnimating(false)
      setOffset(direction * Math.min(window.innerWidth * .65, 440))
      frame.current = requestAnimationFrame(() => {
        frame.current = requestAnimationFrame(() => {
          setAnimating(true)
          setOffset(0)
          timer.current = setTimeout(() => { locked.current = false; setAnimating(false) }, 300)
        })
      })
    }, 230)
  }
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
    if (frame.current) cancelAnimationFrame(frame.current)
  }, [])
  useEffect(() => {
    const query = window.matchMedia('(pointer: coarse), (max-width: 700px)')
    const update = () => setTouchMode(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const isPlus = event.code === 'Equal' || event.code === 'NumpadAdd' || event.key === '+'
      const isMinus = event.code === 'Minus' || event.code === 'NumpadSubtract' || event.key === '-'
      const digit = !event.altKey && !event.metaKey && !event.ctrlKey && /^(?:Digit|Numpad)[1-5]$/.test(event.code)
        ? Number(event.code.slice(-1)) - 1 : null
      if (digit !== null) {
        event.preventDefault()
        if (digit !== index) switchWorld(digit > index ? 1 : -1, digit)
      } else if (event.altKey && (event.key === 'ArrowLeft'  || event.key === 'ArrowRight')) {
        event.preventDefault()
        switchWorld(event.key === 'ArrowRight' ? 1 : -1)
      } else if (event.altKey && (isPlus || isMinus)) {
        event.preventDefault()
        setSpinSpeed(value => THREE.MathUtils.clamp(value + (isPlus ? .02 : -.02), 0, .25))
      } else if (!event.altKey && (isPlus || isMinus)) {
        event.preventDefault()
        if (selectedSector === null) setManualAngle(value => value + (isPlus ? 1 : -1) * Math.PI / 12)
        else {
          void engine.unlock()
          setSectorSpeeds(values => values.map((value,i)=>i===selectedSector ? swipeSectorSpeed(value,isPlus ? 1 : -1,.25) : value))
        }
      } else if (!event.altKey && !event.metaKey && !event.ctrlKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
        event.preventDefault()
        setSelectedSector(value => value === null ? (event.key === 'ArrowUp' ? 0 : 3) : (value + (event.key === 'ArrowUp' ? 1 : 3)) % 4)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedSector,index])
  const onWheel = (event: React.WheelEvent<HTMLElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.deltaMode !== 0) return
    if (window.matchMedia('(pointer: coarse)').matches) return
    const now = performance.now()
    const gesture = wheel.current
    if (now - gesture.last > 220) {
      gesture.x = 0
      gesture.y = 0
      gesture.axis = null
    }
    gesture.last = now
    const dx = event.deltaX
    const dy = event.deltaY
    if (!gesture.axis && Math.max(Math.abs(dx), Math.abs(dy)) >= 2) {
      if (Math.abs(dx) > Math.abs(dy) * 1.35) gesture.axis = 'x'
      else if (Math.abs(dy) > Math.abs(dx) * 1.35) gesture.axis = 'y'
    }
    if (gesture.axis === 'x') {
      gesture.x += dx
      if (Math.abs(gesture.x) >= 70 && !locked.current) {
        switchWorld(gesture.x > 0 ? 1 : -1)
        gesture.x = 0
        gesture.axis = null
        gesture.last = now
      }
    } else if (gesture.axis === 'y') {
      gesture.y += dy
      if (Math.abs(gesture.y) >= 55) {
        const direction = gesture.y < 0 ? 1 : -1
        setSelectedSector(value => value === null ? (direction > 0 ? 0 : 3) : (value + direction + 4) % 4)
        gesture.y = 0
        gesture.axis = null
        gesture.last = now
      }
    }
  }
  const onDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') void engine.unlock()
    if (locked.current) return
    pointer.current = { x: event.clientX, y: event.clientY, type: event.pointerType, sector: picker.current?.(event.clientX, event.clientY) ?? null, lastStep: 0, gesture: null }
    setAnimating(false)
  }
  const onMove = (event: PointerEvent) => {
    const active = pointer.current
    if (!active || locked.current) return
    const dx = event.clientX - active.x, dy = event.clientY - active.y
    if (!active.gesture && Math.max(Math.abs(dx), Math.abs(dy)) > 12) {
      active.gesture = classifyGesture(dx, dy, active.type === 'touch', active.sector !== null)
    }
    if (active.gesture === 'vertical' && active.sector !== null) {
      const step = Math.trunc(-dy / 30)
      const difference = step - active.lastStep
      if (difference) {
        const sector = active.sector
        active.lastStep = step
        setSelectedSector(sector)
        setSectorSpeeds(values => values.map((value, i) => i === sector ? swipeSectorSpeed(value, difference) : value))
      }
    } else if (active.gesture === 'horizontal') setOffset(Math.max(-260, Math.min(260, dx)))
  }
  const onUp = (event: PointerEvent) => {
    const active = pointer.current
    if (!active) return
    const dx = event.clientX - active.x
    pointer.current = null
    if (!active.gesture && Math.hypot(dx, event.clientY - active.y) <= 12 && active.sector !== null) setSelectedSector(active.sector)
    if (active.gesture === 'horizontal' && Math.abs(dx) > 55) switchWorld(dx < 0 ? 1 : -1)
    else { setAnimating(true); setOffset(0) }
  }
  useEffect(() => {
    window.addEventListener('pointermove', onMove, true)
    window.addEventListener('pointerup', onUp, true)
    return () => {
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('pointerup', onUp, true)
    }
  })
  return <main className="stage" tabIndex={0} data-world={worlds[index].kind} data-sector={selectedSector ?? ''} data-touch-mode={touchMode} data-spin-speed={spinSpeed.toFixed(3)} data-sector-speeds={sectorSpeeds.map(speed => speed.toFixed(2)).join(',')} data-manual-angle={manualAngle.toFixed(3)} aria-label={`Планета ${worlds[index].name}. ${selectedSector === null ? 'Сектор не выбран.' : `Выбран сектор ${selectedSector + 1}.`} Перетащите в сторону или нажмите Option и стрелку для смены планеты. Стрелки вверх и вниз выбирают сектора. Плюс и минус вращают выбранный сектор.`}>
    <div className="viewer" onWheel={onWheel} onPointerDownCapture={onDown} onPointerCancel={() => { pointer.current = null; setAnimating(true); setOffset(0) }}>
      <div className={animating ? 'planet-shell animating' : 'planet-shell'} style={{ transform: `translate3d(${offset}px,0,0)` }}><Canvas shadows camera={{ position: [0, 0, 7.2], fov: 40 }} dpr={[1, 1.25]} gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}><color attach="background" args={['#ffffff']} /><CameraFit /><SectorPicker picker={picker} /><ambientLight intensity={.82} /><directionalLight castShadow shadow-normalBias={.018} shadow-bias={-.00015} shadow-mapSize={[768,768]} shadow-camera-left={-2.2} shadow-camera-right={2.2} shadow-camera-top={2.2} shadow-camera-bottom={-2.2} position={[-3, 5, 7]} intensity={2.7} color="#ffffff" /><directionalLight position={[4, -3, -4]} intensity={1.25} color="#b9d2e2" /><Planet key={worlds[index].kind} world={worlds[index]} selectedSector={selectedSector} sectorSpeeds={sectorSpeeds} spinSpeed={window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : spinSpeed} manualAngle={manualAngle} touchMode={touchMode} /></Canvas></div>
    </div>
  </main>
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
