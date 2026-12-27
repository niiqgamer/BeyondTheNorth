import { useState, useEffect } from 'react'
import { ChevronRight, Lock, Swords, Star, Play } from 'lucide-react'
import { C, H, J, maps, protagonists, companions, isProtagonist } from '../game/data'
import {
  campaignStage,
  parseSave,
  type Save,
  unlock,
  party,
  owned,
  choose,
  progress,
  claim,
  draw,
  teamPower,
  spend,
} from '../game/account'
import {
  Icon,
  Line,
  Tabs,
  Panel,
  Model,
  Portrait,
  Cost,
  Particles,
  Modal,
  art,
  useGame,
  type Page,
} from './common'
import { sound } from '../game/audio'
import { towerStage } from '../game/battle'

export function Stars({ n }: { n: number }) {
  return (
    <span className="stars">
      {[0, 1, 2].map((i) => (
        <Star
          key={i}
          size={26}
          fill={i < n ? '#ffda61' : '#4c4650'}
          color={i < n ? '#ffe797' : '#a28f87'}
        />
      ))}
    </span>
  )
}
export function Adventure() {
  const { a, t, th, go, name, fmt, local, start } = useGame()
  const initial = campaignStage(a)
  const [d, diff] = useState(initial.difficulty),
    [i, select] = useState(initial.index)
  const stage = maps[i],
    stars = a.stars[d][i],
    open = unlock(a, d, i),
    speaker = a.lead
  return (
    <Panel title={t('adventure')} extra="adventurepage">
      <div className="atlas flex" style={{ backgroundImage: 'url(' + art.scenes.map + ')' }}>
        <Particles />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {maps.slice(1).map((s, k) => (
            <line
              key={s.id}
              x1={maps[k].x}
              y1={maps[k].y}
              x2={s.x}
              y2={s.y}
              stroke={a.stars[d][k] ? '#ffdb6f' : '#ffefd9'}
              strokeWidth=".54"
              strokeDasharray="1.3 1"
            />
          ))}
        </svg>
        {maps.map((s) => (
          <button
            key={s.id}
            className={'node ' + (i === s.id ? 'current ' : '') + (unlock(a, d, s.id) ? '' : 'locked')}
            style={{ left: s.x + '%', top: s.y + '%' }}
            aria-label={t('stage') + ' ' + (s.id + 1)}
            onClick={() => select(s.id)}
          >
            {unlock(a, d, s.id) ? s.id + 1 : <Lock />}
            {!!a.stars[d][s.id] && <Stars n={a.stars[d][s.id]} />}
          </button>
        ))}
        <div className="mapbar">
          <Tabs
            active={d}
            set={(k) => {
              diff(k)
              select(campaignStage(a, k).index)
            }}
            names={th ? ['ปกติ', 'ยาก', 'ฝันร้าย', 'นิรันดร์'] : ['Normal', 'Hard', 'Nightmare', 'Eternal']}
          />
        </div>
      </div>
      <div className="panel col info">
        <div className="split">
          <small>
            {t('chapter')} {i < 5 ? 'I' : 'II'} · {t('stage')} {i + 1}
          </small>
          <Stars n={stars} />
        </div>
        <h2>{local(stage)}</h2>
        <div className="scroll col">
          <div
            className="landscape"
            style={{ backgroundImage: 'url(' + art.scenes[stage.env as 'forest' | 'abbey'] + ')' }}
          />
          <div className="row rule">
            <Portrait id={speaker} size={77} />
            <div>
              <b>{name(speaker)}</b>
              <small>{stage.dialogue[+th]}</small>
            </div>
          </div>
          <div className="split">
            {t('recommended')}{' '}
            <span className="row">
              <Swords size={21} />
              {fmt(Math.round(stage.power * C.difficulty[d]))}
            </span>
          </div>
          <small>
            {t('clear_all_survive_under_60s')} · {stage.waves.length} {t('waves')}
          </small>
          <h3>{stars ? t('clear_rewards') : t('first_clear')}</h3>
          <div className="row">
            <Cost
              gold={stage.loot.gold * (d + 1)}
              crystal={stars ? C.economy.repeatCrystals : stage.loot.crystal}
              item={1}
              count={stage.loot.ore}
            />
            <Icon n={14} />
          </div>
        </div>
        <button className="btn split" onClick={() => go('formation')}>
          <span>{t('formation')}</span>
          <span className="row">
            <Swords />
            {fmt(teamPower(a))}
            <ChevronRight />
          </span>
        </button>
        {!open ? (
          <small>{t('clear_the_preceding_stage_and_difficulty')}</small>
        ) : a.energy < stage.cost ? (
          <button className="btn" onClick={() => go('shop')}>
            {t('restore_stamina')}
          </button>
        ) : (
          <button className="btn gold" onClick={() => start(i, d)}>
            {t('start_battle')} <Cost energy={stage.cost} />
          </button>
        )}
      </div>
    </Panel>
  )
}
export function Summon() {
  const { a, t, local, update, go, rarity } = useGame()
  const [b, banner] = useState(0),
    [show, set] = useState(0),
    [result, put] = useState<ReturnType<typeof draw>>([])
  const x = C.banners[b],
    id = x.featured,
    total = x.weights.reduce((u, v) => u + v)
  const pull = (n: 1 | 10) => {
    if (
      update((v) => {
        const r = draw(v, b, n)
        if (!r.length) return false
        put(r)
      }, 'Summon ×' + n)
    ) {
      set(3)
      sound('reward')
    }
  }
  return (
    <Panel title={t('summon')} extra="summon">
      <Particles />
      <div className="heroart flex">
        <Model id={id} />
      </div>
      <div className="col summondetails">
        <Tabs names={C.banners.map(local)} active={b} set={banner} />
        <div className="flex col center">
          <h3>{t('featured_hero')}</h3>
          <h1>{H[id].name}</h1>
          <p>
            {rarity(id)} · {t(H[id].title, H[id].thai)}
          </p>
          <div className="row">
            <button className="btn" onClick={() => set(1)}>
              {t('rates')}
            </button>
            <button className="btn" onClick={() => set(2)}>
              {t('history')}
            </button>
          </div>
        </div>
        <div className="panel col">
          <div className="split">
            {t('guaranteed_featured_hero')}
            <b>
              {a.pulls[b] % C.pity}/{C.pity}
            </b>
          </div>
          <Line n={a.pulls[b] % C.pity} total={C.pity} />
          <small>{t('every_duplicate_becomes_10_hero_fragments')}</small>
          <div className="row">
            {([1, 10] as const).map((n) => (
              <button key={n} className={'btn flex ' + (n === 10 ? 'gold' : '')} onClick={() => pull(n)}>
                {t('summon')} ×{n} <Cost crystal={x.cost * n} />
              </button>
            ))}
          </div>
        </div>
      </div>
      {!!show && (
        <Modal
          wide={show === 3}
          title={show === 1 ? t('rates') : show === 2 ? t('history') : t('heroes_summoned')}
          close={() => set(0)}
        >
          {show === 1 ? (
            <div className="scroll col full">
              <small>{t('each_tenth_draw_on_this_banner')}</small>
              {x.weights.map((w, i) => (
                <div className="row" key={i}>
                  <Portrait id={companions[i].id} size={54} />
                  {H[companions[i].id].name} · {rarity(companions[i].id)}
                  <div className="spacer" />
                  {((w / total) * 100).toFixed(2)}%
                </div>
              ))}
            </div>
          ) : show === 2 ? (
            <div className="scroll col full">
              {!a.history.length && t('no_summons_yet')}
              {a.history.map((id, i) => (
                <div key={i} className="row">
                  <Portrait id={id} size={52} />
                  {H[id].name} · {rarity(id)}
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="reveal">
                {result.map(({ id, fresh }, i) => (
                  <div key={i} className="col" style={{ animationDelay: i * 0.06 + 's' }}>
                    <Portrait id={id} size={result.length > 1 ? 130 : 207} />
                    <b style={{ color: C.colors[H[id].rarity] }}>{H[id].name}</b>
                    {fresh ? t('new') : '+' + C.duplicates + ' ◆'}
                  </div>
                ))}
              </div>
              <button className="btn gold" onClick={() => go('heroes', result[0].id)}>
                {t('view_heroes')}
              </button>
            </>
          )}
        </Modal>
      )}
    </Panel>
  )
}
function Profile() {
  const { a, t, update, go, local } = useGame()
  const [id, set] = useState(a.lead),
    [text, change] = useState(a.name),
    [dye, paint] = useState(a.dyes[id] ?? 0)
  return (
    <div className="row full">
      <div className="heroart flex">
        <Model id={id} dye={dye} />
      </div>
      <div className="panel col profile">
        <h2>{t('protagonist')}</h2>
        <input
          aria-label={t('name')}
          maxLength={16}
          value={text}
          onChange={(e) => change(e.target.value)}
        />
        <div className="choices">
          {protagonists.map((heroId) => (
            <button
              className={'chip ' + (id === heroId ? 'chosen' : '')}
              key={heroId}
              onClick={() => {
                set(heroId)
                change(a.names[heroId] ?? H[heroId].name)
                paint(a.dyes[heroId] ?? 0)
              }}
            >
              <Portrait id={heroId} />
              {local(J[H[heroId].job])}
            </button>
          ))}
        </div>
        <div className="row">
          {t('palette')}
          <Tabs
            names={[t('original'), t('dusk'), t('dawn')]}
            active={[0, -28, 19].indexOf(dye)}
            set={(k) => paint([0, -28, 19][k])}
          />
        </div>
        <p>{t(H[id].bio, H[id].bioThai)}</p>
        <small>{t('each_class_keeps_its_own_levels')}</small>
        <button
          className="btn gold"
          disabled={!text.trim()}
          onClick={() => {
            if (
              update((v) => {
                v.dyes[id] = dye
                return choose(v, id, text)
              })
            )
              go('lobby')
          }}
        >
          {t('save_profile')}
        </button>
      </div>
    </div>
  )
}
function Backups() {
  const { a, t, toast, update, go, setHero, deleteSave } = useGame()
  const [deletion, setDeletion] = useState<'closed' | 'confirm' | 'failed'>('closed')
  const cancel = () => setDeletion('closed')
  const [candidate, set] = useState<Save>()
  const download = () => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(a)], { type: 'application/json' }))
    link.download = 'beyond-the-north-save-' + new Date().toISOString().slice(0, 10) + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
  }
  return (
    <div className="row">
      <button className="btn flex" onClick={download}>
        {t('backup')}
      </button>
      <label
        className="btn flex"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.querySelector('input')?.click()
        }}
      >
        {t('restore')}
        <input
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              if (f.size > 6_000_000) throw Error()
              set(parseSave(await f.text()))
            } catch {
              toast(t('bad_save'))
            }
          }}
        />
      </label>
      <button className="btn danger flex" onClick={() => setDeletion('confirm')}>
        {t('delete_save')}
      </button>
      {deletion !== 'closed' && (
        <Modal title={t('delete_save')} close={cancel}>
          <h3>{a.name}</h3>
          <p>{t('delete_warning')}</p>
          {deletion === 'failed' && <p role="alert">{t('delete_failed')}</p>}
          <div className="row">
            <button autoFocus className="btn" onClick={cancel}>
              {t('cancel')}
            </button>
            <button
              className="btn danger"
              onClick={() => {
                if (!deleteSave()) setDeletion('failed')
              }}
            >
              {t('confirm_delete')}
            </button>
          </div>
        </Modal>
      )}
      {candidate && (
        <Modal title={t('restore')} close={() => set(undefined)}>
          <h3>
            {candidate.name} · {Object.keys(candidate.heroes).length} {t('heroes')}
          </h3>
          <Cost gold={candidate.gold} crystal={candidate.crystal} />
          <p>{t('replace')}</p>
          <button
            className="btn gold"
            onClick={() => {
              update((v) => {
                Object.assign(v, candidate)
              }, 'Restore')
              setHero(candidate.lead)
              go('lobby')
            }}
          >
            {t('confirm')}
          </button>
        </Modal>
      )}
    </div>
  )
}
function Settings() {
  const { a, t, update, go, start, local } = useGame(),
    s = a.settings
  const [tab, set] = useState(0)
  return (
    <div className="panel col full">
      <Tabs active={tab} set={set} names={[t('settings'), t('battles'), t('transactions')]} />
      <div className="scroll col">
        {!tab ? (
          <>
            <label className="split">
              {t('language')}{' '}
              <Tabs
                names={['English', 'ไทย']}
                active={+s.th}
                set={(i) =>
                  update((v) => {
                    v.settings.th = !!i
                  })
                }
              />
            </label>
            {(['music', 'sfx'] as const).map((k, i) => (
              <label className="split rule" key={k}>
                {i ? t('sound_effects') : t('music')}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={s[k]}
                  onChange={(e) =>
                    update((v) => {
                      v.settings[k] = +e.target.value
                    })
                  }
                />
                {s[k]}%
              </label>
            ))}
            {(['low', 'shake', 'auto', 'ult'] as const).map((k, i) => (
              <button
                className="btn split"
                key={k}
                onClick={() =>
                  update((v) => {
                    v.settings[k] = !s[k]
                  })
                }
              >
                {[t('reduced_effects'), t('screen_shake'), t('auto_skills'), t('auto_ultimate')][i]}
                <span>{s[k] ? t('on') : t('off')}</span>
              </button>
            ))}
            <small>{t('progress_is_saved_on_this_browser')}</small>
            <Backups />
            {import.meta.env.DEV && (
              <button className="btn" onClick={() => go('sandbox')}>
                Battle sandbox
              </button>
            )}
          </>
        ) : tab === 1 ? (
          <>
            {!a.records.length && t('no_battles_yet')}
            {a.records.map(({ run, win, stars }) => (
              <button
                key={run.id}
                className="btn split"
                onClick={() => start(run.stage, run.diff, run.mode, run)}
              >
                #{run.id} · {local(maps[run.stage])}
                {win ? <Stars n={stars} /> : t('defeat')} <Play />
              </button>
            ))}
          </>
        ) : (
          <>
            {!a.transactions.length && t('no_transactions_yet')}
            {a.transactions.map((x, i) => (
              <small key={i}>{x}</small>
            ))}
          </>
        )}
      </div>
    </div>
  )
}
function Trials() {
  const { a, t, update, start, name, job } = useGame()
  const [now, clock] = useState(Date.now()),
    free = owned(a).filter((i) => !isProtagonist(i) && !party(a).includes(i))
  const [id, set] = useState(free[0])
  useEffect(() => {
    const timer = setInterval(() => clock(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const exp = a.expedition
  const amount = exp ? 500 + a.heroes[exp.id].level * 80 + H[exp.id].faction * 30 : 0
  return (
    <div className="col full">
      {(['tower', 'gold', 'ore'] as const).map((mode, i) => (
        <div className="row panel" key={mode}>
          <Icon n={[6, 11, 13][i]} item={i === 2} size={94} />
          <div className="flex">
            <h2>
              {
                [t('tower_of_trials') + ' · ' + (a.tower + 1), t('royal_treasury'), t('crystal_mines')][
                  i
                ]
              }
            </h2>
            <Cost
              crystal={i ? 0 : C.economy.towerCrystals}
              gold={i === 1 ? C.economy.treasury : 0}
              item={i === 2 ? 1 : -1}
              count={C.economy.mine}
            />
          </div>
          <button className="btn gold" onClick={() => start(i ? i - 1 : towerStage(a), 0, mode)}>
            {t('battle')} <Cost energy={maps[i ? i - 1 : towerStage(a)].cost} />
          </button>
        </div>
      ))}
      <div className="panel col">
        <h2>{t('expedition')}</h2>
        {exp ? (
          <div className="split">
            {name(exp.id)} <Cost gold={amount} />
            <button
              className="btn"
              disabled={now < exp.end}
              onClick={() =>
                update((v) => {
                  if (!v.expedition || Date.now() < v.expedition.end) return false
                  v.gold += amount
                  v.expedition = null
                })
              }
            >
              {now >= exp.end ? t('collect') : Math.ceil((exp.end - now) / 1000) + 's'}
            </button>
          </div>
        ) : (
          <div className="row">
            <select className="flex" value={id} onChange={(e) => set(+e.target.value)}>
              {free.map((i) => (
                <option key={i} value={i}>
                  {name(i)} · {job(i)}
                </option>
              ))}
            </select>
            <button
              className="btn"
              disabled={id === undefined}
              onClick={() =>
                update((v) => {
                  v.expedition = { id, end: Date.now() + C.economy.expeditionSeconds * 1000 }
                })
              }
            >
              {t('scout_1_min')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
export function Other({ page }: { page: Page }) {
  const { a, update, t, local, go } = useGame(),
    [guild, text] = useState('')
  const title = (
    {
      settings: t('settings'),
      events: t('events'),
      guild: t('guild'),
      mail: t('mail'),
      challenge: t('challenge'),
      shop: t('shop'),
      quests: t('quests'),
      profile: t('profile'),
    } as Record<string, string>
  )[page]
  return (
    <Panel title={title} extra={'other ' + page}>
      {page === 'profile' ? (
        <Profile />
      ) : page === 'settings' ? (
        <Settings />
      ) : page === 'challenge' ? (
        <Trials />
      ) : page === 'shop' ? (
        <div className="panel col full">
          <div className="split">
            <h3>{t('sanctuary_market')}</h3>
            <small>{t('stamina_1_every_3_min_bread')}</small>
          </div>
          <div className="shopgrid scroll">
            {C.shop.map(({ item, qty, gold }) => (
              <div key={item} className="shopitem">
                <Icon n={C.goods[item].icon} material size={68} />
                <div className="flex">
                  {local(C.goods[item])} ×{qty}
                  <small>
                    {t('owned')} {a.bag[item]}
                  </small>
                </div>
                <button
                  className="btn"
                  onClick={() => {
                    if (
                      update((v) => {
                        if (!spend(v, gold)) return false
                        v.bag[item] += qty
                      })
                    )
                      sound('reward')
                  }}
                >
                  <Cost gold={gold} />
                </button>
              </div>
            ))}
          </div>
          <button
            className="btn gold"
            disabled={!a.bag[9]}
            onClick={() =>
              update((v) => {
                if (!spend(v, 0, 9, 1)) return false
                v.energy += C.economy.bread
              })
            }
          >
            {t('use_bread')} · +20 <Icon n={12} size={26} />
          </button>
        </div>
      ) : page === 'quests' ? (
        <div className="panel col full">
          <div className="scroll col">
            {C.quests.map((q) => {
              const p = progress(a, q.id)
              return (
                <div key={q.id} className="row rule">
                  <Icon n={q.period === 'story' ? 15 : 7} size={66} />
                  <div className="flex">
                    <small>
                      {q.period === 'daily'
                        ? t('daily')
                        : q.period === 'weekly'
                          ? t('weekly')
                          : t('story')}{' '}
                      · {p.value}/{q.goal}
                    </small>
                    <b>{local(q)}</b>
                  </div>
                  {q.period === 'story' && <Portrait id={q.id === 5 ? 13 : 14} size={50} />}
                  <Cost {...q} />
                  <button
                    className="btn gold"
                    disabled={p.done || p.value < q.goal}
                    onClick={() => {
                      if (update((v) => claim(v, q.id))) sound('reward')
                    }}
                  >
                    {p.done ? t('claimed') : t('claim')}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      ) : page === 'events' ? (
        <div className="row full">
          <div className="heroart flex">
            <Model id={17} />
          </div>
          <div className="panel col profile">
            <h2>{t('festival_of_first_light')}</h2>
            <p>{t('aurelia_brings_a_gift_from_the')}</p>
            <button
              className="btn gold"
              disabled={a.event}
              onClick={() =>
                update((v) => {
                  if (v.event) return false
                  v.event = true
                  v.crystal += 300
                  v.bag[2] += 5
                })
              }
            >
              {a.event ? (
                t('claimed')
              ) : (
                <>
                  {t('claim')}
                  <Cost crystal={300} item={2} count={5} />
                </>
              )}
            </button>
            <button className="btn" onClick={() => go('summon')}>
              {t('featured_summon')}
            </button>
          </div>
        </div>
      ) : page === 'mail' ? (
        <div className="panel col center full">
          <Icon n={9} size={130} />
          <h2>{t('a_letter_from_the_watch')}</h2>
          <p>{t('captain_the_northern_road_is_open')}</p>
          <button className="btn gold" onClick={() => go('profile')}>
            {t('choose_class')}
          </button>
        </div>
      ) : (
        <div className="panel col center full">
          <Icon n={6} size={160} />
          <h2>{a.guild || t('found_a_guild')}</h2>
          <p>{t('local_guild_earn_5_marks_for')}</p>
          {!a.guild ? (
            <>
              <input
                value={guild}
                maxLength={20}
                placeholder={t('guild_name')}
                onChange={(e) => text(e.target.value)}
              />
              <button
                className="btn gold"
                disabled={!guild.trim()}
                onClick={() =>
                  update((v) => {
                    v.guild = guild.trim()
                  })
                }
              >
                {t('create_guild')}
              </button>
            </>
          ) : (
            <>
              <h3>
                {t('marks')} · {a.marks}
              </h3>
              <button
                className="btn"
                disabled={!a.bag[8]}
                onClick={() =>
                  update((v) => {
                    if (!spend(v, 0, 8, 1)) return false
                    v.marks += C.economy.sigilMarks
                  })
                }
              >
                {t('trade_sigil')} <Cost item={8} /> +{C.economy.sigilMarks} {t('marks')}
              </button>
              <button
                className="btn"
                disabled={a.marks < 10}
                onClick={() =>
                  update((v) => {
                    if (v.marks < 10) return false
                    v.marks -= 10
                    v.bag[2] += 2
                  })
                }
              >
                {t('spend_10_marks')}
                <Cost item={2} count={2} />
              </button>
            </>
          )}
        </div>
      )}
    </Panel>
  )
}
