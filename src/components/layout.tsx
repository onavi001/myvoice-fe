import { useLocation } from "react-router-dom";
import Chatbot from "../components/Chatbot";
import CoachAssignmentNotifier from "./coach/CoachAssignmentNotifier";
import AppTabBar from "./navigation/AppTabBar";
import { showTabBar } from "./navigation/tabRoutes";
import { useAppChat } from "../contexts/AppChatContext";
import { WIDE_SCREEN_QUERY, useMediaQuery } from "../hooks/useMediaQuery";

export default function Layout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { open: chatOpen, setOpen: setChatOpen } = useAppChat();
  const wide = useMediaQuery(WIDE_SCREEN_QUERY);
  // En pantallas anchas las pestañas van en el encabezado; en el móvil, en una barra fija abajo.
  const bottomTabs = !wide && showTabBar(pathname);

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white">
      <main className={bottomTabs ? "pb-[calc(5rem+env(safe-area-inset-bottom))]" : "pb-8"}>
        <CoachAssignmentNotifier />
        {children}
      </main>
      {bottomTabs && <AppTabBar placement="bottom" />}
      {chatOpen && <Chatbot onClose={() => setChatOpen(false)} />}
    </div>
  );
}
