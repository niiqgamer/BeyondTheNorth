import { useState } from 'react'
import { Star, Lock, Unlock, Check, ChevronRight, Swords, Heart, Shield } from 'lucide-react'
import { C, H, J, companions, isProtagonist, gear, type Stat } from '../game/data'
import {
  party,
  recruit,
  stats,
  owned,
  train,
  price,
  power,
  need,
  cap,
  swap,
  suggest,
  teamPower,
  worn,
  value,
  matches,
  equip,
  improve,
  dismantle,
  makeItem,
  spend,
  type Item,
  type Training,
} from '../game/account'
import {
  useGame,
  Portrait,
  Model,
  Panel,
  Icon,
  Line,
  Cost,
  Tabs,
  HeroSelect,
  SkillInfo,
  Modal,
} from './common'
import { sound } from '../game/audio'

function Stats({ id, compare, item }: { id: number; compare?: number; item?: Item }) {
  const { a, t } = useGame(),
    s = stats(a, id),
    n = stats(a, compare ?? id, item)
  const special = (v: typeof s, who: number) => ({
    crit: Math.round(100 * (v.crit + (J[H[who].job].trait.critical ?? 0))),
    sustain: Math.round(100 * v.sustain),
  })
  const current = special(s, id)
  const next = special(n, compare ?? id)
  return (
    <div className="attributes">
      <div className="stats">
        {(['hp', 'atk', 'def'] as Stat[]).map((k, i) => {
          const Tag = [Heart, Swords, Shield][i],
            diff = n[k] - s[k]
          return (
            <div key={i}>
              <Tag size={22} />
              {s[k]}
              {!!diff && (
                <span className={diff > 0 ? 'good' : 'bad'}>
                  {diff > 0 ? '+' : ''}
                  {diff}
                </span>
              )}
            </div>
          )
        })}
      </div>
      <div className="rates">
        {(['crit', 'sustain'] as const).map((key) => {
          const diff = next[key] - current[key]
          return (
            <span key={key}>
              {key === 'crit' ? t('critical_rate') : t('life_steal')} {current[key]}%
              {!!diff && (
                <b className={diff > 0 ? 'good' : 'bad'}>
                  {' '}
                  {diff > 0 ? '+' : ''}
                  {diff}%
                </b>
              )}
            </span>
          )
        })}
      </div>
    </div>
  )
}
function Chip({
  id,
  active,
  click,
  drag,
}: {
  id: number
  active: boolean
  click: () => void
  drag?: () => void
}) {
  const { a, name, job, t } = useGame()
  return (
    <button
      className={'chip ' + (active ? 'chosen' : '')}
      draggable={!!drag}
      onDragStart={drag}
      onClick={click}
    >
      <Portrait id={id} />
      <div>
        <b>{name(id)}</b>
        <small>
          {a.expedition?.id === id ? t('on_mission') : job(id) + ' · Lv. ' + a.heroes[id].level}
        </small>
      </div>
      {a.heroes[id].star && <Star size={18} fill="gold" />}
      {party(a).includes(id) && <Check color="#95e9b3" size={23} />}
    </button>
  )
}
export function Formation() {
  const { a, t, update, name, fmt, go, toast } = useGame(),
    p = party(a)
  const [sel, select] = useState<number | null>(null),
    [drag, setDrag] = useState<number | null>(null)
  const place = (i: number, id: number | null) => {
    if (id === null) {
      select(p[i])
      return
    }
    if (p[i] === a.lead && !p.includes(id)) toast(t('your_protagonist_must_stay_in_the'))
    else update((v) => swap(v, i, id))
    select(null)
    setDrag(null)
  }
  return (
    <Panel title={t('formation')} extra="formation">
      <div className="panel col roster">
        <h3>
          {t('company')} · {owned(a).length}
        </h3>
        <div className="scroll">
          {owned(a).map((id) => (
            <Chip
              id={id}
              key={id}
              active={sel === id}
              click={() => select(sel === id ? null : id)}
              drag={() => setDrag(id)}
            />
          ))}
        </div>
        <button className="btn" onClick={() => go('summon')}>
          {t('summon_heroes')}
        </button>
      </div>
      <div className="col flex">
        <div className="row panel slim">
          <Tabs
            names={['I', 'II', 'III'].map((n) => t('party') + n)}
            active={a.preset}
            set={(i) => {
              select(null)
              update((v) => {
                v.preset = i
              })
            }}
          />
          <div className="spacer" />
          <Swords /> {fmt(teamPower(a))}
          <button
            className="btn"
            onClick={() => {
              update(suggest)
              select(null)
            }}
          >
            {t('auto_form')}
          </button>
        </div>
        <div className="gridfield flex">
          {p.map((id, i) => (
            <button
              key={i}
              className={'position pos' + i + (sel === id ? ' selected' : '')}
              onDragStart={() => setDrag(id)}
              draggable
              onClick={() => place(i, sel)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                place(i, drag)
              }}
            >
              <Model id={id} />
              <b>{name(id)}</b>
              <small>{[t('front'), t('front'), t('middle'), t('back'), t('back')][i]}</small>
            </button>
          ))}
        </div>
        <div className="panel slim row">
          <div className="flex">
            <b>
              {sel !== null ? name(sel) + ' · ' + t('choose_a_position') : t('drag_a_hero_or_tap_two')}
            </b>
            <small>{t('front_23_def_back_10_atk')}</small>
          </div>
          <button className="btn gold" onClick={() => go('adventure')}>
            {t('adventure')} <ChevronRight />
          </button>
        </div>
      </div>
    </Panel>
  )
}
export function Heroes() {
  const { a, hero: id, setHero, t, th, update, local, name, job, element, rarity, go, fmt } = useGame()
  const [tab, setTab] = useState(0),
    [query, search] = useState(''),
    [filter, setFilter] = useState(''),
    [sort, sortBy] = useState(0),
    [compare, setCompare] = useState(id)
  const h = a.heroes[id],
    bio = H[id],
    j = J[bio.job]
  const list = owned(a)
    .filter(
      (i) =>
        name(i).toLowerCase().includes(query.toLowerCase()) &&
        (!filter ||
          [job(i), rarity(i), element(i), (th ? C.factionsThai : C.factions)[H[i].faction]].includes(
            filter,
          )),
    )
    .sort(
      (i, k) =>
        Number(a.heroes[k].star) - Number(a.heroes[i].star) ||
        (sort === 0
          ? i - k
          : sort === 1
            ? power(a, k) - power(a, i)
            : a.heroes[k].level - a.heroes[i].level),
    )
  const trainButton = (type: Training, label: string, slot = 0, off = false) => {
    const [gold, item, count] = price(h, type, slot)
    return (
      <button
        className={'btn split ' + (type === 'level' ? 'gold' : '')}
        disabled={off}
        onClick={() => {
          if (update((v) => train(v, id, type, slot), label)) sound('reward')
        }}
      >
        {label}
        <Cost {...{ gold, item, count }} />
      </button>
    )
  }
  return (
    <Panel title={t('heroes')} extra="heroes">
      <div className="panel col roster">
        <input placeholder={t('find_a_hero')} value={query} onChange={(e) => search(e.target.value)} />
        <div className="row">
          <select className="flex" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">{t('all_heroes')}</option>
            {[
              J.map(local),
              th ? C.rarityThai : C.rarity,
              th ? C.elementsThai : C.elements,
              th ? C.factionsThai : C.factions,
            ].map((l, i) => (
              <optgroup key={i} label={[t('class'), t('rarity'), t('element'), t('faction')][i]}>
                {l.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <select value={sort} onChange={(e) => sortBy(+e.target.value)}>
            {[t('order'), t('power'), t('level')].map((x, i) => (
              <option key={x} value={i}>
                {x}
              </option>
            ))}
          </select>
        </div>
        <div className="scroll">
          {list.map((i) => (
            <Chip
              key={i}
              id={i}
              active={i === id}
              click={() => {
                setCompare(id)
                setHero(i)
              }}
            />
          ))}
        </div>
        <button className="btn" onClick={() => go('formation')}>
          <Icon n={1} size={34} />
          {t('formation')}
        </button>
      </div>
      <div className="heroart flex">
        <Model id={id} />
      </div>
      <div className="panel details col">
        <div className="row">
          <div className="flex">
            <h2>{name(id)}</h2>
            <small>
              {t(bio.title, bio.thai)} · {job(id)}
            </small>
          </div>
          <button
            aria-label={t('favorite')}
            className="round"
            onClick={() =>
              update((v) => {
                v.heroes[id].star = !h.star
              })
            }
          >
            <Star fill={h.star ? 'gold' : 'none'} />
          </button>
          <button
            className="round"
            aria-label={t('lock')}
            title={t('protect_equipment_from_reassignment')}
            onClick={() =>
              update((v) => {
                v.heroes[id].lock = !h.lock
              })
            }
          >
            {h.lock ? <Lock /> : <Unlock />}
          </button>
        </div>
        <div className="row">
          <b style={{ color: C.colors[bio.rarity] }}>{rarity(id)}</b> · {element(id)} ·{' '}
          {(th ? C.factionsThai : C.factions)[bio.faction]}
          <span className="spacer" />
          <Swords />
          {fmt(power(a, id))}
        </div>
        <div className="split">
          Lv. {h.level} / {cap(a, h)}{' '}
          <small>
            {h.xp} / {need(h)} XP
          </small>
        </div>
        <Line n={h.xp} total={need(h)} mp />
        <Stats id={id} compare={tab === 3 ? compare : id} />
        <Tabs active={tab} set={setTab} names={[t('train'), t('skills'), t('affinity'), t('compare')]} />
        <div className="scroll col">
          {tab === 0 && (
            <>
              {trainButton('level', t('level_up'), 0, h.level >= cap(a, h))}
              {trainButton('enhance', t('enhance') + ' +' + h.plus, 0, h.plus >= 10)}
              {trainButton(
                'ascend',
                t('ascend') + ' ' + h.rank + ' · Lv. ' + (h.rank + 1) * 5,
                0,
                h.rank >= 5 || h.level < (h.rank + 1) * 5,
              )}
              {trainButton(
                'awaken',
                h.awake ? t('awakened') : t('awaken_ascend_first'),
                0,
                h.awake || !h.rank,
              )}
              {trainButton(
                'limit',
                t('limit_break') +
                  ' ' +
                  h.limit +
                  (!isProtagonist(id) ? ' · ' + a.fragments[id] + '/10 ◆' : ''),
                0,
                h.limit >= 5,
              )}
              <small>{t('specialization_choose_one_bonus')}</small>
              <Tabs
                names={[t(j.path1, j.pathThai[0]) + ' +15% ATK', t(j.path2, j.pathThai[1]) + ' +22% HP']}
                active={h.path - 1}
                set={(i) =>
                  update((v) => {
                    v.heroes[id].path = i + 1
                  })
                }
              />
            </>
          )}
          {tab === 1 && (
            <>
              <small>{t(j.passive, j.passiveThai)}</small>
              {j.skills.map((_, i) => (
                <div className="col" key={i}>
                  <SkillInfo id={id} slot={i} />
                  {trainButton('skill', t('upgrade'), i, h.skills[i] >= 5)}
                </div>
              ))}
              <small>
                {t('Normal Attack')} · {t('attack_interval')}
                {j.interval}s
              </small>
            </>
          )}
          {tab === 2 && (
            <>
              <p>{t(bio.bio, bio.bioThai)}</p>
              <h3>
                {t('affinity')} · {h.bond}/50
              </h3>
              <Line n={h.bond} total={50} />
              <p>
                {t('bond_with')}
                {name(bio.bond)} · +4% ATK
              </p>
              {trainButton('gift', t('give_a_rose_5'), 0, h.bond === 50)}
              <small>
                {h.bond >= 10
                  ? t('when_the_northern_bells_fell_silent')
                  : t('memory_unlocks_at_10_affinity')}
              </small>
            </>
          )}
          {tab === 3 && (
            <>
              <HeroSelect value={compare} set={setCompare} />
              <p>
                {t('colored_values_show_the_difference_if')}
                {name(compare)}
              </p>
              <Stats id={compare} />
            </>
          )}
        </div>
        <button className="btn" onClick={() => go('equipment', id)}>
          <Icon n={2} size={38} />
          {t('equipment')} · {worn(a, id).length}/9
        </button>
      </div>
    </Panel>
  )
}
export function Equipment() {
  const { a, t, th, local, hero: id, setHero, gearName, update, name, go } = useGame()
  const [uid, select] = useState(a.items[0]?.uid),
    [tab, setTab] = useState(0),
    [q, query] = useState(''),
    [sort, sortBy] = useState(0),
    [filter, filterBy] = useState(-1),
    [bulk, multi] = useState<number[] | null>(null),
    [forge, setForge] = useState(false),
    [recipe, recipeId] = useState(0)
  const it = a.items.find((x) => x.uid === uid) ?? a.items[0],
    base = it && gear[it.base],
    set = it && C.sets[base.set]
  const items = a.items
    .filter(
      (x) =>
        gearName(x).toLowerCase().includes(q.toLowerCase()) &&
        (filter === -1 || gear[x.base].slot === filter),
    )
    .sort(
      (x, y) =>
        [y.uid - x.uid, y.plus - x.plus, y.rank - x.rank, gear[x.base].slot - gear[y.base].slot][sort],
    )
  const change = (fn: (x: Item, v: typeof a) => boolean | void) =>
    update((v) =>
      fn(
        v.items.find((x) => x.uid === it.uid)!,
        v,
      ),
    )
  const pos = it && worn(a, id).filter((x) => gear[x.base].set === base.set).length
  function tile(x: Item) {
    return (
      <button
        key={x.uid}
        title={gearName(x) + ' · ' + value(x) + ' ' + gear[x.base].stat.toUpperCase()}
        onClick={() => {
          select(x.uid)
          setTab(0)
          if (bulk && x.owner === -1 && !x.lock)
            multi(bulk.includes(x.uid) ? bulk.filter((k) => k !== x.uid) : [...bulk, x.uid])
        }}
        className={'item ' + (bulk ? (bulk.includes(x.uid) ? 'chosen' : '') : x === it ? 'chosen' : '')}
        style={{ borderColor: C.colors[x.rank] }}
      >
        <Icon n={gear[x.base].icon} size={62} item />
        {x.lock && <Lock size={18} />}
        <b>
          {x.owner >= 0 ? 'E ' : ''}+{x.plus}
        </b>
      </button>
    )
  }
  return (
    <Panel title={t('equipment')} extra="equipment">
      <div className="col panel worn">
        <HeroSelect value={id} set={setHero} />
        <div className="heroart flex">
          <Model id={id} />
        </div>
        <Stats id={id} item={it && matches(id, it) && it.owner !== id ? it : undefined} />
        <div className="itemgrid">
          {Array.from({ length: 9 }, (_, i) => {
            const x = worn(a, id).find((w) => gear[w.base].slot === i)
            return x ? (
              tile(x)
            ) : (
              <button
                className="item"
                key={-i}
                onClick={() => {
                  filterBy(i)
                  setTab(0)
                }}
              >
                <span className="ghost">
                  <Icon n={i} item size={54} />
                </span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="panel col flex">
        <Tabs names={[t('inventory'), t('materials'), t('fragments')]} active={tab} set={setTab} />
        {tab === 0 ? (
          <>
            <input
              placeholder={t('search_equipment')}
              value={q}
              onChange={(e) => query(e.target.value)}
            />
            <div className="row">
              <select className="flex" value={filter} onChange={(e) => filterBy(+e.target.value)}>
                <option value={-1}>{t('all_slots')}</option>
                {(th ? C.slotsThai : C.slots).slice(0, 9).map((x, i) => (
                  <option key={x} value={i}>
                    {i ? x : t('weapon')}
                  </option>
                ))}
              </select>
              <select value={sort} onChange={(e) => sortBy(+e.target.value)}>
                {[t('newest'), t('level'), t('rarity_2'), t('type')].map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="scroll">
              <div className="itemgrid">{items.map(tile)}</div>
              {!items.length && <small>{t('no_matching_equipment')}</small>}
            </div>
            <div className="row">
              {bulk ? (
                <>
                  <button className="btn" onClick={() => multi(null)}>
                    {t('cancel')}
                  </button>
                  <button
                    className="btn flex"
                    disabled={!bulk.length}
                    onClick={() => {
                      update((v) => dismantle(v, bulk))
                      multi(null)
                    }}
                  >
                    {t('dismantle')} ×{bulk.length}
                  </button>
                </>
              ) : (
                <>
                  <button className="btn flex" onClick={() => multi([])}>
                    {t('bulk_select')}
                  </button>
                  <button className="btn flex" onClick={() => setForge(true)}>
                    {t('forge')}
                  </button>
                </>
              )}
            </div>
          </>
        ) : (
          <div className="scroll col">
            {tab === 1
              ? C.goods.map((x, i) => (
                  <div className="row rule" key={i}>
                    <Icon n={x.icon} size={52} material />
                    {local(x)}
                    <b>×{a.bag[i]}</b>
                    <span className="spacer" />
                    {[0, 3, 7].includes(i) && (
                      <button className="btn" onClick={() => go('heroes', id)}>
                        {t('train')}
                      </button>
                    )}
                    {i === 8 && (
                      <button className="btn" onClick={() => go('guild')}>
                        {t('guild')}
                      </button>
                    )}
                    {i === 9 && (
                      <button
                        className="btn"
                        onClick={() =>
                          update((v) => {
                            if (!spend(v, 0, 9, 1)) return false
                            v.energy += C.economy.bread
                          })
                        }
                      >
                        +20 <Icon n={12} size={24} />
                      </button>
                    )}
                  </div>
                ))
              : companions.map((h) => (
                  <div className="row rule" key={h.id}>
                    <Portrait id={h.id} size={53} />
                    {h.name}
                    <span className="spacer" />
                    {a.fragments[h.id]} ◆{' '}
                    {a.heroes[h.id] ? (
                      <button className="btn" onClick={() => go('heroes', h.id)}>
                        {t('train')}
                      </button>
                    ) : (
                      <button
                        className="btn"
                        disabled={a.fragments[h.id] < C.craft}
                        onClick={() =>
                          update((v) => {
                            if (v.fragments[h.id] < C.craft || v.heroes[h.id]) return false
                            v.fragments[h.id] -= C.craft
                            recruit(v, h.id)
                          })
                        }
                      >
                        {t('recruit')} · {C.craft}
                      </button>
                    )}
                  </div>
                ))}
          </div>
        )}
      </div>
      <div className="panel col inspect">
        {it ? (
          <>
            <div className="row">
              <Icon n={base.icon} size={75} item />
              <div className="flex">
                <h3 style={{ color: C.colors[it.rank] }}>
                  {gearName(it)} +{it.plus}
                </h3>
                <small>
                  {it.owner >= 0 ? name(it.owner) : t('unequipped')} ·{' '}
                  {base.jobs.map((i) => local(J[i])).join(' / ') || t('all_classes')}
                </small>
              </div>
              <button
                aria-label={t('lock')}
                className="round"
                onClick={() =>
                  change((x) => {
                    x.lock = !x.lock
                  })
                }
              >
                {it.lock ? <Lock /> : <Unlock />}
              </button>
            </div>
            <div className="row rule">
              <b>
                +{value(it)} {base.stat.toUpperCase()}
              </b>{' '}
              · +{it.roll} ATK
            </div>
            <p>
              {(th ? C.gearRarityThai : C.gearRarity)[it.rank]} · {local(set)} · {pos}/6
            </p>
            <small>
              {t('every_2_pieces')} · +{base.set > 2 ? 7 : 10}%{' '}
              {set.bonus === 'sustain' ? t('life_steal') : set.bonus.toUpperCase()}
            </small>
            <button
              className="btn gold"
              disabled={!matches(id, it) || !!a.heroes[it.owner]?.lock || !!a.heroes[id].lock}
              onClick={() => change((x, v) => equip(v, id, x))}
            >
              {a.heroes[it.owner]?.lock || a.heroes[id].lock
                ? t('hero_locked')
                : it.owner === id
                  ? t('unequip')
                  : matches(id, it)
                    ? t('equip')
                    : t('class_restricted')}
            </button>
            <div className="scroll col">
              <button
                className="btn split"
                disabled={it.plus >= 12}
                onClick={() => {
                  if (change((x, v) => improve(v, x, 'refine'))) sound('reward')
                }}
              >
                {t('refine')}{' '}
                <Cost gold={C.upgrade.refine * (1 + it.plus)} item={1} count={it.plus + 1} />
              </button>
              <button
                className="btn split"
                disabled={it.gem}
                onClick={() => change((x, v) => improve(v, x, 'socket'))}
              >
                {t('socket')} +25% <Cost gold={C.upgrade.socket} item={4} />
              </button>
              <button className="btn split" onClick={() => change((x, v) => improve(v, x, 'reroll'))}>
                {t('reroll')} <Cost gold={C.upgrade.reroll} item={6} />
              </button>
              <small>{t('affix_1_5_atk_20_each')}</small>
              <button
                className="btn"
                disabled={it.lock || it.owner !== -1}
                onClick={() => update((v) => dismantle(v, [it.uid]))}
              >
                {t('dismantle')} +{2 + it.rank + it.plus}
                <Icon n={1} material size={27} />
              </button>
            </div>
          </>
        ) : (
          <button className="btn" onClick={() => setForge(true)}>
            {t('forge')}
          </button>
        )}
      </div>
      {forge && (
        <Modal title={t('forge')} close={() => setForge(false)}>
          <select value={recipe} onChange={(e) => recipeId(+e.target.value)}>
            {gear.map((g) => (
              <option key={g.id} value={g.id}>
                {local(C.sets[g.set])} {(th ? C.slotsThai : C.slots)[g.icon]}
              </option>
            ))}
          </select>
          <Icon n={gear[recipe].icon} item size={112} />
          <small>{t('affix_1_5_atk_20_each')}</small>
          <button
            className="btn gold"
            onClick={() => {
              if (
                update((v) => {
                  if (!spend(v, C.upgrade.forge, 1, 6)) return false
                  select(makeItem(v, recipe, 3).uid)
                })
              ) {
                setForge(false)
                filterBy(-1)
                query('')
              }
            }}
          >
            {t('forge')} <Cost gold={C.upgrade.forge} item={1} count={6} />
          </button>
        </Modal>
      )}
    </Panel>
  )
}
