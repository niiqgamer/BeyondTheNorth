import { useState, useRef, useEffect } from 'react'
import { Pause, Play, Flag, ScrollText, RotateCcw, Crosshair } from 'lucide-react'
import { Battle, fps, towerStage, skillRatio, type RecordInput } from '../game/battle'
import { Scene, position } from '../game/scene'
import { settle, unlock } from '../game/account'
import { C, H, J, E, maps, S, gear } from '../game/data'
import { art, effectName, useGame, Icon, Portrait, Cost, Line, Particles, Modal } from './common'
import { Stars } from './Pages'
import { sound } from '../game/audio'

export default function Fight({
  run,
  replay,
  repeating,
}: {
  run: RecordInput
  replay: boolean
  repeating: boolean
}) {
  const { a, update, t, local, go, back, start, gearName } = useGame(),
    s = a.settings
  const [b] = useState(() => new Battle(run, replay, import.meta.env.DEV))
  const [ready, setReady] = useState(false),
    [error, fail] = useState(false)
  const [, refresh] = useState(0),
    [selected, select] = useState(b.mcId),
    [paused, pause] = useState(false),
    [log, show] = useState(false)
  const [ended, end] = useState(false),
    [loot, reward] = useState<ReturnType<typeof settle>>()
  const [repeat, setRepeat] = useState(repeating)
  const speed = useRef(s.speed),
    stopped = useRef(false)
  const canvas = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null)
  const stage = maps[run.stage],
    hero = b.units[selected],
    boss = b.units.find((u) => u.boss)
  const unitName = (u: typeof hero) =>
    u.enemy ? local(E.find((enemy) => enemy.art === u.art)!) : u.name
  const following = run.mode === 'tower' ? towerStage(a) : run.stage
  const retry = () => start(following, run.diff, run.mode)
  const enough = a.energy >= maps[following].cost
  useEffect(() => {
    stopped.current = paused
  }, [paused])
  useEffect(() => {
    let raf = 0,
      live = true,
      acc = 0,
      prev = 0
    const scene = new Scene(canvas.current!, overlay.current!, b, s.low, s.shake, s.th)
    function frame(now: number) {
      if (!live) return
      if (!document.hidden && !stopped.current) {
        acc += Math.min(250, prev ? now - prev : 0) * speed.current
        let change = false
        while (acc >= 1000 / fps && !b.result) {
          b.step()
          acc -= 1000 / fps
          change = true
        }
        if (change) refresh(b.tick)
        scene.draw(b.tick + Math.min(0.99, (acc * fps) / 1000))
        if (b.result) {
          if (!replay)
            update(
              (v) => {
                reward(settle(v, b.run, b.stars))
              },
              b.result === 'win' ? 'Victory' : 'Defeat',
            )
          sound(b.result === 'win' ? 'victory' : 'loss')
          end(true)
          return
        }
      }
      prev = now
      raf = requestAnimationFrame(frame)
    }
    scene
      .init()
      .then(() => {
        if (live) {
          setReady(true)
          raf = requestAnimationFrame(frame)
        }
      })
      .catch((e) => {
        console.error(e)
        fail(true)
      })
    const vis = () => {
      prev = 0
      if (document.hidden) {
        pause(true)
        setRepeat(false)
      }
    }
    document.addEventListener('visibilitychange', vis)
    return () => {
      live = false
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', vis)
      scene.destroy()
    }
  }, [])
  useEffect(() => {
    if (ended && repeat && loot && enough) {
      const id = setTimeout(() => start(run.stage, run.diff, run.mode, undefined, true), 3500)
      return () => clearTimeout(id)
    }
  }, [ended, repeat, enough])
  const victory = b.result === 'win'
  const mode = run.mode === 'campaign'
  const leave = () => {
    if (replay) back()
    else go(mode ? 'adventure' : 'challenge')
  }
  const control = (kind: 'auto' | 'ult') => {
    b.command(kind)
    update((v) => {
      v.settings[kind] = !b[kind]
    })
  }
  return (
    <section className="fight">
      <div
        className="battleplane"
        style={{ backgroundImage: 'url(' + art.scenes[stage.env as 'forest' | 'abbey'] + ')' }}
      >
        <div className="ground" aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => (
            <div className="shadow" key={i} />
          ))}
        </div>
        <canvas ref={canvas} width="1600" height="900" />
        <canvas ref={overlay} width="1600" height="900" />
        <Particles count={17} />
        {b.units
          .filter((u) => u.hp > 0)
          .map((u) => {
            const { x, y, height } = position(u)
            return (
              <button
                key={u.id}
                className={'target ' + (u.enemy ? 'foe' : '')}
                style={{
                  left: x / 16 + '%',
                  top: (y - height - 26) / 9 + '%',
                  height: height / 9 + '%',
                }}
                title={unitName(u) + ' · ' + u.hp + '/' + u.max}
                aria-label={unitName(u)}
                onClick={() => {
                  if (!replay) b.command('focus', u.id)
                }}
              >
                <div className="hp">
                  <Line n={u.hp} total={u.max} />
                  {(u.enemy ? b.focus : b.ally) === u.id && <Crosshair />}
                  <small>
                    {Object.keys(u.effects).map((k) => (
                      <span className="status" key={k} title={effectName(k, s.th)}>
                        {(
                          {
                            shield: '◇',
                            stun: '✦',
                            freeze: '❄',
                            poison: '☠',
                            burn: '♨',
                            taunt: '⚑',
                            expose: '↓',
                            silence: '×',
                            summon: '✧',
                          } as Record<string, string>
                        )[k] ?? k}
                      </span>
                    ))}
                  </small>
                </div>
              </button>
            )
          })}
      </div>
      <div className="fighthead row">
        <div>
          <h3>{replay ? t('replay') : local(stage)}</h3>
          <small>
            {t('wave')} {b.wave}/{stage.waves.length}　·　{Math.floor(b.tick / fps)} / {C.limit}s
          </small>
        </div>
        <div className="spacer" />
        {boss && (
          <div className="boss">
            {unitName(boss)} {boss.phase === 2 ? ' · ' + t('phase_two') : ''} · {boss.hp}/{boss.max}
            <Line n={boss.hp} total={boss.max} />
          </div>
        )}
        <div className="spacer" />
        {!replay && (
          <>
            <small>MC</small>
            <button className={'btn ' + (b.auto ? 'on' : '')} onClick={() => control('auto')}>
              {t('auto')}
            </button>
            <button className={'btn ' + (b.ult ? 'on' : '')} onClick={() => control('ult')}>
              {t('auto_ult')}
            </button>
          </>
        )}
        <button
          className="btn"
          aria-label={t('speed')}
          onClick={() => {
            speed.current = (speed.current % 3) + 1
            update((v) => {
              v.settings.speed = speed.current
            })
          }}
        >
          ×{speed.current}
        </button>
        <button className="round" aria-label={t('pause')} onClick={() => pause(true)}>
          <Pause />
        </button>
      </div>
      <div className="fightbar row">
        {b.units.slice(0, 5).map((u) => (
          <button
            key={u.id}
            aria-label={t('select') + u.name}
            className={'fighter ' + (selected === u.id ? 'chosen' : '')}
            onClick={() => select(u.id)}
          >
            <Portrait id={u.art} size={76} />
            <small>
              {u.id === b.mcId ? 'MC · ' : ''}
              {u.hp}/{u.max}
            </small>
            <Line n={u.hp} total={u.max} />
            <Line n={u.mp} total={100} mp />
          </button>
        ))}
        <div className="spacer" />
        {J[hero.job].skills.map((sid, i) => {
          const k = S[sid],
            cd = Math.ceil(hero.skills[i].cooldown_remaining / fps)
          return (
            <button
              className="cast"
              key={sid}
              onClick={() => b.command('cast', selected, i)}
              disabled={replay || !b.canQueue(hero, i)}
              title={
                local(k) +
                ' · ' +
                effectName(k.effect, s.th) +
                ' · ' +
                Math.round(skillRatio(k.power, hero.levels[i], hero.awake && i === 3) * 100) +
                '%'
              }
            >
              <span>
                <Icon item n={J[hero.job].icons[i]} size={58} />
                {cd > 0 && <b>{cd}s</b>}
              </span>
              <strong>{local(k)}</strong>
              <small>{k.mana} MP</small>
            </button>
          )
        })}
      </div>
      {!ready && (
        <div className="loading">
          {error ? (
            <button className="btn" onClick={leave}>
              {t('could_not_load_battle_return')}
            </button>
          ) : (
            local(stage)
          )}
        </div>
      )}
      {paused && !ended && (
        <Modal title={t('paused')} close={() => pause(false)}>
          <p>{t('choose_a_portrait_for_skills_tap')}</p>
          {!replay && mode && (
            <button className={'btn ' + (repeat ? 'on' : '')} onClick={() => setRepeat(!repeat)}>
              {t('auto_repeat')} · {repeat ? t('on') : t('off')}
            </button>
          )}
          {import.meta.env.DEV && (
            <button className="btn" onClick={() => show(!log)}>
              <ScrollText />
              Combat log
            </button>
          )}
          {log && <pre className="scroll">{b.log.join('\n')}</pre>}
          <div className="row">
            <button
              className="btn"
              onClick={() => {
                if (replay) leave()
                else {
                  b.command('quit')
                  pause(false)
                }
              }}
            >
              <Flag />
              {t('retreat')}
            </button>
            <button className="btn gold" onClick={() => pause(false)}>
              <Play />
              {t('resume')}
            </button>
          </div>
        </Modal>
      )}
      {ended && (
        <Modal title={victory ? t('victory') : t('defeat')} close={leave} wide>
          <h3>
            {local(stage)} · {(b.tick / fps).toFixed(1)}s
          </h3>
          <Stars n={b.stars} />
          {replay ? (
            <p>{t('replay_no_rewards')}</p>
          ) : loot ? (
            <>
              <div className="row">
                <Cost gold={loot.gold} crystal={loot.crystal} item={1} count={loot.ore} />
                <Cost item={0} count={2} />
                <Cost item={7} />
                {loot.rare && (
                  <>
                    <Cost item={2} count={C.economy.bossShards} />
                    <Cost item={8} />
                    {H[loot.fragmentHero].name} +{C.raidFragments} ◆
                  </>
                )}
                <b>+{loot.xp} XP</b>
              </div>
              {loot.item && (
                <div className="row">
                  <Icon n={gear[loot.item.base].icon} item size={87} />
                  <b>{gearName(loot.item)}</b> · {t('added_to_inventory')}
                </div>
              )}
            </>
          ) : (
            <p>{t('train_your_company_and_refine_equipment')}</p>
          )}
          <div className="row">
            {run.team.map((u) => (
              <Portrait key={u.art} id={u.art} size={79} />
            ))}
          </div>
          {!replay && (
            <div className="row">
              <button className="btn" onClick={() => go('heroes', a.lead)}>
                {t('heroes')}
              </button>
              <button className="btn" onClick={() => go('equipment', a.lead)}>
                {t('equipment')}
              </button>
              {enough && (
                <button className="btn" onClick={retry}>
                  {run.mode === 'tower' && victory ? (
                    t('floor') + ' ' + (a.tower + 1)
                  ) : (
                    <>
                      <RotateCcw />
                      {t('repeat')}
                    </>
                  )}
                  <Cost energy={maps[following].cost} />
                </button>
              )}
              {mode &&
                victory &&
                run.stage + 1 < maps.length &&
                a.energy >= maps[run.stage + 1].cost &&
                unlock(a, run.diff, run.stage + 1) && (
                  <button className="btn gold" onClick={() => start(run.stage + 1, run.diff)}>
                    {t('next_stage')}
                    <Cost energy={maps[run.stage + 1].cost} />
                  </button>
                )}
            </div>
          )}
          <div className="row">
            <button className="btn" onClick={leave}>
              {t('return')}
            </button>
            <button className="btn" onClick={() => go('lobby')}>
              {t('sanctuary')}
            </button>
            {!replay && loot && mode && enough && (
              <button className={'btn ' + (repeat ? 'on' : '')} onClick={() => setRepeat(!repeat)}>
                {repeat ? t('stop_auto_repeat') : t('auto_repeat_2')}
              </button>
            )}
          </div>
        </Modal>
      )}
    </section>
  )
}
