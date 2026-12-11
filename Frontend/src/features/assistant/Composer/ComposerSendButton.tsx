import { tr } from "@/i18n";
/**
 * ComposerSendButton
 * Nút gửi tin nhắn (↑).
 * Thẻ HTML gốc: <button class=composer-send title=Gửi>↑</button>
 * CSS gốc tham chiếu: .composer-send
 */
export interface ComposerSendButtonProps {
  onClick: () => void;
  disabled: boolean;
}

export function ComposerSendButton({ onClick, disabled }: ComposerSendButtonProps) {
  return (
    <button type="button" className="composer-send" title={tr("Send")} onClick={onClick} disabled={disabled}>
      ↑
    </button>
  );
}
