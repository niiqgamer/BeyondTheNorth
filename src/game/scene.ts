import { signatureSlot } from './combat'
import { type Battle, type Unit, type Action } from './battle'
import { J, S, E, maps } from './data'
import { art } from './assets'
import { sound } from './audio'
import type { Application, Sprite, Texture } from 'pixi.js'

// Ground contact points. Both painted floors start above y 610 and the unit cards start below y 770.
// The two front slots lead, the middle slot fills the gap and the back pair mirrors the front.
const allied = [
  [520, 626],
  [652, 738],
  [396, 684],
  [158, 628],
  [258, 742],
]
const foes = [
  [1086, 628],
  [962, 740],
  [1236, 686],
  [1442, 630],
  [1356, 744],
]
const colors = ['#ff9e59', '#7ee6ff', '#a7e277', '#84ffce', '#fbd868', '#fff5bb', '#dc9aff', '#b7aeff']
const ease = (v: number) => v * v * (3 - 2 * v)
// Units shrink as they step away from the viewer.
const depth = (y: number) => 0.9 + ((y - 625) / 115) * 0.13
const size = (u: Unit) => (u.boss ? 520 : u.enemy ? 292 : u.art === 9 ? 318 : 290)
export function position(u: Unit) {
  const [x, y] = u.boss ? [1322, 664] : (u.enemy ? foes : allied)[u.slot]
  const [, bottom, , top] = art.sprites[u.art].stand
  return { x, y, height: (size(u) * depth(y) * (bottom - top)) / 100 }
}
type Frame = {
  id: number
  url: string
  x: number
  y: number
  /* Floor line under the unit. y rises above it during a leap. */
  ground: number
  height: number
  stretch: number
  foot: number[]
  alpha: number
  angle: number
  flash: boolean
}
type Sheet = {
  img: HTMLImageElement | HTMLCanvasElement
  shade: HTMLCanvasElement
  texture?: Texture
  shadeTexture?: Texture
}
// A small blurred silhouette. The browser smooths it further when it is stretched over the floor.
function silhouette(img: Sheet['img']) {
  const shade = document.createElement('canvas')
  shade.width = Math.round(img.width / 5)
  shade.height = Math.round(img.height / 5)
  const c = shade.getContext('2d')!
  c.filter = 'blur(3px)'
  c.drawImage(img, 0, 0, shade.width, shade.height)
  c.filter = 'none'
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = '#0c0a18'
  c.fillRect(0, 0, shade.width, shade.height)
  return shade
}
const castLength = 0.3
const castAlpha = 0.55
export class Scene {
  private bank = new Map<string, Sheet>()
  private app?: Application
  private sprites: Sprite[] = []
  private casts: Sprite[] = []
  private lean: number
  private stretch = 1
  private shadows: HTMLElement[]
  private cursor = 0
  private dead = false
  private ctx: CanvasRenderingContext2D
  private fallback?: CanvasRenderingContext2D
  private moves = new Map<number, Action>()
  private impacts = new Map<number, Action>()
  private vfx: Action[] = []
  constructor(
    private canvas: HTMLCanvasElement,
    private overlay: HTMLCanvasElement,
    private b: Battle,
    private low: boolean,
    private shake: boolean,
    private th: boolean,
  ) {
    this.shadows = Array.from(canvas.parentElement!.querySelectorAll<HTMLElement>('.shadow'))
    this.ctx = overlay.getContext('2d')!
    // Sunlight enters the forest from the left, moonlight enters the abbey from the right.
    this.lean = maps[b.run.stage].env === 'forest' ? 0.24 : -0.24
  }
  async init() {
    const stage = maps[this.b.run.stage]
    const urls = new Set(
      [...this.b.units.map((u) => u.art), ...stage.waves.flat().map((i) => E[i].art)]
        .flatMap((i) => [art.sprites[i].body, art.sprites[i].attack])
        .filter((s): s is string => !!s),
    )
    await Promise.all(
      [...urls].map(async (url) => {
        const img = new Image()
        img.src = url
        await img.decode()
        const dyed = this.b.units.find(
          (u) => u.dye && (art.sprites[u.art].body === url || art.sprites[u.art].attack === url),
        )
        if (dyed) {
          const surface = document.createElement('canvas')
          surface.width = img.width
          surface.height = img.height
          const c = surface.getContext('2d')!
          c.filter = 'hue-rotate(' + dyed.dye + 'deg)'
          c.drawImage(img, 0, 0)
          this.bank.set(url, { img: surface, shade: silhouette(surface) })
        } else this.bank.set(url, { img, shade: silhouette(img) })
      }),
    )
    if (this.dead) return
    // Local file images can be drawn on Canvas but browsers restrict WebGL texture uploads.
    const webgl = location.protocol !== 'file:' && document.createElement('canvas').getContext('webgl2')
    if (webgl) {
      webgl.getExtension('WEBGL_lose_context')?.loseContext()
      const { Application, Sprite, Texture } = await import('pixi.js')
      if (this.dead) return
      const app = new Application()
      await app.init({
        canvas: this.canvas,
        width: 1600,
        height: 900,
        backgroundAlpha: 0,
        preference: 'webgl',
        autoStart: false,
        antialias: !this.low,
      })
      if (this.dead) {
        app.destroy(false, true)
        return
      }
      this.app = app
      for (const sheet of this.bank.values()) {
        sheet.texture = Texture.from(sheet.img, true)
        sheet.shadeTexture = Texture.from(sheet.shade, true)
      }
      // Every cast shadow lies on the floor, beneath all of the units.
      for (const layer of [this.casts, this.sprites]) {
        for (let i = 0; i < 10; i++) layer.push(app.stage.addChild(new Sprite()))
      }
    } else this.fallback = this.canvas.getContext('2d')!
  }
  destroy() {
    this.dead = true
    this.app?.destroy(false, { children: true })
    for (const s of this.bank.values()) {
      s.texture?.destroy(true)
      s.shadeTexture?.destroy(true)
    }
    this.bank.clear()
  }
  private frame(u: Unit, t: number): Frame {
    let { x, y: ground } = position(u)
    let angle = 0,
      lift = 0,
      stretch = 1,
      alpha = 1,
      attack = false
    const m = this.moves.get(u.id),
      hit = this.impacts.get(u.id),
      age = hit ? t - hit.tick : 100
    const dir = u.enemy ? -1 : 1
    if (m && t < m.tick + m.n + 7) {
      const target = this.b.units[m.to]
      const p = (t - m.tick) / m.n
      const dest = target && position(target)
      const melee = !J[u.job].ranged && dest && target.enemy !== u.enemy
      const release =
        p < 0.35
          ? -0.07 * Math.sin((p / 0.35) * Math.PI)
          : p < 0.92
            ? ease((p - 0.35) / 0.57)
            : 1 - ease(Math.min(1, Math.max(0, (t - m.tick - m.n - 1) / 6)))
      if (melee && dest) {
        x += (dest.x - x - dir * (u.boss || target.boss ? 265 : 178)) * release
        ground += (dest.y - ground + 6) * release
        lift = Math.sin(Math.max(0, release) * Math.PI) * 18
      } else x += dir * release * 28
      attack = p > 0.38 && t < m.tick + m.n + 4
      if (u.enemy) angle = dir * release * 0.12
    } else if (u.hp) stretch += Math.sin(t * 0.12 + u.slot * 3) * 0.008 // Breathe with both feet planted.
    if (age < 5) {
      x -= dir * 14 * Math.sin(age * 0.63)
      angle -= dir * 0.085 * Math.sin(age * 0.63)
    }
    if (!u.hp) {
      alpha = Math.max(0, 1 - age / 9)
      angle = -dir * age * 0.105
    }
    if (u.state === 'CC_LOCKED') angle = -dir * 0.1
    const a = art.sprites[u.art]
    const lunge = attack && a.attack && a.lunge
    return {
      id: u.id,
      url: lunge ? a.attack! : a.body,
      x,
      y: ground - lift,
      ground,
      height: size(u) * depth(ground) * (attack && !u.enemy ? 0.84 : 1),
      stretch,
      foot: lunge || a.stand,
      angle,
      alpha,
      flash: age < 2,
    }
  }
  private paint(frames: Frame[]) {
    if (this.app) {
      for (const [i, sprite] of this.sprites.entries()) {
        const f = frames[i],
          cast = this.casts[i]
        sprite.visible = cast.visible = !!f
        if (!f) continue
        const sheet = this.bank.get(f.url)!
        const [footX, footY] = f.foot
        cast.texture = sheet.shadeTexture!
        cast.anchor.set(footX / 100, footY / 100)
        cast.position.set(f.x, f.ground)
        const unit = f.height / cast.texture.height
        cast.scale.set(unit / this.stretch, -unit * Math.hypot(castLength, this.lean))
        cast.skew.x = Math.atan2(this.lean, castLength)
        cast.alpha = f.alpha * castAlpha
        sprite.texture = sheet.texture!
        sprite.anchor.set(footX / 100, footY / 100)
        sprite.position.set(f.x, f.y)
        const scale = f.height / sprite.texture.height
        sprite.scale.set(scale / this.stretch, scale * f.stretch)
        sprite.rotation = f.angle
        sprite.alpha = f.alpha
        sprite.tint = f.flash ? 0xff947d : 0xffffff
      }
      this.app.render()
    } else if (this.fallback) {
      const c = this.fallback
      c.clearRect(0, 0, 1600, 900)
      for (const cast of [true, false]) {
        for (const f of frames) {
          const { img, shade } = this.bank.get(f.url)!
          const w = (f.height * img.width) / img.height / this.stretch
          c.save()
          c.translate(f.x, cast ? f.ground : f.y)
          if (cast) c.transform(1, 0, -this.lean, -castLength, 0, 0)
          else {
            c.rotate(f.angle)
            c.scale(1, f.stretch)
          }
          c.globalAlpha = f.alpha * (cast ? castAlpha : 1)
          c.drawImage(
            cast ? shade : img,
            (-w * f.foot[0]) / 100,
            (-f.height * f.foot[1]) / 100,
            w,
            f.height,
          )
          c.restore()
        }
      }
    }
  }
  draw(t: number) {
    const b = this.b,
      c = this.ctx
    let quake = 0
    // The 16:9 plane fills wider and narrower screens. Undo that stretch for the units.
    this.stretch = (this.canvas.clientWidth / this.canvas.clientHeight) * (9 / 16) || 1
    for (; this.cursor < b.events.length; this.cursor++) {
      const e = b.events[this.cursor]
      if (e.type === 'wave') {
        this.moves.clear()
        this.impacts.clear()
        this.vfx = []
        continue
      }
      if (e.type === 'swing') this.moves.set(e.from, e)
      if (['hit', 'crit', 'dot'].includes(e.type)) {
        this.impacts.set(e.to, e)
        if (e.type !== 'dot' && b.units[e.from])
          sound(J[b.units[e.from].job].ranged ? 'spell' : 'impact')
      }
      this.vfx.push(e)
    }
    // Hold the survivors in formation while the results are visible.
    if (b.result) {
      this.moves.clear()
      this.impacts.clear()
      this.vfx = []
    }
    // Discard cancelled windups even when multiple simulation ticks ran between draws.
    for (const [id, move] of this.moves) {
      if (t < move.tick + move.n && b.units[id]?.pending?.started !== move.tick) this.moves.delete(id)
    }
    this.vfx = this.vfx
      .filter((e) => t - e.tick < 24 && (e.type !== 'swing' || this.moves.get(e.from) === e))
      .slice(-60)
    const actors = b.units
      .map((u) => this.frame(u, t))
      .filter((f) => f.alpha > 0)
      .sort((a, b) => a.ground - b.ground)
    for (const [i, shadow] of this.shadows.entries()) {
      const f = actors[i]
      shadow.style.opacity = String(f?.alpha ?? 0)
      if (!f) continue
      shadow.style.left = f.x / 16 + '%'
      shadow.style.top = f.ground / 9 + '%'
      const { width, height } = this.bank.get(f.url)!.img
      const spread = Math.max(120, ((f.height * width) / height) * (f.foot[2] / 100) * 1.35)
      shadow.style.width = spread / 16 / this.stretch + '%'
      shadow.style.height = (spread * 0.24) / 9 + '%'
    }
    this.paint(actors)
    c.clearRect(0, 0, 1600, 900)
    if (b.result) return
    for (const { id, x, y } of actors) {
      const u = b.units[id]
      if (!u.hp) continue
      const { height } = position(u)
      if (u.shield > 0) {
        c.strokeStyle = '#8be4ff'
        c.lineWidth = 2
        c.beginPath()
        c.ellipse(x, y - height * 0.47, height * 0.38, height * 0.52, 0, 0, Math.PI * 2)
        c.stroke()
      }
      if (u.effects.summon) {
        c.fillStyle = '#a8faff'
        c.beginPath()
        c.arc(x + 75, y - height * 0.9 + Math.sin(t * 0.22) * 16, 12, 0, Math.PI * 2)
        c.fill()
      }
    }
    for (const e of this.vfx) {
      const u = b.units[e.from],
        v = b.units[e.to]
      if (!u || !v) continue
      const start = position(u),
        end = position(v),
        age = t - e.tick
      const color = colors[u.element]
      const x = end.x,
        y = end.y - end.height * 0.6
      c.save()
      if (e.type === 'swing') {
        const p = age / e.n
        if (e.slot >= 0 && p < 1) {
          c.strokeStyle = color
          c.lineWidth = 4
          c.beginPath()
          c.ellipse(start.x, start.y, 95, 23, 0, 0, Math.PI * 2)
          c.stroke()
          const skill = S[J[u.job].skills[e.slot]]
          this.label(
            this.th ? skill.thai : skill.name,
            start.x,
            start.y - start.height - 51,
            color,
            e.slot === signatureSlot ? 34 : 22,
          )
          if (e.slot === signatureSlot && !this.low) {
            c.globalAlpha = 0.2 * (1 - p)
            c.fillStyle = color
            c.fillRect(0, 0, 1600, 900)
          }
        }
        if (J[u.job].ranged && p < 1 && p > 0.23 && !this.low) {
          const f = (p - 0.23) / 0.77
          const dx = x - start.x,
            dy = y - start.y + start.height * 0.65
          c.translate(
            start.x + dx * f,
            start.y - start.height * 0.65 + dy * f - 35 * Math.sin(f * Math.PI),
          )
          c.rotate(Math.atan2(dy, dx))
          c.fillStyle = '#fff'
          c.shadowColor = color
          c.shadowBlur = 17
          c.strokeStyle = color
          c.lineWidth = 6
          c.beginPath()
          c.ellipse(0, 0, 32, 7, 0, 0, Math.PI * 2)
          c.stroke()
          c.fill()
        }
      } else {
        const crit = e.type === 'crit',
          heal = e.type === 'heal',
          ward = e.type === 'absorb'
        const text =
          (
            {
              miss: this.th ? 'พลาด' : 'Miss',
              immune: this.th ? 'ต้าน' : 'Resist',
              revive: this.th ? 'ฟื้น' : 'Revive',
            } as Record<string, string>
          )[e.type] ?? (heal ? '+' : ward ? '◇ ' : '') + e.n + (crit ? '!' : '')
        const ink = heal
          ? '#9cffb6'
          : ward
            ? '#85e5ff'
            : crit
              ? '#ffdb5b'
              : e.type === 'dot'
                ? '#ef95ff'
                : v.enemy
                  ? '#fffbe8'
                  : '#ffb4a3'
        if (age < 6 && !this.low) {
          c.strokeStyle = heal ? ink : color
          c.lineWidth = 6 - age * 0.8
          c.shadowBlur = 8
          c.shadowColor = color
          if (!heal && !ward && e.n) {
            if (crit && this.shake) quake = 6 - age
            c.beginPath()
            c.arc(x - 40, y + 26, 79 + age * 6, -1.4 + age * 0.15, 0.52 + age * 0.18)
            c.stroke()
          }
          for (let k = 0; k < 9; k++) {
            const a = k * 2.4,
              r = age * 9 + k * 3
            c.beginPath()
            c.moveTo(x + r * Math.sin(a), y + r * Math.cos(a))
            c.lineTo(x + (r + 14) * Math.sin(a), y + (r + 14) * Math.cos(a))
            c.stroke()
          }
        }
        c.globalAlpha = Math.min(1, (24 - age) / 8)
        this.label(
          text,
          x + ((e.from % 3) - 1) * 49,
          y - 45 - age * 4.2 - (e.from % 2) * 31,
          ink,
          crit ? 47 : 34,
        )
      }
      c.restore()
    }
    this.overlay.parentElement!.style.translate = quake ? Math.sin(t * 5) * quake + 'px 0' : ''
  }
  private label(txt: string, x: number, y: number, color: string, size: number) {
    const c = this.ctx
    c.textAlign = 'center'
    c.font = 'bold ' + size + 'px Inter, Noto Sans Thai, sans-serif'
    c.lineWidth = 5
    c.strokeStyle = '#191322'
    c.lineJoin = 'round'
    c.strokeText(txt, x, y)
    c.fillStyle = color
    c.fillText(txt, x, y)
  }
}
