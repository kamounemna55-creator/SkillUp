import { useEffect, useRef, useState } from 'react'
import { BookOpen, CalendarDays, ChevronRight, ClipboardList, GraduationCap, Heart, LayoutDashboard, Menu, Sparkles, X } from 'lucide-react'
import { Link, NavLink, Outlet, matchPath, useLocation } from 'react-router-dom'
import logo from '../assets/skillup.svg'
import { Button, ErrorState, Notice } from './Ui'

export const navigation = [
  { path: '/', label: 'Tableau de bord', icon: LayoutDashboard },
  { path: '/ressources', label: 'Ressources', icon: BookOpen },
  { path: '/favoris', label: 'Favoris', icon: Heart },
  { path: '/revisions', label: 'Révisions', icon: ClipboardList },
  { path: '/assistant', label: 'Assistant IA', icon: Sparkles },
]

const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

export function Layout({ notice, onDismissNotice, storageError }) {
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuTrigger = useRef(null)
  const menuClose = useRef(null)
  const menuWasOpen = useRef(false)
  const section = navigation.find(({ path }) => matchPath({ path, end: path === '/' }, pathname))
  const label = section?.label ?? 'Page introuvable'

  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = `SkillUp — ${label}`
  }, [pathname, label])

  useEffect(() => {
    if (!menuOpen) {
      if (menuWasOpen.current) menuTrigger.current?.focus()
      menuWasOpen.current = false
      return undefined
    }

    menuWasOpen.current = true
    menuClose.current?.focus()
    const desktop = window.matchMedia('(min-width: 901px)')
    function handleEscape(event) {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    function handleViewport(event) {
      if (event.matches) setMenuOpen(false)
    }
    desktop.addEventListener('change', handleViewport)
    window.addEventListener('keydown', handleEscape)
    return () => {
      desktop.removeEventListener('change', handleViewport)
      window.removeEventListener('keydown', handleEscape)
    }
  }, [menuOpen])

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#contenu">Aller au contenu principal</a>
      {menuOpen && <button type="button" className="navigation-scrim" tabIndex={-1}
        aria-label="Fermer le menu" onClick={closeMenu} />}
      <aside id="navigation" className={`sidebar${menuOpen ? ' sidebar--open' : ''}`}>
        <div className="sidebar-heading">
          <Link className="brand" to="/" onClick={() => setMenuOpen(false)}>
            <img src={logo} width="42" height="42" alt="" />
            <span>Skill<span className="brand-accent">Up</span></span>
          </Link>
          <button type="button" ref={menuClose} className="mobile-close" aria-label="Fermer le menu" onClick={closeMenu}><X size={22} /></button>
        </div>
        <nav className="main-nav" aria-label="Navigation principale">
          <p className="nav-label">Espace de travail</p>
          {navigation.map(({ path, label: itemLabel, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === '/'} onClick={() => setMenuOpen(false)}>
              <Icon size={19} /><span>{itemLabel}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className="school-icon"><GraduationCap size={20} /></span>
          <div><strong>Projet universitaire</strong><span>IIT · Licence GLSI</span></div>
        </div>
      </aside>

      <div className="workspace" inert={menuOpen}>
        <header className="topbar">
          <div className="breadcrumb">
            <button type="button" ref={menuTrigger} className="button button--icon menu-trigger" aria-label="Ouvrir le menu"
              aria-expanded={menuOpen} aria-controls="navigation" onClick={() => setMenuOpen(true)}><Menu size={24} /></button>
            <span className="breadcrumb-root">Espace étudiant</span><ChevronRight size={15} className="breadcrumb-divider" />
            <span className="breadcrumb-current">{label}</span>
          </div>
          <span className="topbar-date"><CalendarDays size={16} />{dateFormat.format(new Date())}</span>
        </header>
        <main id="contenu" className="content" tabIndex={-1}>
          {storageError && <ErrorState message="Le stockage du navigateur est inaccessible. Les modifications peuvent être perdues après fermeture." />}
          <Outlet />
        </main>
      </div>
      <Notice notice={notice} onClose={onDismissNotice} />
    </div>
  )
}
