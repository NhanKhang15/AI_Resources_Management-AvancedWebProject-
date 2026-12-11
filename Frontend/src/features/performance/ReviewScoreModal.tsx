import { tr } from "@/i18n";
import { useEffect, useState } from "react";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";
import type { TeamMemberPerformance } from "../../api/performance";

export interface ReviewScoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  member: TeamMemberPerformance | null;
  onSave: (scores: { quality_score: number; proactive_score: number; value_score: number }) => void | Promise<void>;
}

export function ReviewScoreModal({ isOpen, onClose, member, onSave }: ReviewScoreModalProps) {
  const [quality, setQuality] = useState(50);
  const [proactive, setProactive] = useState(50);
  const [value, setValue] = useState(50);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !member) return;
    setQuality(member.quality_score ?? 50);
    setProactive(member.proactive_score ?? 50);
    setValue(member.value_score ?? 50);
  }, [isOpen, member]);

  async function handleSubmit() {
    setSaving(true);
    try {
      await onSave({ quality_score: quality, proactive_score: proactive, value_score: value });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen={isOpen} title={tr("Performance review · {{p0}}", { p0: member?.full_name ?? "" })} onClose={onClose}>
      <form className="settings-form" onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
        {[
          { label: tr("Quality"), value: quality, setValue: setQuality },
          { label: tr("Initiative"), value: proactive, setValue: setProactive },
          { label: tr("Value"), value: value, setValue: setValue },
        ].map((f) => (
          <label key={f.label}>
            {f.label}: <b>{f.value}</b>
            <input type="range" min={0} max={100} value={f.value} onChange={(e) => f.setValue(Number(e.target.value))} />
          </label>
        ))}
        <Button variant="primary" type="submit" disabled={saving}>
          {saving ? tr("Saving…") : tr("Save review")}
        </Button>
      </form>
    </Modal>
  );
}
