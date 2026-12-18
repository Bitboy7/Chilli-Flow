import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NavLink } from "react-router-dom";

import chilliFlowLogo from "../../assets/chilli-flow.png";
import { useUiStore } from "../../stores/ui-store";
import {
  managementNavigation,
  primaryNavigation,
  type NavigationItem,
} from "./navigation";

function NavigationGroup({
  items,
  label,
  collapsed,
}: {
  items: NavigationItem[];
  label: string;
  collapsed: boolean;
}) {
  return (
    <div>
      {!collapsed && (
        <p className="mb-1.5 px-3 text-[0.7rem] font-medium text-stone-400">
          {label}
        </p>
      )}
      <nav className="space-y-0.5" aria-label={label}>
        {items.map(({ icon: Icon, ...item }) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              [
                "group flex h-10 items-center rounded-[11px] text-[0.82rem] font-medium transition duration-200",
                collapsed ? "justify-center px-0" : "gap-3 px-3",
                isActive
                  ? "bg-white/[0.095] text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.035)] [&>svg]:text-orange-400"
                  : "text-stone-400 hover:bg-white/[0.045] hover:text-stone-100",
              ].join(" ")
            }
          >
            <Icon className="size-[1.05rem] shrink-0 transition-colors" strokeWidth={1.8} />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function Sidebar() {
  const collapsed = useUiStore((state) => state.isSidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const CollapseIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <aside
      className={[
        "relative flex h-screen shrink-0 flex-col border-r border-white/[0.055] bg-[var(--app-sidebar)] transition-[width] duration-200",
        collapsed ? "w-[4.5rem]" : "w-[13.75rem]",
      ].join(" ")}
    >
      <div
        className={[
          "flex h-[4.75rem] items-center",
          collapsed ? "justify-center" : "gap-3 px-4",
        ].join(" ")}
      >
        <span className="size-9 shrink-0 overflow-hidden rounded-[10px] bg-black shadow-[0_2px_6px_rgb(0_0_0/0.35)]">
          <img
            src={chilliFlowLogo}
            alt=""
            className="size-full object-cover"
            aria-hidden="true"
          />
        </span>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-[0.82rem] font-semibold text-stone-100">
              Chilli Flow
            </p>
            <p className="mt-0.5 text-[0.68rem] text-stone-400">
              Estudio de producción
            </p>
          </div>
        )}
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-2.5 py-3">
        <NavigationGroup
          items={primaryNavigation}
          label="Colección"
          collapsed={collapsed}
        />
        <NavigationGroup
          items={managementNavigation}
          label="Gestión"
          collapsed={collapsed}
        />
      </div>

      <div className="border-t border-white/[0.055] p-2.5">
        {!collapsed && (
          <p className="mb-1 px-3 text-[0.65rem] text-stone-400">Chilli Flow · 0.1.0</p>
        )}
        <button
          type="button"
          onClick={toggleSidebar}
          className={[
            "flex h-9 w-full items-center rounded-[10px] text-stone-500 transition hover:bg-white/[0.045] hover:text-stone-200 active:scale-[0.98]",
            collapsed ? "justify-center" : "gap-3 px-3",
          ].join(" ")}
          aria-label={collapsed ? "Expandir barra lateral" : "Contraer barra lateral"}
        >
          <CollapseIcon className="size-4" />
          {!collapsed && <span className="text-xs">Contraer</span>}
        </button>
      </div>
    </aside>
  );
}
