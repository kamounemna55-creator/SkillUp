import { BookOpen, CalendarDays, CheckCircle2, ClipboardList, Clock3, Code2, Heart, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, EmptyState, Progress } from '../components/Ui'
import { dateKey, formatDeadline, summarizeTasks } from '../utils/revisions'

const shortcuts = [
  { to: '/ressources', icon: BookOpen, tone: 'violet', title: 'Ressources', description: 'Trouvez un livre pour approfondir un sujet.' },
  { to: '/favoris', icon: Heart, tone: 'rose', title: 'Favoris', description: 'Retrouvez les livres que vous avez sauvegardés.' },
  { to: '/revisions', icon: ClipboardList, tone: 'blue', title: 'Révisions', description: 'Planifiez vos tâches et suivez vos échéances.' },
]

function HeroArt() {
  return (
    <div className="hero-art" aria-hidden="true">
      <span className="hero-orbit hero-orbit--outer" /><span className="hero-orbit hero-orbit--inner" />
      <span className="hero-spark hero-spark--top">✦</span><span className="hero-spark hero-spark--bottom">✧</span>
      <span className="hero-art-tile hero-art-tile--code"><Code2 size={26} strokeWidth={2.1} /></span>
      <span className="hero-art-tile hero-art-tile--check"><CheckCircle2 size={25} /></span>
      <div className="hero-books">
        <div className="hero-book hero-book--bottom" /><div className="hero-book hero-book--middle" />
        <div className="hero-book hero-book--top"><BookOpen size={40} strokeWidth={1.6} /><i /><i /></div>
      </div>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, tone }) {
  return (
    <div className="stat-card surface">
      <span className={`icon-tile tone-${tone}`}><Icon size={21} /></span>
      <div><strong>{value}</strong><span>{label}</span></div>
    </div>
  )
}

export default function Dashboard({ tasks, favoriteCount }) {
  const { total, completed, pending, percent } = summarizeTasks(tasks)
  const today = dateKey()
  const upcoming = tasks.filter((task) => task.status === 'pending' && task.deadline >= today)
    .sort((a, b) => a.deadline.localeCompare(b.deadline)).slice(0, 4)

  return (
    <>
      <section className="dashboard-hero" aria-labelledby="welcome">
        <div className="hero-copy">
          <h1 id="welcome">Bienvenue sur SkillUp</h1>
          <p>Explorez des ressources pédagogiques, organisez vos révisions et suivez vos progrès au même endroit.</p>
          <Button to="/ressources" variant="light"><BookOpen size={18} /> Explorer les ressources</Button>
        </div>
        <HeroArt />
      </section>

      <section className="dashboard-section" aria-labelledby="stats-heading">
        <h2 id="stats-heading">Votre activité</h2>
        <div className="stats-grid">
          <StatCard icon={Heart} label="Ressources favorites" value={favoriteCount} tone="violet" />
          <StatCard icon={ClipboardList} label="Tâches de révision" value={total} tone="blue" />
          <StatCard icon={CheckCircle2} label="Tâches terminées" value={completed} tone="green" />
          <StatCard icon={Clock3} label="Tâches en cours" value={pending} tone="amber" />
        </div>
      </section>

      <div className="dashboard-columns">
        <section className="surface dashboard-panel" aria-labelledby="upcoming-heading">
          <div className="panel-heading">
            <div><span className="icon-tile tone-blue"><CalendarDays size={19} /></span><h2 id="upcoming-heading">Prochaines échéances</h2></div>
            <Button to="/revisions" variant="text">Voir les révisions</Button>
          </div>
          {upcoming.length ? (
            <ul className="upcoming-list">
              {upcoming.map((task) => (
                <li key={task.id}><span>{task.title}</span><time dateTime={task.deadline}>{formatDeadline(task.deadline)}</time></li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CalendarDays} title="Aucune échéance à venir" description="Planifiez une révision pour la retrouver ici." compact />
          )}
        </section>

        <section className="surface dashboard-panel progress-panel" aria-labelledby="progress-heading">
          <div className="panel-heading">
            <div><span className="icon-tile tone-violet"><CheckCircle2 size={19} /></span><h2 id="progress-heading">Progression globale</h2></div>
          </div>
          <div className="progress-summary"><strong>{percent} %</strong><span>{completed} / {total} terminées</span></div>
          <Progress percent={percent} />
        </section>
      </div>

      <section className="dashboard-section" aria-labelledby="shortcuts-heading">
        <h2 id="shortcuts-heading">Accès rapides</h2>
        <div className="shortcut-grid">
          {shortcuts.map(({ to, icon: Icon, tone, title, description }) => (
            <Link to={to} key={to} className="shortcut surface">
              <span className={`icon-tile tone-${tone}`}><Icon size={20} /></span>
              <div><h3>{title}</h3><p>{description}</p></div>
            </Link>
          ))}
        </div>
      </section>

      <section className="dashboard-assistant" aria-labelledby="assistant-preview">
        <span className="icon-tile tone-violet"><Sparkles size={23} /></span>
        <div><h2 id="assistant-preview">Assistant IA</h2><p>Un soutien pédagogique pour vos questions sur les cours et l’informatique.</p></div>
        <Button to="/assistant" variant="secondary">Découvrir l’assistant</Button>
      </section>
    </>
  )
}
