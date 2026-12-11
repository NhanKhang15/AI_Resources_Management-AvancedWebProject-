import { tr } from "@/i18n";
/**
 * ComposerMicButton
 * Ra lệnh bằng giọng nói.
 * Thẻ HTML gốc: <button class=composer-mic title="Voice input">🎤</button>
 * CSS gốc tham chiếu: .composer-mic, .composer-mic.recording
 */
export interface ComposerMicButtonProps {
  recording: boolean;
  onClick: () => void;
}

export function ComposerMicButton({ recording, onClick }: ComposerMicButtonProps) {
  return (
    <button
      type="button"
      className={`composer-mic${recording ? " recording" : ""}`}
      title={tr("Voice input")}
      onClick={onClick}
    >
      🎤
    </button>
  );
}
