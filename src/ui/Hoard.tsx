import { useEffect, useRef, useState } from 'react'
import { C, random } from '../game/data'
import { collectIdle, idleLoot } from '../game/account'
import { sound } from '../game/audio'
import { Icon, Modal, art, useGame } from './common'

const width = 700,
  height = 500,
  floor = 408
// Treasures join the heap as the hours pass: hour, image, x and depth on the unit disc, size, turn.
const finds: [number, string, number, number, number, number][] = [
  [0.5, art.materials[4], -0.42, 0.55, 44, -0.2],
  [1, art.icons[13], 0.38, 0.5, 48, 0.2],
  [2, art.items[8], -0.46, 0.18, 88, -0.2],
  [3, art.icons[14], 0.42, -0.1, 128, 0.05],
  [4, art.items[0], -0.5, -0.12, 150, -0.62],
  [5, art.materials[4], 0.12, 0.78, 46, 0.4],
  [6, art.items[6], -0.1, 0.62, 82, 0.1],
  [8, art.icons[14], -0.08, -0.36, 158, -0.04],
  [10, art.items[2], -0.7, 0.3, 92, -0.2],
  [12, art.items[11], 0.24, -0.4, 170, 0.12],
  [14, art.items[1], 0.72, -0.12, 118, 0.22],
  [16, art.materials[2], -0.32, 0.42, 58, 0.2],
  [18, art.icons[13], 0.16, 0.36, 64, -0.3],
  [20, art.items[7], 0.55, 0.62, 58, 0.1],
  [22, art.items[9], -0.42, -0.4, 190, -0.2],
  [24, art.items[8], 0.62, 0.3, 92, 0.18],
]
const sources = [...new Set([art.icons[11], ...finds.map((x) => x[1])])]

function paint(c: CanvasRenderingContext2D, images: Map<string, HTMLImageElement>, hours: number) {
  c.clearRect(0, 0, width, height)
  if (!hours) return
  const share = Math.min(1, hours / C.idle.hours),
    radius = 36 + 274 * share ** 0.46,
    peak = radius * 0.86 * share ** 0.16,
    depth = radius * 0.24
  const rise = (r: number) => peak * Math.max(0, 1 - r ** 1.25)
  const middle = width / 2
  c.fillStyle = '#160d1a'
  c.filter = 'blur(9px)'
  c.globalAlpha = 0.6
  c.beginPath()
  c.ellipse(middle, floor + 5, radius * 1.12, depth * 1.3 + 7, 0, 0, Math.PI * 2)
  c.fill()
  c.filter = 'none'
  c.globalAlpha = 1
  // A dark gold core keeps the background from showing between coins.
  const core = c.createLinearGradient(0, floor - peak, 0, floor + depth)
  core.addColorStop(0, '#b87a1f')
  core.addColorStop(1, '#5a3110')
  c.fillStyle = core
  c.beginPath()
  for (let i = -20; i <= 20; i++)
    c.lineTo(middle + (i / 20) * radius * 0.96, floor - rise(Math.abs(i / 20)) * 0.93)
  c.ellipse(middle, floor, radius * 0.96, depth * 0.9, 0, 0, Math.PI)
  c.fill()

  const rng = random(4711)
  const pieces: { x: number; z: number; draw: () => void }[] = []
  // Five shades of the coin, from the shadowed side to the lit side.
  const shades = [-0.42, -0.22, 0, 0.12, 0.26].map((light) => {
    const surface = document.createElement('canvas')
    surface.width = surface.height = 80
    const s = surface.getContext('2d')!
    s.drawImage(images.get(art.icons[11])!, 0, 0, 80, 80)
    s.globalCompositeOperation = 'source-atop'
    s.globalAlpha = Math.abs(light)
    s.fillStyle = light < 0 ? '#3b1505' : '#fff3a6'
    s.fillRect(0, 0, 80, 80)
    return surface
  })
  const step = 15 / radius
  for (let z = -1; z <= 1.04; z += step * 0.8) {
    for (let x = -1.04; x <= 1.04; x += step) {
      const px = x + (rng() - 0.5) * step * 1.3,
        pz = z + (rng() - 0.5) * step * 0.8
      const turn = rng() * Math.PI * 2,
        flat = 0.48 + rng() * 0.3,
        tilt = (rng() - 0.5) * 0.7,
        size = 25 + rng() * 9,
        glow = rng()
      const r = Math.hypot(px, pz)
      if (r > 1.04) continue
      pieces.push({
        x: px,
        z: pz,
        draw() {
          c.save()
          c.translate(middle + px * radius, floor + pz * depth - rise(r))
          c.rotate(tilt + px * 0.5)
          c.scale(1, flat)
          c.rotate(turn)
          // Light falls from the upper right.
          const light = Math.floor(glow * 3.4 + 1 + px * 1.1 - r * 0.5)
          c.drawImage(shades[Math.max(0, Math.min(4, light))], -size / 2, -size / 2, size, size)
          c.restore()
        },
      })
    }
  }
  for (const [hour, url, x, z, size, turn] of finds) {
    if (hours < hour) continue
    const img = images.get(url)!
    pieces.push({
      x,
      z,
      draw() {
        const r = Math.hypot(x, z),
          h = (size * img.height) / img.width
        c.save()
        c.translate(middle + x * radius, floor + z * depth - rise(r))
        c.rotate(turn)
        c.shadowColor = '#2a1206b0'
        c.shadowBlur = 8
        c.shadowOffsetY = 3
        // Sink the base. Coins in front are painted later and bury it.
        c.drawImage(img, -size / 2, -h * 0.8, size, h)
        c.restore()
      },
    })
  }
  for (const piece of pieces.sort((a, b) => a.z - b.z)) piece.draw()
}

