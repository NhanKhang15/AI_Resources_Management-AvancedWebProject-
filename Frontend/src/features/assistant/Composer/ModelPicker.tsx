import { tr } from "@/i18n";
import type { AiModelOption, AiProvider } from "../../../api/assistant";

/**
 * ModelPicker
 * Chọn model AI trả lời trong khung chat: Gemini (Cloud), Llama 3.3 70B (Groq) hoặc Local (Ollama).
 * Model chưa cấu hình trên máy chủ thì hiện mờ, không chọn được.
 */
export interface ModelPickerProps {
  models: AiModelOption[];
  value: AiProvider;
  onChange: (provider: AiProvider) => void;
  disabled?: boolean;
}


export function ModelPicker({ models, value, onChange, disabled }: ModelPickerProps) {
  if (models.length === 0) return null;

  return (
    <div className="model-picker" role="radiogroup" aria-label={tr("Choose AI model")}>
      <span className="model-picker-label">{tr("Model:")}</span>
      {models.map((m) => (
        <button
          key={m.id}
          type="button"
          role="radio"
          aria-checked={value === m.id}
          className={`model-picker-opt${value === m.id ? " active" : ""}`}
          disabled={disabled || !m.available}
          title={m.available ? `${m.label} (${m.location})` : tr("{{p0}} isn't configured on the server", { p0: m.location })}
          onClick={() => onChange(m.id)}
        >
          {m.label}
          <span className="model-picker-loc">{m.location}</span>
        </button>
      ))}
    </div>
  );
}
