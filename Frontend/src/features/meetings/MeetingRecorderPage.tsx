import { tr } from "@/i18n";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useToast } from "../../components/ui/Toast";
import { useSpeechRecognition } from "../../hooks/useSpeechRecognition";
import {
  deleteMeetingTranscript,
  listMeetingTranscripts,
  saveMeetingTranscript,
  summarizeMeetingTranscript,
  type MeetingTranscript,
} from "../../api/meetings";

function formatSavedAt(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function MeetingRecorderPage() {
  const [searchParams] = useSearchParams();
  const companyId = searchParams.get("company_id") || "";
  const eventId = searchParams.get("event_id") || undefined;
  const { showToast } = useToast();

  const [title, setTitle] = useState("");
  const [transcriptText, setTranscriptText] = useState("");
  const [currentId, setCurrentId] = useState<string | null>(null);

  const [savedList, setSavedList] = useState<MeetingTranscript[]>([]);
  const [saving, setSaving] = useState(false);
  const [summarizing, setSummarizing] = useState(false);

  const { isSupported, isListening, interimText, error: speechError, start, stop } = useSpeechRecognition({
    onFinalResult: (text) => {
      setTranscriptText((prev) => (prev ? `${prev} ${text}` : text));
    },
  });

  // Trong lúc đang ghi, ghép thêm phần đang nói (chưa chốt) vào sau text đã
  // chốt để hiện ra ngay lập tức — không đợi tới khi nhận final result.
  const displayedTranscript =
    isListening && interimText ? (transcriptText ? `${transcriptText} ${interimText}` : interimText) : transcriptText;

  useEffect(() => {
    if (speechError) showToast(speechError, "danger");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speechError]);

  async function loadSavedList() {
    try {
      const data = await listMeetingTranscripts(eventId);
      setSavedList(data);
    } catch {
      // Fallback im lặng — danh sách biên bản không phải luồng chính.
    }
  }

  useEffect(() => {
    loadSavedList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const statusLabel = isListening ? tr("Recording…") : saving ? tr("Saving…") : summarizing ? tr("Summarising…") : tr("Ready");

  function handleToggleRecord() {
    if (isListening) {
      stop();
    } else {
      start();
    }
  }

  function handleClear() {
    setTranscriptText("");
  }

  async function handleSave() {
    if (!transcriptText.trim()) {
      showToast(tr("There's no transcript to save yet"), "danger");
      return;
    }
    if (!companyId) {
      showToast(tr("Couldn't tell which company this is. Open the recorder from the Calendar page."), "danger");
      return;
    }

    setSaving(true);
    try {
      const result = await saveMeetingTranscript({
        id: currentId || undefined,
        company_id: companyId,
        event_id: eventId,
        title: title.trim(),
        transcript_text: transcriptText,
      });
      setCurrentId(result.id);
      showToast(tr("Minutes saved"), "success");
      await loadSavedList();
    } catch (err: any) {
      showToast(err.message || tr("Couldn't save the minutes"), "danger");
    } finally {
      setSaving(false);
    }
  }

  async function handleSummarize() {
    if (!transcriptText.trim()) {
      showToast(tr("There's no transcript to summarise yet"), "danger");
      return;
    }
    if (!companyId) {
      showToast(tr("Couldn't tell which company this is. Open the recorder from the Calendar page."), "danger");
      return;
    }

    setSummarizing(true);
    try {
      let id = currentId;
      if (!id) {
        const saved = await saveMeetingTranscript({
          company_id: companyId,
          event_id: eventId,
          title: title.trim(),
          transcript_text: transcriptText,
        });
        id = saved.id;
        setCurrentId(id);
      }

      const { summary_text } = await summarizeMeetingTranscript(id);
      setTranscriptText((prev) => tr("{{p0}}\n\n--- Summary (AI) ---\n{{p1}}", { p0: prev, p1: summary_text }));
      showToast(tr("Summarised with AI"), "success");
      await loadSavedList();
    } catch (err: any) {
      showToast(err.message || tr("Couldn't summarise. Check the AI settings."), "danger");
    } finally {
      setSummarizing(false);
    }
  }

  function handleOpenSaved(item: MeetingTranscript) {
    setCurrentId(item.id);
    setTitle(item.title);
    setTranscriptText(item.transcript_text);
  }

  async function handleDeleteSaved(item: MeetingTranscript, e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await deleteMeetingTranscript(item.id);
      setSavedList((prev) => prev.filter((t) => t.id !== item.id));
      if (currentId === item.id) setCurrentId(null);
      showToast(tr("Minutes deleted"), "success");
    } catch (err: any) {
      showToast(err.message || tr("Couldn't delete the minutes"), "danger");
    }
  }

  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: "32px 20px 60px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
        <span style={{ fontSize: 22 }}>🎙️</span>
        <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>{tr("Meeting recorder & summary")}</h1>
      </div>
      <p style={{ color: "var(--muted)", fontSize: 13.5, marginTop: 4, marginBottom: 20 }}>
        {tr("Transcribe right in the browser (nothing to install) and get a summary after the meeting.")}{" "}
        <Link to="/calendar" style={{ color: "var(--brand)", fontWeight: 600 }}>
          {tr("← Back to Calendar")}
        </Link>
      </p>

      <div
        style={{
          background: "var(--panel)",
          border: "1px solid var(--line)",
          borderRadius: 14,
          padding: 18,
          marginBottom: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <input
            type="text"
            placeholder={tr("Meeting name… (e.g. CRM project review 08/07)")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{
              flex: 1,
              padding: "9px 12px",
              borderRadius: 10,
              border: "1px solid var(--line)",
              background: "var(--bg)",
              fontSize: 13.5,
              color: "var(--text)",
            }}
          />
          <span style={{ fontSize: 12.5, color: "var(--muted)", whiteSpace: "nowrap" }}>{statusLabel}</span>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          <button
            type="button"
            onClick={handleToggleRecord}
            disabled={!isSupported}
            className="btn btn-primary"
            style={{ opacity: isSupported ? 1 : 0.5 }}
          >
            {isListening ? tr("Stop recording") : tr("Start recording")}
          </button>
          <button type="button" onClick={handleClear} className="btn">
            {tr("Clear")}
          </button>
          <button type="button" onClick={handleSummarize} disabled={summarizing} className="btn">
            {tr("Summarise (AI)")}
          </button>
          <button type="button" onClick={handleSave} disabled={saving} className="btn">
            {tr("Save")}
          </button>
        </div>

        <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--muted)", marginBottom: 6 }}>
          {tr("Transcript (editable)")}
        </div>
        <textarea
          value={displayedTranscript}
          onChange={(e) => setTranscriptText(e.target.value)}
          placeholder={tr("Click 'Start recording' and speak; the words appear here… (works best in Chrome, Edge and Android)")}
          rows={9}
          style={{
            width: "100%",
            padding: "10px 12px",
            borderRadius: 10,
            border: "1px solid var(--line)",
            background: "var(--bg)",
            fontSize: 13.5,
            color: "var(--text)",
            resize: "vertical",
          }}
        />

        <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 10, marginBottom: 0 }}>
          {tr("Uses your browser's microphone to transcribe live (free). AI summaries need an AI key in Settings. Google Meet and NotebookLM can be connected once the company has an API key.")}
        </p>
      </div>

      <div
        style={{
          background: "var(--panel)",
          border: "1px solid var(--line)",
          borderRadius: 14,
          padding: 18,
        }}
      >
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>{tr("Saved minutes (")}{savedList.length})</div>

        {savedList.length === 0 ? (
          <div style={{ fontSize: 13, color: "var(--muted)" }}>{tr("No saved minutes yet")}</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {savedList.map((item) => (
              <div
                key={item.id}
                onClick={() => handleOpenSaved(item)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 6px",
                  borderRadius: 8,
                  cursor: "pointer",
                  borderBottom: "1px solid var(--line)",
                }}
              >
                <span style={{ fontSize: 15 }}>🎙️</span>
                <span style={{ flex: 1, fontSize: 13.5, fontWeight: 600, color: "var(--text)" }}>{item.title || tr("(Untitled)")}</span>
                <span style={{ fontSize: 12, color: "var(--muted)", whiteSpace: "nowrap" }}>
                  {formatSavedAt(item.created_at)} · {item.char_count} characters
                </span>
                <button
                  type="button"
                  onClick={(e) => handleDeleteSaved(item, e)}
                  aria-label={tr("Delete minutes")}
                  style={{ border: "none", background: "none", cursor: "pointer", fontSize: 13, color: "var(--muted)" }}
                >
                  🗑️
                </button>
                <span style={{ color: "var(--muted)" }}>›</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
