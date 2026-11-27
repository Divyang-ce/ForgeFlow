import { Outlet } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Topbar from '../components/layout/Topbar';

function MainLayout() {
  return (
    <div className="min-h-screen bg-white">
      {/* Fixed Sidebar */}
      <div className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <Sidebar />
      </div>

      {/* Main Content */}
      <div className="min-h-screen lg:ml-64">
        {/* Fixed Topbar */}
        <div className="sticky top-0 z-30">
          <Topbar />
        </div>

        {/* Scrollable Page */}
        <main className="min-h-[calc(100vh-64px)] bg-white">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default MainLayout;