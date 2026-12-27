import { useState } from 'react'
import { C, H, J, E, gear, maps, S, fx, validate } from '../game/data'
import { fresh, recruit, party } from '../game/account'
import { Battle, enter, fps } from '../game/battle'
import { Panel, Portrait, Tabs, art, useGame } from './common'

const files = {
  heroes: H,
  classes: J,
  skills: S,
  effects: fx,
  enemies: E,
  equipment: gear,
  stages: maps,
  config: C,
}
const keys = Object.keys(files) as (keyof typeof files)[]
function runTrials(ids: number[], foes: number[], n: number, level: number, power: number) {
  const a = fresh()
  for (const id of ids) {
    if (!a.heroes[id]) recruit(a, id)
    a.heroes[id].level = level
  }
  a.parties[0] = ids
  const run = enter(a, 0)!
  run.scale = power
  run.auto = true
  run.ult = true
  const stats = { wins: 0, seconds: 0, damage: 0, taken: 0, heal: 0, casts: 0, status: 0, survivors: 0 }
  let log = ''
  for (let i = 1; i <= n; i++) {
    const b = new Battle({ ...run, seed: i }, true, i === 1, [foes])
    while (!b.result) b.step()
    if (b.result === 'win') stats.wins++
    stats.seconds += b.tick / fps
    stats.survivors += b.units.filter((u) => !u.enemy && u.hp).length
    for (const k of Object.keys(b.metrics) as (keyof Battle['metrics'])[]) stats[k] += b.metrics[k]
    if (i === 1) log = b.log.join('\n')
  }
  return {
    summary: Object.entries(stats)
      .map(([key, v]) =>
        key === 'wins' ? 'Win rate ' + ((100 * v) / n).toFixed(0) + '%' : key + ' ' + (v / n).toFixed(1),
      )
      .join('   ·   '),
    log,
  }
}
export default function Sandbox() {
  const { a } = useGame()
  const [tab, setTab] = useState(0),
    [ids, team] = useState(party(a)),
    [foes, enemy] = useState([1, 0, 2, 3, 4])
  const [level, setLevel] = useState(1),
    [power, scale] = useState(2),
    [n, trials] = useState(25)
  const [result, report] = useState<ReturnType<typeof runTrials>>()
  const [key, select] = useState(keys[0]),
    [code, edit] = useState(JSON.stringify(H, null, 2)),
    [err, error] = useState('')
  const [model, show] = useState(0),
    [attack, pose] = useState(false)
  function check() {
    const orig = files[key],
      backup = structuredClone(orig)
    try {
      const json = JSON.parse(code)
      if (Array.isArray(orig)) {
        if (!Array.isArray(json)) throw Error('Expected array')
        orig.splice(0, orig.length, ...json)
      } else Object.assign(orig, json)
      validate()
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' }),
      )
      const el = document.createElement('a')
      el.href = url
      el.download = key + '.json'
      el.click()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
      error('Exported ' + el.download)
    } catch (e) {
      error(String(e))
    } finally {
      if (Array.isArray(orig)) orig.splice(0, orig.length, ...(backup as typeof H))
      else {
        for (const k in orig) Reflect.deleteProperty(orig, k)
        Object.assign(orig, backup)
      }
    }
  }
  return (
    <Panel title="Battle sandbox">
      <div className="col panel full">
        <Tabs active={tab} set={setTab} names={['Simulation', 'Seed editor', 'Sprite preview']} />
        {tab === 0 ? (
          <>
            <div className="row">
              {ids.map((id, i) => (
                <div key={i} className="flex col">
                  <Portrait id={id} />
                  <select
                    value={id}
                    onChange={(e) => team(ids.map((x, j) => (i === j ? +e.target.value : x)))}
                  >
                    {H.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={foes[i]}
                    onChange={(e) => enemy(foes.map((x, j) => (i === j ? +e.target.value : x)))}
                  >
                    {E.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <div className="row">
              Level{' '}
              <input
                type="number"
                min={1}
                max={40}
                value={level}
                onChange={(e) => setLevel(+e.target.value)}
              />{' '}
              Enemy scale{' '}
              <input
                type="number"
                min={0.1}
                max={10}
                step={0.1}
                value={power}
                onChange={(e) => scale(+e.target.value)}
              />{' '}
              Runs
              <select value={n} onChange={(e) => trials(+e.target.value)}>
                {[1, 10, 25, 50, 100].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <button
                className="btn gold"
                disabled={level < 1 || level > 40 || power < 0.1 || power > 10}
                onClick={() => report(runTrials(ids, foes, n, level, power))}
              >
                Simulate
              </button>
            </div>
            {result && (
              <>
                <p>{result.summary}</p>
                <pre className="scroll">{result.log}</pre>
              </>
            )}
          </>
        ) : tab === 1 ? (
          <>
            <div className="row">
              <select
                value={key}
                onChange={(e) => {
                  const k = e.target.value as typeof key
                  select(k)
                  edit(JSON.stringify(files[k], null, 2))
                  error('')
                }}
              >
                {keys.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <button className="btn" onClick={check}>
                Validate and export JSON
              </button>
              <small>Replace the corresponding seed file in src/game to apply.</small>
            </div>
            <textarea
              className="flex"
              spellCheck={false}
              value={code}
              onChange={(e) => edit(e.target.value)}
            />
            {err && <pre>{err}</pre>}
          </>
        ) : (
          <>
            <div className="row">
              <select value={model} onChange={(e) => show(+e.target.value)}>
                {H.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
              <button className="btn" onClick={() => pose(!attack)}>
                {attack ? 'Idle' : 'Attack'}
              </button>
            </div>
            <div className="heroart flex">
              <span className="model">
                <img src={(attack && art.sprites[model].attack) || art.sprites[model].body} />
              </span>
            </div>
          </>
        )}
      </div>
    </Panel>
  )
}
