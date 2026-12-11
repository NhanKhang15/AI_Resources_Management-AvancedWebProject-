import { tr } from "@/i18n";
import type { ClientItem, ClientStatus, StageStatus } from "../../api/clients";
import { Avatar } from "../../components/ui/Avatar";
import { Chip } from "../../components/ui/Chip";

interface ClientListProps {
  clients: ClientItem[];
  selectedId: string | null;
  onSelect: (client: ClientItem) => void;
}

const STATUS_CHIP_MAP: Record<ClientStatus, { label: string; variant: "default" | "todo" | "in_progress" | "done"; color?: string }> = {
  lead: { label: tr("Lead"), variant: "in_progress" },
  active: { label: tr("Active"), variant: "todo" },
  closed: { label: tr("Won"), variant: "done" },
  lost: { label: tr("Lost"), variant: "default", color: "#EF4444" },
};

const STAGE_DOT_COLORS: Record<StageStatus, string> = {
  done: "#10B981",
  doing: "var(--green-700)",
  pending: "#D3D3CA",
};

const STAGE_KEYS = ["rnd", "define", "suggest", "solution"] as const;

export function ClientList({ clients, selectedId, onSelect }: ClientListProps) {
  return (
    <div className="cl-list">
      {clients.map((client) => {
        const statusMeta = STATUS_CHIP_MAP[client.status];

        return (
          <a
            key={client.id}
            className={`cl-card ${client.id === selectedId ? "on" : ""}`}
            href={`#client-${client.id}`}
            onClick={(e) => {
              e.preventDefault();
              onSelect(client);
            }}
          >
            <div className="cl-card-top">
              <span className="cl-name">{client.name}</span>
              <Chip label={statusMeta.label} variant={statusMeta.variant} color={statusMeta.color} />
            </div>
            <div className="cl-card-meta">
              <span className="cl-dots">
                {STAGE_KEYS.map((key) => (
                  <i key={key} style={{ background: STAGE_DOT_COLORS[client.stages[key]] }} title={`${key}: ${client.stages[key]}`} />
                ))}
              </span>
            </div>
            <div className="cl-card-owner">
              <Avatar name={client.owner_name || "?"} size={20} />
              <span>{client.owner_name || tr("Unassigned")}</span>
              <span className="muted">{tr("· owner")}</span>
            </div>
          </a>
        );
      })}
    </div>
  );
}
