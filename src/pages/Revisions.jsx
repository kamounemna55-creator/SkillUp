import { useState } from 'react'
import { CalendarDays, Check, ChevronDown, ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react'
import TaskForm from '../components/TaskForm'
import { Button, EmptyState, Modal, PageHeading, Progress } from '../components/Ui'
import { dateKey, formatDeadline, summarizeTasks } from '../utils/revisions'

const filters = [
  { value: 'all', label: 'Toutes' },
  { value: 'pending', label: 'En cours' },
  { value: 'done', label: 'Terminées' },
]

function TaskRow({ task, today, onToggle, onEdit, onDelete }) {
  const complete = task.status === 'done'
  const overdue = !complete && task.deadline < today

  return (
    <li className="task-row surface">
      <button type="button" className={`task-check${complete ? ' task-check--done' : ''}`} aria-pressed={complete}
        aria-label={`${complete ? 'Repasser en cours' : 'Marquer comme terminée'} : ${task.title}`} onClick={() => onToggle(task)}>
        {complete && <Check size={18} strokeWidth={2.8} />}
      </button>
      <div className="task-body">
        <h3>{task.title}</h3>
        {task.description && <p>{task.description}</p>}
        <div className="task-meta">
          <time dateTime={task.deadline} className={overdue ? 'overdue-date' : undefined}><CalendarDays size={15} />{formatDeadline(task.deadline)}</time>
          {overdue && <span className="pill pill--red">En retard</span>}
          <span className={`pill ${complete ? 'pill--green' : 'pill--indigo'}`}>{complete ? 'Terminée' : 'En cours'}</span>
        </div>
      </div>
      <div className="task-actions">
        <Button variant="icon" aria-label={`Modifier : ${task.title}`} title="Modifier" onClick={() => onEdit(task)}><Pencil size={17} /></Button>
        <Button variant="icon" aria-label={`Supprimer : ${task.title}`} title="Supprimer" onClick={() => onDelete(task)}><Trash2 size={17} /></Button>
      </div>
    </li>
  )
}

export default function Revisions({ tasks, onSave, onDelete, onToggle }) {
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('asc')
  const [form, setForm] = useState(null)
  const [deleteCandidate, setDeleteCandidate] = useState(null)
  const { total, completed, pending, percent } = summarizeTasks(tasks)
  const today = dateKey()
  const visibleTasks = tasks.filter((task) => filter === 'all' || task.status === filter)
    .sort((a, b) => sort === 'asc' ? a.deadline.localeCompare(b.deadline) : b.deadline.localeCompare(a.deadline))

  function saveTask(values) {
    onSave(values, form.task?.id)
    if (!form.task) setFilter('all')
    setForm(null)
  }

  function deleteTask() {
    onDelete(deleteCandidate.id)
    setDeleteCandidate(null)
  }

  return (
    <>
      <PageHeading title="Révisions" description="Planifiez vos séances et avancez tâche par tâche."
        action={<Button onClick={() => setForm({ task: null })}><Plus size={19} /> Nouvelle tâche</Button>} />
      <section className="surface revision-progress" aria-labelledby="revision-progress-heading">
        <div>
          <h2 id="revision-progress-heading">Votre progression</h2>
          <dl className="revision-metrics">
            <div><dt>Total</dt><dd>{total}</dd></div>
            <div><dt>Terminées</dt><dd>{completed}</dd></div>
            <div><dt>En cours</dt><dd>{pending}</dd></div>
          </dl>
        </div>
        <div className="revision-progress-meter">
          <div className="progress-summary"><strong>{percent} %</strong><span>d’avancement</span></div>
          <Progress percent={percent} />
        </div>
      </section>

      <section className="tasks-section" aria-labelledby="task-list-heading">
        <h2 id="task-list-heading">Mes tâches</h2>
        <div className="task-toolbar">
          <div className="segmented" role="group" aria-label="Filtrer par statut">
            {filters.map(({ value, label }) => (
              <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>
            ))}
          </div>
          <label className="sort-field">
            <span>Trier par échéance</span>
            <span className="select-wrap"><select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="asc">Date croissante</option><option value="desc">Date décroissante</option>
            </select><ChevronDown size={16} /></span>
          </label>
        </div>
        {visibleTasks.length ? (
          <ul className="task-list">
            {visibleTasks.map((task) => (
              <TaskRow key={task.id} task={task} today={today} onToggle={onToggle}
                onEdit={(entry) => setForm({ task: entry })} onDelete={setDeleteCandidate} />
            ))}
          </ul>
        ) : (
          <div className="surface">
            <EmptyState icon={ClipboardList} title={tasks.length ? 'Aucune tâche avec ce statut' : 'Aucune tâche de révision'}
              description={tasks.length ? 'Choisissez un autre filtre pour afficher vos tâches.' : 'Créez votre première tâche pour organiser vos révisions.'}>
              {tasks.length ? <Button variant="secondary" onClick={() => setFilter('all')}>Voir toutes les tâches</Button>
                : <Button variant="secondary" onClick={() => setForm({ task: null })}>Créer une tâche</Button>}
            </EmptyState>
          </div>
        )}
      </section>

      {form && <TaskForm task={form.task} onClose={() => setForm(null)} onSave={saveTask} />}
      {deleteCandidate && (
        <Modal title="Supprimer la tâche ?" onClose={() => setDeleteCandidate(null)}>
          <p className="delete-copy">La tâche « {deleteCandidate.title} » sera supprimée définitivement.</p>
          <div className="modal-actions">
            <Button variant="secondary" autoFocus onClick={() => setDeleteCandidate(null)}>Annuler</Button>
            <Button variant="danger" onClick={deleteTask}>Supprimer</Button>
          </div>
        </Modal>
      )}
    </>
  )
}
