/* ==========================================================================
   ThyroidModel.tsx — modelo 3D procedural da tireoide da congelação.

   Cada lobo é um elipsoide afilado no polo superior, girado para trás nas
   bordas laterais (abraça a traqueia); o istmo é um elipsoide transverso no
   terço inferior, unindo os lobos. As medidas vêm da máscara: lobo em
   comprimento (súpero-inferior) × largura (médio-lateral) × espessura; istmo
   em comprimento (transverso) × altura × espessura. A face anterior leva a
   tinta anterior e a posterior, a posterior. A peça é translúcida para
   mostrar os nódulos, cada um na região e na altura que a localização diz.

   Eixos do mundo: +y = superior, +z = anterior (de frente para quem olha).
   Como na bancada, de frente o lobo direito do paciente fica à esquerda de
   quem olha (−x).
   ========================================================================== */

import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Eye, EyeOff, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import type { Theme } from '@/tools/breast/heat'
import { INK_HEX, lesionColor } from '@/tools/breast/inks'
import { tireoideRegioesAtivas, type Nodulo, type TireoideData, type TireoideRegiao } from '../masks/tireoide'
import { cmToMm, inkFromText } from './ink'

const TISSUE_HEX = '#b4553f'
const NODULE_HEX = '#efe6d6'

/** Sem medidas ainda: um lobo e um istmo típicos, para o modelo já aparecer. */
const LOBO_FALLBACK = { c: 45, l: 20, ap: 15 }
const ISTMO_FALLBACK = { c: 18, l: 14, ap: 6 }

interface Box3mm {
  /** Medidas em mm já no referencial do mundo: x transverso, y vertical, z ântero-posterior. */
  x: number
  y: number
  z: number
}

interface RegionLayout {
  key: TireoideRegiao
  label: string
  size: Box3mm
  center: Box3mm
  /** Giro em torno do eixo vertical: a borda lateral vai para trás. */
  yaw: number
}

const reg = (key: TireoideRegiao) => (key === 'direito' ? 'Lobo direito' : key === 'esquerdo' ? 'Lobo esquerdo' : 'Istmo')

function layout(d: TireoideData): RegionLayout[] {
  const ativas = tireoideRegioesAtivas(d).map((r) => r.key)
  const lobo = (k: TireoideRegiao): Box3mm => {
    const m = d.lobos[k]
    return { x: cmToMm(m.l) ?? LOBO_FALLBACK.l, y: cmToMm(m.c) ?? LOBO_FALLBACK.c, z: cmToMm(m.ap) ?? LOBO_FALLBACK.ap }
  }
  const m = d.lobos.istmo
  const istmo: Box3mm = { x: cmToMm(m.c) ?? ISTMO_FALLBACK.c, y: cmToMm(m.l) ?? ISTMO_FALLBACK.l, z: cmToMm(m.ap) ?? ISTMO_FALLBACK.ap }
  const temIstmo = ativas.includes('istmo')
  const lobos = ativas.filter((k) => k !== 'istmo')
  const alturaLobo = Math.max(...lobos.map((k) => lobo(k).y), istmo.y)
  // O istmo fica no terço inferior dos lobos.
  const yIstmo = -alturaLobo * 0.18

  const out: RegionLayout[] = []
  if (temIstmo) out.push({ key: 'istmo', label: reg('istmo'), size: istmo, center: { x: 0, y: yIstmo, z: istmo.z * 0.4 }, yaw: 0 })
  for (const k of lobos) {
    const s = lobo(k)
    const sign = k === 'direito' ? -1 : 1
    // Sem istmo (lobectomia isolada) o lobo fica no centro.
    const x = temIstmo || lobos.length > 1 ? sign * ((temIstmo ? istmo.x / 2 : 4) + s.x * 0.32) : 0
    out.push({ key: k, label: reg(k), size: s, center: { x, y: 0, z: 0 }, yaw: temIstmo || lobos.length > 1 ? -sign * 0.32 : 0 })
  }
  return out
}

/** Altura do nódulo no lobo (−1 polo inferior … +1 polo superior), pela localização escrita. */
function heightFromText(local: string): number | null {
  const s = local.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (/polo superior/.test(s)) return 0.62
  if (/polo inferior/.test(s)) return -0.62
  if (/superior/.test(s)) return 0.45
  if (/inferior/.test(s)) return -0.45
  if (/medio|central|meio/.test(s)) return 0
  return null
}

function depthFromText(local: string): number {
  const s = local.toLowerCase()
  if (/anterior/.test(s)) return 0.3
  if (/posterior/.test(s)) return -0.3
  return 0
}

