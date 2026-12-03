import { useEffect, useRef } from 'react'
import { AlertCircle, CheckCircle2, LoaderCircle, X } from 'lucide-react'
import { Link } from 'react-router-dom'

export function Button({ to, variant = 'primary', className = '', type = 'button', children, ...props }) {
  const classes = `button button--${variant} ${className}`
  if (to) return <Link className={classes} to={to} {...props}>{children}</Link>
  return <button className={classes} type={type} {...props}>{children}</button>
}

export function PageHeading({ title, description, action }) {
  return (
    <header className="page-heading">
      <div><h1>{title}</h1><p>{description}</p></div>
      {action}
    </header>
  )
}

export function EmptyState({ icon: Icon, title, description, children, compact = false }) {
  return (
    <div className={`empty-state${compact ? ' empty-state--compact' : ''}`}>
      <span className="icon-tile"><Icon size={23} /></span>
      <p className="empty-title">{title}</p>
      {description && <p className="empty-description">{description}</p>}
      {children}
    </div>
  )
}

export function Loading({ label = 'Chargement…' }) {
  return <div className="loading" role="status"><LoaderCircle size={23} className="spinner" />{label}</div>
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="error-state">
      <p role="alert"><AlertCircle size={19} />{message}</p>
      {onRetry && <Button variant="secondary" onClick={onRetry}>Réessayer</Button>}
    </div>
  )
}

export function Progress({ percent, label = 'Progression des révisions' }) {
  return <progress className="progress" aria-label={label} value={percent} max="100" />
}

export function Notice({ notice, onClose }) {
  return (
    <div className="notice-region" role="status" aria-live="polite">
      {notice && (
        <div className="notice">
          <CheckCircle2 size={20} /><span>{notice.message}</span>
          <Button variant="icon" aria-label="Fermer la notification" onClick={onClose}><X size={17} /></Button>
        </div>
      )}
    </div>
  )
}

export function Modal({ title, children, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={dialogRef} className="modal" aria-labelledby="modal-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}>
      <header className="modal-header">
        <h2 id="modal-title">{title}</h2>
        <Button variant="icon" aria-label="Fermer la fenêtre" onClick={onClose}><X size={20} /></Button>
      </header>
      {children}
    </dialog>
  )
}
