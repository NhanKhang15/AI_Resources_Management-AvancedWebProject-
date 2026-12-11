import { tr } from "@/i18n";
import { GlyphIcon } from "../../../components/ui/GlyphIcon";
const SUGGESTIONS = [
  tr("Overdue tasks"),
  tr("Today's tasks"),
  tr("Upcoming meetings"),
  tr("Project progress"),
  tr("Revenue this month?"),
  tr("New clients this month?"),
  tr("Open job posts?"),
  tr("Who hasn't finished onboarding?"),
  tr("Which proposals need approval?"),
  tr("Assign … to …"),
];

/**
 * ChatWelcome
 * Trạng thái rỗng của khung chat: giới thiệu trợ lý AI + gợi ý câu hỏi nhanh
 * (bấm để gửi luôn). Thiết kế mới, không có markup gốc tương ứng.
 * CSS: .chat-welcome, .chat-suggestions, .chat-suggestion
 */
export interface ChatWelcomeProps {
  onSuggestion: (text: string) => void;
}

export function ChatWelcome({ onSuggestion }: ChatWelcomeProps) {
  return (
    <div className="chat-row assistant">
      <div className="chat-avatar chat-avatar-bot" aria-hidden="true"><GlyphIcon glyph="🤖" size={16} /></div>
      <div className="chat-bubble assistant chat-welcome">
        <div className="chat-welcome-text">
          {tr("I'm your AI assistant. Ask me")}{" "}<b>{tr("anything about the company")}</b> {tr("(numbers, tasks, people) or ask me to draft or analyse something. For example:")}
        </div>
        <div className="chat-suggestions">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              className="chat-suggestion"
              onClick={() => onSuggestion(s)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
