import { Link, useLocation } from "react-router-dom";
import {
  CalendarDaysIcon,
  ChartBarIcon,
  ChatBubbleLeftRightIcon,
  EllipsisHorizontalCircleIcon,
} from "@heroicons/react/24/outline";
import { useAppChat } from "../../contexts/AppChatContext";
import { activeTab, type AppTab } from "./tabRoutes";

type Props = {
  /** bottom: barra fija abajo (móvil); top: dentro del encabezado (pantallas anchas). */
  placement: "bottom" | "top";
};

const LINKS: Array<{ tab: AppTab; to: string; label: string; Icon: typeof CalendarDaysIcon; id?: string }> = [
  { tab: "routine", to: "/routine", label: "Rutina", Icon: CalendarDaysIcon },
  { tab: "progress", to: "/progress", label: "Progreso", Icon: ChartBarIcon },
];
const MORE = { tab: "more" as const, to: "/mas", label: "Más", Icon: EllipsisHorizontalCircleIcon };

/** Navegación principal: Rutina, Progreso, Coach IA (abre el chat) y Más. */
export default function AppTabBar({ placement }: Props) {
  const { pathname } = useLocation();
  const { open: chatOpen, setOpen: setChatOpen } = useAppChat();
  const current = activeTab(pathname);
  const bottom = placement === "bottom";

  const itemClass = (active: boolean) =>
    bottom
      ? `flex-1 flex flex-col items-center justify-center gap-0.5 min-h-14 text-[11px] font-medium touch-manipulation ${
          active ? "text-[#34C759]" : "text-[#9A9A9A]"
        }`
      : `flex items-center gap-1.5 px-3 min-h-10 rounded-lg text-sm font-medium touch-manipulation ${
          active ? "bg-[#34C759]/15 text-[#34C759]" : "text-[#B0B0B0] hover:bg-[#2D2D2D]"
        }`;
  const iconClass = bottom ? "w-6 h-6" : "w-5 h-5";

  const link = ({ tab, to, label, Icon }: (typeof LINKS)[number]) => {
    // Con el chat abierto, la pestaña marcada es la del chat.
    const active = current === tab && !chatOpen;
    return (
      <Link
        key={tab}
        to={to}
        id={tab === "more" ? "onboarding-more-tab" : undefined}
        aria-current={current === tab ? "page" : undefined}
        onClick={() => setChatOpen(false)}
        className={itemClass(active)}
      >
        <Icon className={iconClass} aria-hidden />
        <span>{label}</span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Principal"
      className={
        bottom
          ? "fixed inset-x-0 bottom-0 z-40 border-t border-[#3C3C3C] bg-[#1A1A1A]/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
          : "flex items-center gap-1"
      }
    >
      <div className={bottom ? "max-w-lg mx-auto flex" : "flex items-center gap-1"}>
        {LINKS.map(link)}
        <button
          type="button"
          onClick={() => setChatOpen(!chatOpen)}
          aria-expanded={chatOpen}
          aria-haspopup="dialog"
          className={itemClass(chatOpen)}
        >
          <ChatBubbleLeftRightIcon className={iconClass} aria-hidden />
          <span>Coach IA</span>
        </button>
        {link(MORE)}
      </div>
    </nav>
  );
}