function sideFromText(local: string, key: TireoideRegiao): number {
  const s = local.toLowerCase()
  const lateralSign = key === 'direito' ? -1 : key === 'esquerdo' ? 1 : 0
  if (/lateral/.test(s)) return 0.3 * lateralSign
  if (/medial/.test(s)) return -0.3 * lateralSign
  if (key === 'istmo' && /direit/.test(s)) return -0.35
  if (key === 'istmo' && /esquerd/.test(s)) return 0.35
  return 0
}

interface NodulePlace {
  index: number
  nodulo: Nodulo
  region: RegionLayout
  /** Centro e semi-eixos no referencial do grupo da região, em mm. */
  center: THREE.Vector3
  halves: THREE.Vector3
}

function placeNodules(d: TireoideData, regions: RegionLayout[]): NodulePlace[] {
  const out: NodulePlace[] = []
  for (const r of regions) {
    const nods = d.nodulos.map((n, index) => ({ n, index })).filter((x) => x.n.regiao === r.key)
    const semLocal = nods.filter((x) => heightFromText(x.n.local) === null)
    for (const { n, index } of nods) {
      const a = cmToMm(n.med1) ?? Math.min(12, r.size.y * 0.4)
      const b = cmToMm(n.med2) ?? a * 0.8
      const c = Math.min(b, r.size.z * 0.75)
      // No lobo a maior medida corre na vertical; no istmo, na transversal.
      const halves = r.key === 'istmo' ? new THREE.Vector3(a / 2, Math.min(b, r.size.y * 0.85) / 2, c / 2) : new THREE.Vector3(Math.min(b, r.size.x * 0.9) / 2, a / 2, c / 2)
      let h = heightFromText(n.local)
      if (h === null) {
        // Sem localização, os nódulos da região se espalham na vertical.
        const k = semLocal.findIndex((x) => x.index === index)
        h = semLocal.length > 1 ? 0.5 - (k / (semLocal.length - 1)) : 0
      }
      const hy = r.size.y / 2
      const hx = r.size.x / 2
      const hz = r.size.z / 2
      let cx = r.key === 'istmo' ? sideFromText(n.local, r.key) * 2 * hx : sideFromText(n.local, r.key) * hx
      let cy = r.key === 'istmo' ? 0 : h * hy
      let cz = depthFromText(n.local) * hz
      cx = THREE.MathUtils.clamp(cx, -Math.max(0, hx - halves.x), Math.max(0, hx - halves.x))
      cy = THREE.MathUtils.clamp(cy, -Math.max(0, hy - halves.y), Math.max(0, hy - halves.y))
      cz = THREE.MathUtils.clamp(cz, -Math.max(0, hz - halves.z), Math.max(0, hz - halves.z))
      out.push({ index, nodulo: n, region: r, center: new THREE.Vector3(cx, cy, cz), halves })
    }
  }
  return out.sort((p, q) => p.index - q.index)
}