export function Hoard() {
  const { a, t, fmt, update, toast } = useGame()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [images, load] = useState<Map<string, HTMLImageElement>>()
  const [open, show] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => {
    let live = true
    const timer = setInterval(() => tick((n) => n + 1), 15000)
    Promise.all(
      sources.map(async (src) => {
        const img = new Image()
        img.src = src
        await img.decode()
        return [src, img] as const
      }),
    ).then(
      (entries) => live && load(new Map(entries)),
      (error) => console.error(error),
    )
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [])
  const loot = idleLoot(a)
  const { minutes, full } = loot
  useEffect(() => {
    const c = canvas.current?.getContext('2d')
    if (!c || !images) return
    c.setTransform(2, 0, 0, 2, 0, 0)
    paint(c, images, minutes / 60)
  }, [images, minutes])
  const hours = Math.floor(minutes / 60)
  const time = (hours ? hours + t('h ', ' ชม. ') : '') + (minutes % 60) + t('m', ' นาที')
  const rewards: [React.ReactNode, number, string][] = [
    [<Icon n={11} size={54} />, loot.gold, t('gold')],
    [<Icon n={13} size={54} />, loot.crystal, t('crystals')],
    ...loot.goods.map(([item, n]): [React.ReactNode, number, string] => [
      <Icon material n={C.goods[item].icon} size={54} />,
      n,
      t(C.goods[item].name, C.goods[item].thai),
    ]),
  ]
  return (
    <>
      <button
        className={'hoard' + (full ? ' full-hoard' : '')}
        aria-label={t('Idle treasure', 'สมบัติสะสม')}
        onClick={() => show(true)}
      >
        <canvas ref={canvas} width={width * 2} height={height * 2} />
        {minutes >= 60 && [0, 1, 2, 3, 4].map((i) => <i className="twinkle" key={i} />)}
        <span className="hoard-label">
          <b>{full ? t('Treasure is full', 'สมบัติเต็มแล้ว') : t('Idle treasure', 'สมบัติสะสม')}</b>
          <small>
            {time} / {C.idle.hours} {t('h', 'ชม.')}
          </small>
        </span>
      </button>
      {open && (
        <Modal title={t('Idle treasure', 'สมบัติสะสม')} close={() => show(false)}>
          <p>
            {t(
              'Your company gathers treasure while you are away. Later stages pay more.',
              'ทีมของคุณเก็บสมบัติให้ตลอดเวลาแม้ปิดเกม ยิ่งผ่านด่านไกล ยิ่งได้มาก',
            )}
          </p>
          <div className="hoard-time">
            <b>
              {time} / {C.idle.hours} {t('h', 'ชม.')}
            </b>
            <div className="meter">
              <i style={{ width: (minutes / C.idle.hours / 60) * 100 + '%' }} />
            </div>
          </div>
          <div className="hoard-loot">
            {rewards.map(([icon, n, label]) => (
              <div key={label} title={label} className={n ? '' : 'none'}>
                {icon}
                <b>{fmt(n)}</b>
                <small>{label}</small>
              </div>
            ))}
          </div>
          <button
            className="btn gold"
            disabled={!loot.gold}
            onClick={() => {
              if (!update(collectIdle, 'Idle treasure')) return
              sound('reward')
              toast(t('Treasure collected', 'เก็บสมบัติแล้ว') + ' · +' + fmt(loot.gold) + ' ' + t('gold'))
              show(false)
            }}
          >
            {t('Collect all', 'เก็บทั้งหมด')}
          </button>
        </Modal>
      )}
    </>
  )
}
