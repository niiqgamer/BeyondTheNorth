import { signatureSlot } from './combat'
import { type Battle, type Unit, type Action } from './battle'
import { J, S, E, maps } from './data'
import { art } from './assets'
import { sound } from './audio'
import type { Application, Sprite, Texture } from 'pixi.js'

const allied = [
  [487, 507],
  [570, 687],
  [315, 593],
  [116, 502],
  [164, 704],
]
const foes = [
  [1090, 554],
  [1286, 666],
  [1435, 508],
  [1000, 704],
  [1325, 568],
]
const colors = ['#ff9e59', '#7ee6ff', '#a7e277', '#84ffce', '#fbd868', '#fff5bb', '#dc9aff', '#b7aeff']
const ease = (v: number) => v * v * (3 - 2 * v)
export function position(u: Unit) {
  const [x, y] = u.boss ? [1130, 633] : (u.enemy ? foes : allied)[u.slot]
  const height = u.boss ? 410 : u.enemy ? 230 : u.art === 9 ? 275 : 247
  return { x, y, height }
}
type Frame = {
  id: number
  url: string
  x: number
  y: number
  height: number
  alpha: number
  angle: number
  flash: boolean
}
type Sheet = { img: HTMLImageElement | HTMLCanvasElement; texture?: Texture }
export class Scene {
  private bank = new Map<string, Sheet>()
  private app?: Application
  private sprites: Sprite[] = []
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
          this.bank.set(url, { img: surface })
        } else this.bank.set(url, { img })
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
      for (const sheet of this.bank.values()) sheet.texture = Texture.from(sheet.img, true)
      for (let i = 0; i < 10; i++) {
        const sprite = new Sprite()
        sprite.anchor.set(0.5, 1)
        this.sprites.push(sprite)
        app.stage.addChild(sprite)
      }
    } else this.fallback = this.canvas.getContext('2d')!
  }
  destroy() {
    this.dead = true
    this.app?.destroy(false, { children: true })
    for (const s of this.bank.values()) s.texture?.destroy(true)
    this.bank.clear()
  }
  private frame(u: Unit, t: number): Frame {
    let { x, y, height } = position(u)
    let angle = 0,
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
        x += (dest.x - x - dir * (u.boss ? 225 : 158)) * release
        y += (dest.y - y + 8) * release - Math.sin(Math.max(0, release) * Math.PI) * 32
      } else x += dir * release * 28
      attack = p > 0.38 && t < m.tick + m.n + 4
      if (attack && !u.enemy) height *= 0.84
      if (u.enemy) angle = dir * release * 0.12
    } else y += Math.sin(t * 0.12 + u.slot * 3) * 2.6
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
    return {
      id: u.id,
      url: attack && a.attack ? a.attack : a.body,
      x,
      y,
      height,
      angle,
      alpha,
      flash: age < 2,
    }
  }
  private paint(frames: Frame[]) {
    if (this.app) {
      for (const [i, sprite] of this.sprites.entries()) {
        const f = frames[i]
        sprite.visible = !!f
        if (!f) continue
        sprite.texture = this.bank.get(f.url)!.texture!
        sprite.position.set(f.x, f.y)
        sprite.scale.set(f.height / sprite.texture.height)
        sprite.rotation = f.angle
        sprite.alpha = f.alpha
        sprite.tint = f.flash ? 0xff947d : 0xffffff
      }
      this.app.render()
    } else if (this.fallback) {
      const c = this.fallback
      c.clearRect(0, 0, 1600, 900)
      for (const f of frames) {
        const img = this.bank.get(f.url)!.img
        const w = (f.height * img.width) / img.height
        c.save()
        c.translate(f.x, f.y)
        c.rotate(f.angle)
        c.globalAlpha = f.alpha
        c.drawImage(img, -w / 2, -f.height, w, f.height)
        c.restore()
      }
    }
  }
  draw(t: number) {
    const b = this.b,
      c = this.ctx
    let quake = 0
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
      .sort((a, b) => a.y - b.y)
    for (const [i, shadow] of this.shadows.entries()) {
      const f = actors[i]
      shadow.style.opacity = String(f?.alpha ?? 0)
      if (!f) continue
      shadow.style.left = f.x / 16 + '%'
      shadow.style.top = f.y / 9 + '%'
      shadow.style.scale = b.units[f.id].boss ? '1.65' : '1'
    }
    this.paint(actors)
    c.clearRect(0, 0, 1600, 900)
    if (b.result) return
    for (const { id, x, y, height } of actors) {
      const u = b.units[id]
      if (!u.hp) continue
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
