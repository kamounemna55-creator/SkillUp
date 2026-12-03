import { useState } from 'react'
import { Button, Modal } from './Ui'

export default function TaskForm({ task, onClose, onSave }) {
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [deadline, setDeadline] = useState(task?.deadline ?? '')
  const [errors, setErrors] = useState({})

  function submit(event) {
    event.preventDefault()
    const validation = {}
    if (!title.trim()) validation.title = 'Saisissez un titre pour la tâche.'
    if (!deadline || !Number.isFinite(Date.parse(`${deadline}T12:00:00`))) {
      validation.deadline = 'Sélectionnez une date limite valide.'
    }
    setErrors(validation)
    if (validation.title || validation.deadline) {
      event.currentTarget.elements[validation.title ? 'title' : 'deadline'].focus()
      return
    }

    onSave({ title: title.trim(), description: description.trim(), deadline })
  }

  return (
    <Modal title={task ? 'Modifier la tâche' : 'Nouvelle tâche'} onClose={onClose}>
      <form className="task-form" noValidate onSubmit={submit}>
        <label className="field">
          <span>Titre <span className="required-mark" aria-hidden="true">*</span></span>
          <input name="title" value={title} onChange={(event) => setTitle(event.target.value)}
            maxLength={100} placeholder="Ex. Réviser les hooks React" required autoFocus
            aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? 'task-title-error' : undefined} />
          {errors.title && <span id="task-title-error" className="field-error" role="alert">{errors.title}</span>}
        </label>
        <label className="field">
          <span>Description <span className="optional-mark">facultative</span></span>
          <textarea name="description" value={description} onChange={(event) => setDescription(event.target.value)} rows={3}
            maxLength={800} placeholder="Les points à revoir ou les exercices à faire…" />
        </label>
        <label className="field">
          <span>Date limite <span className="required-mark" aria-hidden="true">*</span></span>
          <input name="deadline" type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)}
            required aria-invalid={Boolean(errors.deadline)} aria-describedby={errors.deadline ? 'task-deadline-error' : undefined} />
          {errors.deadline && <span id="task-deadline-error" className="field-error" role="alert">{errors.deadline}</span>}
        </label>
        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose}>Annuler</Button>
          <Button type="submit">{task ? 'Enregistrer' : 'Créer la tâche'}</Button>
        </div>
      </form>
    </Modal>
  )
}
