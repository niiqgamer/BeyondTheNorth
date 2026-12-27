import { useState } from 'react'
import { ChevronLeft, ChevronRight, Swords } from 'lucide-react'
import { C, maps } from '../game/data'
import { accountLevel, campaignStage, need, teamPower, party, progress } from '../game/account'
import { Hoard } from './Hoard'
import { Icon, Line, Model, Particles, Portrait, Resources, useGame, type Page } from './common'

export function Lobby() {
  const { a, go, t, name, fmt, local } = useGame()
  const [expanded, setExpanded] = useState(true)
  const team = party(a).filter((id) => id !== a.lead)
  const stage = maps[campaignStage(a).index]
  const ready = C.quests.some((q) => {
    const p = progress(a, q.id)
    return !p.done && p.value === q.goal
  })
  function shortcut(page: Page, icon: number, label: string, dot = false) {
    return (
      <button className={'shortcut shortcut-' + page} onClick={() => go(page)}>
        <Icon n={icon} size={92} />
        <span>{label}</span>
        {dot && <i className="dot" />}
      </button>
    )
  }
  // Three behind, then the front liner and the leader. Everyone looks towards the treasure.
  const order = [team[2], team[1], team[3], team[0], a.lead]
  return (
    <section className="lobby">
      <div className="sunbeams" />
      <div className="flame" />
      <div className="flame right" />
      <button
        className="castle"
        title={t('explore_the_realm')}
        aria-label={t('world_map')}
        onClick={() => go('adventure')}
      />
      <div className="lineup">
        {order.map((id, i) => (
          <button
            className={'figure fig' + i}
            aria-label={name(id)}
            key={id}
            onClick={() => go('heroes', id)}
          >
            <Model id={id} grounded />
            <span className="hovername">
              {name(id)} · Lv. {a.heroes[id].level}
            </span>
          </button>
        ))}
      </div>
      <Hoard />
      <Particles count={57} />
      <div className="party-strip">
        {[a.lead, ...team].map((id) => {
          const lead = id === a.lead
          const hero = a.heroes[id]
          return (
            <button
              key={id}
              className={lead ? 'member leader' : 'member'}
              aria-label={lead ? t('player_profile') : name(id) + ' · Lv. ' + hero.level}
              title={name(id)}
              onClick={() => (lead ? go('profile') : go('heroes', id))}
            >
              <Portrait id={id} size={lead ? 130 : 105} />
              <b>Lv. {lead ? accountLevel(a) : hero.level}</b>
              <strong>{name(id)}</strong>
              <Line n={lead ? a.xp % 200 : hero.xp} total={lead ? 200 : need(hero)} mp={lead} />
            </button>
          )
        })}
      </div>
      <div className="lobby-status">
        <div className="power-label">
          <Swords /> {t('power')} {fmt(teamPower(a))}
        </div>
        <Resources />
        <button className="stage-link" onClick={() => go('adventure')}>
          <Icon n={15} size={62} />
          <b>
            {t('stage')} {stage.id + 1}
          </b>
          {local(stage)} <ChevronRight />
        </button>
        <button className="round utility" aria-label={t('mail')} onClick={() => go('mail')}>
          <Icon n={9} size={51} />
        </button>
        <button className="round utility" aria-label={t('settings')} onClick={() => go('settings')}>
          <Icon n={10} size={52} />
        </button>
      </div>
      <nav className="side">
        {shortcut('events', 8, t('events'), !a.event)}
        {shortcut('quests', 7, t('quests'), ready)}
      </nav>
      <nav className="side market">
        {shortcut('summon', 3, t('summon'))}
        {shortcut('shop', 5, t('shop'))}
      </nav>
      <nav className="dock">
        {expanded && (
          <>
            {shortcut('heroes', 0, t('heroes'))}
            {shortcut('equipment', 2, t('equipment'))}
            {shortcut('guild', 6, t('guild'))}
            {shortcut('formation', 1, t('formation'))}
          </>
        )}
        <button
          className="dock-toggle"
          aria-expanded={expanded}
          aria-label={t('Party menu', 'เมนูทีม')}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <ChevronLeft size={44} /> : <ChevronRight size={44} />}
        </button>
        <div className="spacer" />
        {shortcut('challenge', 4, t('challenge'))}
        {shortcut('adventure', 15, t('adventure'))}
      </nav>
    </section>
  )
}
