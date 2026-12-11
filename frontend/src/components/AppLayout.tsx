import { Outlet } from 'react-router';
import { Sidebar } from './Sidebar';
import './layout.css';

export function AppLayout() {
  return (
    <div className="app">
      <Sidebar />
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