function textSprite(text: string, color: string, scale = 1, outline?: string): THREE.Sprite | null {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.font = `${outline ? 700 : 600} ${outline ? 40 : 34}px Inter, system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (outline) {
    ctx.lineWidth = 7
    ctx.lineJoin = 'round'
    ctx.strokeStyle = outline
    ctx.strokeText(text, 128, 32)
  }
  ctx.fillStyle = color
  ctx.fillText(text, 128, 32)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }))
  sprite.scale.set(1.6 * scale, 0.4 * scale, 1)
  sprite.renderOrder = 10
  return sprite
}

/** Pinta cada vértice pela face: anterior (normal para +z), posterior, e uma faixa de transição. */
function paintFaces(g: THREE.BufferGeometry, front: THREE.Color, back: THREE.Color) {
  const nor = g.getAttribute('normal')
  const colors = new Float32Array(nor.count * 3)
  const c = new THREE.Color()
  for (let i = 0; i < nor.count; i++) {
    const t = THREE.MathUtils.smoothstep(nor.getZ(i), -0.12, 0.12)
    c.copy(back).lerp(front, t)
    colors.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
}

/** Lobo: esfera afilada no polo superior e arredondada no inferior. */
function lobeGeometry(s: Box3mm): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 48, 32)
  const pos = g.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    const k = 1 - 0.38 * Math.max(0, y) ** 1.5
    pos.setXYZ(i, pos.getX(i) * k * (s.x / 2), y * (s.y / 2), pos.getZ(i) * k * (s.z / 2))
  }
  g.computeVertexNormals()
  return g
}

function istmoGeometry(s: Box3mm): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 40, 24)
  g.scale(s.x / 2, s.y / 2, s.z / 2)
  g.computeVertexNormals()
  return g
}

interface Build {
  root: THREE.Group
  shellMaterials: THREE.MeshStandardMaterial[]
  nodules: { index: number; mesh: THREE.Mesh }[]
  disposables: { dispose: () => void }[]
}

function buildScene(d: TireoideData, theme: Theme): Build {
  const regions = layout(d)
  const places = placeNodules(d, regions)
  const disposables: Build['disposables'] = []

  // Escala: a peça inteira cabe em ~3,7 unidades, com folga para os rótulos.
  let minX = Infinity
  let maxX = -Infinity
  let maxY = 0
  for (const r of regions) {
    minX = Math.min(minX, r.center.x - r.size.x / 2)
    maxX = Math.max(maxX, r.center.x + r.size.x / 2)
    maxY = Math.max(maxY, r.size.y)
  }
  const S = 3.7 / Math.max(maxX - minX, maxY, 1)

  const inkA = inkFromText(d.tintaAnterior)
  const inkP = inkFromText(d.tintaPosterior)
  const front = new THREE.Color(inkA === 'none' ? TISSUE_HEX : INK_HEX[inkA])
  const back = new THREE.Color(inkP === 'none' ? TISSUE_HEX : INK_HEX[inkP])

  const root = new THREE.Group()
  root.scale.set(S, S, S)
  const groups = new Map<TireoideRegiao, THREE.Group>()
  const shellMaterials: THREE.MeshStandardMaterial[] = []
  const labelColor = theme === 'dark' ? '#cbd5e1' : '#475569'
  const labels: THREE.Sprite[] = []

  for (const r of regions) {
    const group = new THREE.Group()
    group.position.set(r.center.x, r.center.y, r.center.z)
    group.rotation.y = r.yaw
    const g = r.key === 'istmo' ? istmoGeometry(r.size) : lobeGeometry(r.size)
    // As normais vão girar com o grupo: pinta com o giro já aplicado.
    const turned = g.clone().applyMatrix4(new THREE.Matrix4().makeRotationY(r.yaw))
    paintFaces(turned, front, back)
    g.setAttribute('color', turned.getAttribute('color'))
    turned.dispose()
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(g, m)
    mesh.renderOrder = 2
    group.add(mesh)
    root.add(group)
    groups.set(r.key, group)
    shellMaterials.push(m)
    disposables.push(g, m)

    const s = textSprite(r.label, labelColor, 0.85)
    if (s) {
      s.position.set(r.center.x, r.key === 'istmo' ? r.center.y - r.size.y / 2 - 4 : -r.size.y / 2 - 4, r.center.z)
      s.scale.divideScalar(S)
      labels.push(s)
    }
  }

  const nodules: Build['nodules'] = []
  for (const p of places) {
    const g = new THREE.SphereGeometry(1, 32, 20)
    g.scale(Math.max(0.5, p.halves.x), Math.max(0.5, p.halves.y), Math.max(0.5, p.halves.z))
    const m = new THREE.MeshStandardMaterial({ color: NODULE_HEX, emissive: lesionColor(p.index), emissiveIntensity: 0.25, roughness: 0.55 })
    const mesh = new THREE.Mesh(g, m)
    mesh.position.copy(p.center)
    mesh.renderOrder = 1
    mesh.userData = { noduleIndex: p.index }
    groups.get(p.region.key)?.add(mesh)
    nodules.push({ index: p.index, mesh })
    disposables.push(g, m)

    const s = textSprite(String(p.index + 1), lesionColor(p.index), 0.9, '#ffffff')
    if (s) {
      const w = p.center.clone().add(new THREE.Vector3(0, 0, p.halves.z + 3)).applyEuler(new THREE.Euler(0, p.region.yaw, 0))
      s.position.set(w.x + p.region.center.x, w.y + p.region.center.y, w.z + p.region.center.z)
      s.scale.divideScalar(S)
      labels.push(s)
    }
  }

  const top = textSprite('Superior', labelColor, 0.75)
  if (top) {
    top.position.set(0, maxY / 2 + 6, 0)
    top.scale.divideScalar(S)
    labels.push(top)
  }
  for (const s of labels) {
    root.add(s)
    disposables.push(s.material.map as THREE.Texture, s.material)
  }

  // Centraliza a peça na origem.
  root.position.set((-(minX + maxX) / 2) * S, 0, 0)
  return { root, shellMaterials, nodules, disposables }
}

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}

/** Só o que muda o desenho: as características do nódulo ficam de fora. */
const structuralKey = (d: TireoideData) =>
  JSON.stringify([d.resseccao, d.ladoParcial, d.istmoParcial, d.lobos, d.tintaAnterior, d.tintaPosterior, d.nodulos.map((n) => [n.regiao, n.local, n.med1, n.med2])])

interface ThyroidModelProps {
  data: TireoideData
  theme: Theme
  className?: string
  heightClass?: string
}

export default function ThyroidModel({ data, theme, className, heightClass = 'h-[18rem] sm:h-[22rem]' }: ThyroidModelProps) {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<{ build: Build; controls: OrbitControls } | null>(null)
  const [failed, setFailed] = useState(false)
  const [hover, setHover] = useState<number | null>(null)
  const [translucent, setTranslucent] = useState(true)
  const key = useDebounced(structuralKey(data), 250)
  const dataRef = useRef(data)
  dataRef.current = data

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      setFailed(true)
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    container.appendChild(renderer.domElement)
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.touchAction = 'none'

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100)
    camera.position.set(1.4, 1.1, 7.6)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.enablePan = false
    controls.minDistance = 3
    controls.maxDistance = 20
    controls.target.set(0, 0, 0)
    controls.saveState()

    scene.add(new THREE.HemisphereLight(0xffffff, theme === 'dark' ? 0x2a3444 : 0x8a94a6, 1.1))
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.3)
    keyLight.position.set(3, 5, 6)
    scene.add(keyLight)
    const fill = new THREE.DirectionalLight(0xffffff, 0.55)
    fill.position.set(-4, -2, -4)
    scene.add(fill)

    const build = buildScene(dataRef.current, theme)
    scene.add(build.root)
    sceneRef.current = { build, controls }

    const resize = () => {
      const w = container.clientWidth
      const h = container.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(container)

    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const meshes = build.nodules.map((n) => n.mesh)
    const onMove = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      ndc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const hit = ray.intersectObjects(meshes, false)[0]
      setHover(hit ? (hit.object.userData as { noduleIndex: number }).noduleIndex : null)
    }
    const onLeave = () => setHover(null)
    renderer.domElement.addEventListener('pointermove', onMove)
    renderer.domElement.addEventListener('pointerleave', onLeave)

    let frame = 0
    const loop = () => {
      controls.update()
      renderer.render(scene, camera)
      frame = requestAnimationFrame(loop)
    }
    loop()

    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      renderer.domElement.removeEventListener('pointermove', onMove)
      renderer.domElement.removeEventListener('pointerleave', onLeave)
      controls.dispose()
      for (const d of build.disposables) d.dispose()
      renderer.forceContextLoss()
      renderer.dispose()
      renderer.domElement.remove()
      sceneRef.current = null
    }
  }, [key, theme])

  useEffect(() => {
    const s = sceneRef.current
    if (!s) return
    for (const m of s.build.shellMaterials) {
      m.opacity = translucent ? 0.45 : 1
      m.transparent = translucent
      m.depthWrite = !translucent
      m.needsUpdate = true
    }
  }, [translucent, key])

  const hoverText = useMemo(() => {
    if (hover === null) return null
    const n = data.nodulos[hover]
    if (!n) return null
    const med = [n.med1, n.med2].map((v) => v.trim() || '_').join(' × ')
    const onde = [n.local.trim(), reg(n.regiao).toLowerCase()].filter(Boolean).join(' do ')
    return `Nódulo ${hover + 1} · ${onde} · ${med} cm`
  }, [hover, data.nodulos])

  const inkChip = (label: string, text: string) => {
    const ink = inkFromText(text)
    return (
      <span className="inline-flex items-center gap-1">
        <span className="inline-block size-2.5 rounded-full border border-line" style={{ background: ink === 'none' ? TISSUE_HEX : INK_HEX[ink] }} />
        {label}
      </span>
    )
  }

  return (
    <div className={cn('relative', className)}>
      <div ref={containerRef} className={cn(heightClass, 'w-full overflow-hidden rounded-md border border-line bg-surface')} />
      {failed && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-ink-muted">{t('frozen.mask.webgl')}</p>}
      <div className="pointer-events-none absolute top-2 left-2 max-w-[70%] rounded-md border border-line bg-elevated/90 px-2.5 py-1.5 text-xs text-ink shadow-subtle backdrop-blur-sm">
        {hoverText ? <span className="tabular">{hoverText}</span> : <span className="text-ink-faint">{t('frozen.mask.hint3dTireoide')}</span>}
      </div>
      <div className="absolute top-2 right-2 flex gap-1">
        <Button type="button" size="sm" variant="ghost" onClick={() => setTranslucent((v) => !v)} title={t('breast.map.translucent')}>
          {translucent ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => sceneRef.current?.controls.reset()}>
          <RotateCcw className="size-4" aria-hidden />
          {t('breast.map.resetView')}
        </Button>
      </div>
      <div className="pointer-events-none absolute bottom-2 left-2 flex flex-wrap gap-x-3 gap-y-1 text-[0.65rem] text-ink-faint">
        {inkChip('Face anterior', data.tintaAnterior)}
        {inkChip('Face posterior', data.tintaPosterior)}
      </div>
    </div>
  )
}
