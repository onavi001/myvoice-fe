import { useState } from "react";
import { useSelector } from "react-redux";
import { ChatBubbleLeftIcon } from "@heroicons/react/24/solid";
import Chatbot from "../components/Chatbot";
import { useAdMobBanner } from "../hooks/useAdMobBanner";
import { AdMobInsetContext } from "../contexts/AdMobInsetContext";
import { RootState } from "../store";
import CoachAssignmentNotifier from "./coach/CoachAssignmentNotifier";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);
  const token = useSelector((state: RootState) => state.user.token);
  const { adTopInset, adBottomInset, contentPaddingTop, contentPaddingBottom } =
    useAdMobBanner(Boolean(token));

  return (
    <AdMobInsetContext.Provider value={{ top: adTopInset, bottom: adBottomInset }}>
      <div className="min-h-screen bg-[#0A0A0A] text-white">
        <main
          className={contentPaddingBottom == null ? "pb-20" : undefined}
          style={{
            ...(contentPaddingTop != null ? { paddingTop: contentPaddingTop } : {}),
            ...(contentPaddingBottom != null ? { paddingBottom: contentPaddingBottom } : {}),
          }}
        >
          <CoachAssignmentNotifier />
          {children}
        </main>
        <button
          onClick={() => setIsChatbotOpen(true)}
          className="fixed bottom-6 right-6 bg-[#34C759] text-black p-3 rounded-full shadow-[0_0_15px_rgba(52,199,89,0.5)] hover:bg-[#2ca44e] transition-all duration-300 z-30 font-extrabold flex items-center gap-1"
        >
          <ChatBubbleLeftIcon className="w-5 h-5" />
        </button>
        {isChatbotOpen && <Chatbot onClose={() => setIsChatbotOpen(false)} />}
      </div>
    </AdMobInsetContext.Provider>
  );
}
