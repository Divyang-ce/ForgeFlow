
import { NavLink } from 'react-router-dom';

import {
  LayoutDashboard,
  Factory,
  ClipboardCheck,
  AlertTriangle,
  Truck,
  Package,
  ArrowLeftRight,
  GitBranch,
  FileBarChart,
  Boxes,
  Users,
  UserRound,
  Settings,
  ChevronRight,
  Cog,
  UserCog,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';

const navigation = [
  {
    title: 'Overview',
    items: [
      {
        name: 'Dashboard',
        path: '/dashboard',
        icon: LayoutDashboard,
        end: true,
      },
    ],
  },
  {
    title: 'Operations',
    items: [
      { name: 'Production', path: '/production', icon: Factory },
      { name: 'Quality', path: '/quality', icon: ClipboardCheck },
      { name: 'Rejections', path: '/rejections', icon: AlertTriangle },
      {
        name: 'Dispatch',
        path: '/dispatch',
        icon: Truck,
        roles: ['ADMIN', 'PRODUCTION_MANAGER', 'STORE_MANAGER', 'QUALITY_MANAGER'],
      },
    ],
  },
  {
    title: 'Inventory',
    items: [
      {
        name: 'Raw Materials',
        path: '/inventory/materials',
        icon: Package,
        roles: ['ADMIN', 'STORE_MANAGER', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'],
      },
      {
        name: 'Transactions',
        path: '/inventory/transactions',
        icon: ArrowLeftRight,
        roles: ['ADMIN', 'STORE_MANAGER', 'PRODUCTION_MANAGER'],
      },
    ],
  },
  {
    title: 'Analysis',
    items: [
      { name: 'Traceability', path: '/traceability', icon: GitBranch },
      {
        name: 'Reports',
        path: '/reports',
        icon: FileBarChart,
        roles: ['ADMIN', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STORE_MANAGER'],
      },
    ],
  },
  {
    title: 'Master Data',
    items: [
      { name: 'Products', path: '/master/products', icon: Boxes },
      {
        name: 'Suppliers',
        path: '/master/suppliers',
        icon: Users,
        roles: ['ADMIN', 'STORE_MANAGER', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'],
      },
      {
        name: 'Customers',
        path: '/master/customers',
        icon: UserRound,
        roles: ['ADMIN', 'PRODUCTION_MANAGER', 'STORE_MANAGER'],
      },
      { name: 'Machines', path: '/master/machines', icon: Cog },
    ],
  },
];

const adminNavigation = {
  title: 'Administration',
  items: [
    { name: 'Users', path: '/admin/users', icon: UserCog },
  ],
};

function Sidebar() {
  const { user } = useAuth();
  const role = user?.role?.toUpperCase() || '';

  const filteredNavigation = navigation
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) => !item.roles || item.roles.includes(role)
      ),
    }))
    .filter((section) => section.items.length > 0);

  const sections =
    role === 'ADMIN'
      ? [...filteredNavigation, adminNavigation]
      : filteredNavigation;

  return (
    <aside
      className="flex h-dvh w-64 shrink-0 flex-col overflow-hidden bg-[var(--ff-sidebar)] text-white"
      aria-label="Main sidebar"
    >
      {/* Brand */} <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-5">
        {/* Logo */}
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--ff-primary)] 
      shadow-sm">
          <Factory size={22} strokeWidth={2.2} className="text-white" aria-hidden="true" />
        </div>
        {/* Brand Name */}
        <div className="min-w-0">
          <h1
            className="!text-white whitespace-nowrap text-xl font-bold tracking-tight"
          >
            ForgeFlow
          </h1>
          <p className="mt-0.5 whitespace-nowrap text-[9px] font-semibold uppercase tracking-[1.8px] text-white/65"> Manufacturing ERP </p>
        </div>
      </div>

      {/* Navigation */}
      <nav
        className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-3 py-5"
        aria-label="Main navigation"
      >
        {sections.map((section) => (
          <div key={section.title}>
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[1.5px] text-white/40">
              {section.title}
            </p>

            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    className={({ isActive }) =>
                      [
                        'group flex min-h-10 items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm',
                        'transition-colors duration-200',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70',
                        isActive
                          ? 'bg-[var(--ff-primary)] font-semibold text-white shadow-sm'
                          : 'text-white/65 hover:bg-white/5 hover:text-white',
                      ].join(' ')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex min-w-0 items-center gap-3">
                          <Icon
                            size={18}
                            strokeWidth={1.8}
                            className="shrink-0"
                            aria-hidden="true"
                          />

                          <span className="truncate">{item.name}</span>
                        </span>

                        {isActive && (
                          <ChevronRight
                            size={15}
                            className="shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Sidebar Footer */}
      <div className="shrink-0 border-t border-white/10 p-3">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            [
              'flex min-h-10 items-center gap-3 rounded-lg px-3 py-2.5 text-sm',
              'transition-colors duration-200',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70',
              isActive
                ? 'bg-[var(--ff-primary)] font-semibold text-white'
                : 'text-white/65 hover:bg-white/5 hover:text-white',
            ].join(' ')
          }
        >
          <Settings
            size={18}
            strokeWidth={1.8}
            aria-hidden="true"
          />

          Settings
        </NavLink>

        <div className="mt-3 rounded-lg border border-white/5 bg-white/5 p-3">
          <p className="text-xs font-medium text-white/80">
            ForgeFlow ERP
          </p>

          <p className="mt-1 text-[10px] leading-4 text-white/40">
            Manufacturing Management
          </p>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;

