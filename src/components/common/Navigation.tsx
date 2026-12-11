import { NavLink } from "react-router-dom";
import { routes } from "@/config/routes";

export function Navigation() {
  return (
    <nav
      aria-label="Main navigation"
      className="border-t border-border sm:border-t-0"
    >
      <ul className="flex flex-wrap justify-between gap-x-1 sm:justify-end sm:gap-x-6">
        {Object.values(routes).map(({ path, label }) => (
          <li key={path}>
            <NavLink
              to={path}
              end
              className="relative inline-flex min-h-11 min-w-11 items-center text-sm font-medium text-muted-foreground hover:text-foreground hover:underline hover:underline-offset-4 aria-[current=page]:text-foreground aria-[current=page]:after:absolute aria-[current=page]:after:bottom-0 aria-[current=page]:after:left-0 aria-[current=page]:after:h-0.5 aria-[current=page]:after:w-4 aria-[current=page]:after:bg-primary sm:min-h-[4.5rem] sm:px-1 sm:aria-[current=page]:after:left-1"
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
