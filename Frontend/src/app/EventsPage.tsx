import { tr } from "@/i18n";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppShellPage } from "../layout/AppShellPage";
import { Button } from "../components/ui/Button";
import { EventGrid } from "../features/events/EventGrid";
import { CreateEventModal, type CreateEventData } from "../features/events/CreateEventModal";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../auth/AuthContext";
import { getCommunityEvents, createCommunityEvent, type CommunityEventItem } from "../api/communityEvents";

export function EventsPage() {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [events, setEvents] = useState<CommunityEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!companyId) return;
    getCommunityEvents(companyId)
      .then(setEvents)
      .catch(() => showToast(tr("Couldn't load events"), "danger"))
      .finally(() => setLoading(false));
  }, [companyId, showToast]);

  async function handleCreate(data: CreateEventData) {
    if (!companyId) return;
    const event = await createCommunityEvent(companyId, data);
    setEvents((prev) => [event, ...prev]);
    showToast(tr("Event created"), "success");
  }

  return (
    <AppShellPage initialNavId="events">
      <div className="page-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1>{tr("Events")}</h1>
          <p className="page-sub">{tr("Company and community events: registration, guest lists and check-in.")}</p>
        </div>
        <Button variant="primary" onClick={() => setModalOpen(true)}>
          {tr("New event")}
        </Button>
      </div>

      {loading ? (
        <p className="muted">{tr("Loading…")}</p>
      ) : (
        <EventGrid events={events} onSelectEvent={(ev) => navigate(`/events/${ev.id}`)} />
      )}

      <CreateEventModal isOpen={modalOpen} onClose={() => setModalOpen(false)} onCreate={handleCreate} />
    </AppShellPage>
  );
}
