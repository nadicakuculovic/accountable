import { NavLink } from 'react-router';
import {
  IconBuilding,
  IconLayoutDashboard,
  IconLayoutKanban,
  IconTag,
  IconUsers,
  type Icon,
} from '@tabler/icons-react';
import { Logo } from './Logo';

const SECTIONS: { to: string; label: string; icon: Icon; end?: boolean }[] = [
  { to: '/', label: 'Dashboard', icon: IconLayoutDashboard, end: true },
  { to: '/organizations', label: 'Organizations', icon: IconBuilding },
  { to: '/contacts', label: 'Contacts', icon: IconUsers },
  { to: '/deals', label: 'Deals', icon: IconTag },
  { to: '/pipeline', label: 'Pipeline', icon: IconLayoutKanban },
];

export function Sidebar() {
  return (
    <aside className="side">
      <div className="side-inner">
        <div className="brand">
          <Logo />
          Accountable
        </div>
        <nav className="nav" aria-label="Sections">
          {SECTIONS.map(({ to, label, icon: SectionIcon, end }) => (
            <NavLink key={to} to={to} end={end} className="nav-link">
              <SectionIcon size={18} stroke={1.75} className="nav-icon" aria-hidden />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </aside>
  );
}
