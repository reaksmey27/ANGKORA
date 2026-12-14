import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Copy,
  Eye,
  Pencil,
  Plus,
  Power,
  Trash2,
} from "lucide-react";
import { adminSupabase } from "../../../services/adminSupabase";
import {
  EventFormDialog,
  EventStatus,
  EventThemePreview,
  formatEventDate,
} from "../components/AdminEventFormDialog";
import { listAdminThemeTemplates, saveAdminThemeTemplate } from "../../../services/adminThemeTemplates";
import {
  activateAdminEventNow,
  createAdminEvent,
  deleteAdminEvent,
  duplicateAdminEvent,
  filterAdminEvents,
  getEventStatus,
  listAdminEvents,
  listEventProducts,
  MAX_EVENT_IMAGE_SIZE,
  setAdminEventEnabled,
  updateAdminEvent,
  validateEventImage,
} from "../../../services/adminEvents";
import {
  EVENT_TEMPLATES,
} from "../../../utils/eventThemes";

function EventPreviewDialog({ event, onClose, onEdit }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-preview-title"
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
      >
        <header className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669]">
              Event preview · {event.template_key}
            </p>
            <h2 id="event-preview-title" className="mt-1 font-display text-xl font-bold">
              {event.name}
            </h2>
            <p lang="km" className="mt-1 text-sm text-stone-600">{event.name_km}</p>
          </div>
          <button type="button" aria-label="Close preview" onClick={onClose} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100">
            <X className="h-5 w-5" />
          </button>
        </header>
        <EventThemePreview
          theme={event.theme_settings}
          name={event.name}
          description={event.description}
          imageUrl={event.bannerImageUrl}
        />
        <p className="mt-4 text-xs leading-5 text-stone-500">
          {formatEventDate(event.starts_at)} – {formatEventDate(event.ends_at)}
        </p>
        <footer className="mt-5 flex justify-end gap-3 border-t border-stone-200 pt-4">
          <button type="button" onClick={onClose} className="min-h-10 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700">
            Close
          </button>
          <button type="button" onClick={onEdit} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white">
            <Pencil className="h-4 w-4" />
            Edit event
          </button>
        </footer>
      </section>
    </div>
  );
}

function DeleteEventDialog({ event, deleting, onClose, onConfirm }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-event-title"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
      >
        <h2 id="delete-event-title" className="font-display text-lg font-bold">Delete event?</h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Delete <strong>{event.name}</strong>? This removes its schedule and selected products. Shared banner images are kept while another event uses them.
        </p>
        <footer className="mt-6 flex justify-end gap-3">
          <button type="button" disabled={deleting} onClick={onClose} className="min-h-10 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700 disabled:opacity-50">
            Cancel
          </button>
          <button type="button" disabled={deleting} onClick={onConfirm} className="min-h-10 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-50">
            {deleting ? "Deleting…" : "Delete event"}
          </button>
        </footer>
      </section>
    </div>
  );
}

function EventSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="h-56 animate-pulse rounded-2xl border border-stone-200 bg-white p-4">
          <div className="h-28 rounded-xl bg-stone-200" />
          <div className="mt-4 h-4 w-2/3 rounded bg-stone-200" />
          <div className="mt-2 h-3 w-1/2 rounded bg-stone-200" />
        </div>
      ))}
    </div>
  );
}

function AdminEventsPage() {
  const [events, setEvents] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [busyEventId, setBusyEventId] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [templates, setTemplates] = useState(EVENT_TEMPLATES.filter((template) => template.key !== "custom"));

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([listAdminEvents(adminSupabase), listEventProducts(adminSupabase), listAdminThemeTemplates(adminSupabase)])
      .then(([eventRows, productRows, templateRows]) => {
        if (active) {
          setEvents(eventRows);
          setProducts(productRows);
          if (templateRows.length) setTemplates(templateRows);
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Unable to load events.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const filteredEvents = useMemo(() => {
    const searched = filterAdminEvents(events, search);
    if (statusFilter === "all") return searched;
    return searched.filter(
      (event) => getEventStatus(event).toLowerCase() === statusFilter,
    );
  }, [events, search, statusFilter]);

  const handleSave = async ({ form, imageFile }) => {
    setError("");
    setNotice(null);
    if (dialog?.event) {
      const result = await updateAdminEvent(
        adminSupabase,
        dialog.event.id,
        form,
        imageFile,
      );
      setNotice({
        type: result.warning ? "warning" : "success",
        message: result.warning
          ? `Event saved. ${result.warning}`
          : "Event updated successfully.",
      });
    } else {
      await createAdminEvent(adminSupabase, form, imageFile);
      setNotice({ type: "success", message: "Event created successfully." });
    }
    setDialog(null);
    setReloadKey((key) => key + 1);
  };

  const handleSaveTemplate = async (form) => {
    try {
      const saved = await saveAdminThemeTemplate(adminSupabase, {
        name: form.name,
        nameKm: form.name_km,
        description: form.description,
        descriptionKm: form.description_km,
        theme: form.theme_settings,
      }, { asNew: true });
      setTemplates((current) => [...current.filter((item) => item.key !== saved.key), saved].sort((a, b) => a.name.localeCompare(b.name)));
      setNotice({ type: "success", message: `${saved.name} saved as a reusable theme template.` });
    } catch (saveError) {
      setError(saveError.message || "Unable to save theme template.");
    }
  };

  const handleToggleActive = async (event) => {
    setBusyEventId(event.id);
    setError("");
    setNotice(null);
    try {
      await setAdminEventEnabled(adminSupabase, event.id, !event.is_active);
      setNotice({
        type: "success",
        message: event.is_active
          ? "Event deactivated. The default marketplace theme will be used when no other event is active."
          : "Event enabled. It will activate automatically during its scheduled window.",
      });
      setReloadKey((key) => key + 1);
    } catch (statusError) {
      setError(statusError.message || "Unable to update event status.");
    } finally {
      setBusyEventId("");
    }
  };

  const handleActivateNow = async (event) => {
    setBusyEventId(event.id);
    setError("");
    setNotice(null);
    try {
      await activateAdminEventNow(adminSupabase, event.id);
      setNotice({
        type: "success",
        message: "Event activated immediately using the server schedule.",
      });
      setReloadKey((key) => key + 1);
    } catch (activationError) {
      setError(activationError.message || "Unable to activate event now.");
    } finally {
      setBusyEventId("");
    }
  };

  const handleDuplicate = async (event) => {
    setBusyEventId(event.id);
    setError("");
    setNotice(null);
    try {
      await duplicateAdminEvent(adminSupabase, event);
      setNotice({
        type: "success",
        message: "Event duplicated as a disabled draft.",
      });
      setReloadKey((key) => key + 1);
    } catch (duplicateError) {
      setError(duplicateError.message || "Unable to duplicate event.");
    } finally {
      setBusyEventId("");
    }
  };

  const handleDelete = async () => {
    if (!dialog?.event) return;
    setDeleting(true);
    setError("");
    setNotice(null);
    try {
      const warning = await deleteAdminEvent(adminSupabase, dialog.event);
      setDialog(null);
      setNotice({
        type: warning ? "warning" : "success",
        message: warning || "Event deleted successfully.",
      });
      setReloadKey((key) => key + 1);
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete event.");
      setDialog(null);
    } finally {
      setDeleting(false);
    }
  };

  const openEdit = (event) => setDialog({ type: "edit", event });
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#059669]">
            Marketplace content
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Events
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
            Manage marketplace events and promotions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDialog({ type: "create", event: null })}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white hover:bg-[#047857]"
        >
          <Plus className="h-4 w-4" />
          Create event
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs font-medium text-stone-500">Saved events</p>
          <p className="mt-1 text-2xl font-bold text-stone-900">{events.length}</p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs font-medium text-stone-500">Live now</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {events.filter((event) => getEventStatus(event) === "Live").length}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs font-medium text-stone-500">Scheduled</p>
          <p className="mt-1 text-2xl font-bold text-blue-700">
            {events.filter((event) => getEventStatus(event) === "Scheduled").length}
          </p>
        </div>
      </div>

      {notice && (
        <p
          role="status"
          className={`rounded-xl border p-3 text-sm ${
            notice.type === "warning"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {notice.message}
        </p>
      )}
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <span>{error}</span>
          <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="font-semibold underline underline-offset-2">
            Retry
          </button>
        </div>
      )}

      <section aria-label="Filter events" className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search events"
            placeholder="Search events in English or Khmer"
            className="min-h-11 w-full rounded-xl border border-stone-300 pl-10 pr-3 text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter event status"
          className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-700 outline-none focus:border-[#059669]"
        >
          <option value="all">All statuses</option>
          <option value="live">Live</option>
          <option value="scheduled">Scheduled</option>
          <option value="disabled">Disabled</option>
          <option value="expired">Expired</option>
        </select>
        <p className="text-sm text-stone-500 sm:ml-auto">
          {filteredEvents.length} {filteredEvents.length === 1 ? "event" : "events"}
          {search.trim() && " found"}
        </p>
      </section>

      {loading ? (
        <EventSkeleton />
      ) : events.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
          <CalendarDays className="mx-auto h-9 w-9 text-stone-400" />
          <h2 className="mt-3 font-display text-lg font-bold text-stone-900">No events yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-stone-600">
            Create an event from a Cambodian holiday or promotion template. Its scheduled theme will be applied to the marketplace automatically.
          </p>
          <button
            type="button"
            onClick={() => setDialog({ type: "create", event: null })}
            className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#059669] px-4 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Create your first event
          </button>
        </section>
      ) : filteredEvents.length === 0 ? (
        <p className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          No events match these filters.
        </p>
      ) : (
        <section aria-label="Events list" className="grid gap-4 lg:grid-cols-2">
          {filteredEvents.map((event) => {
            const status = getEventStatus(event);
            const busy = busyEventId === event.id;
            return (
              <article key={event.id} className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
                <div className="relative h-36 bg-gradient-to-br from-stone-100 to-stone-200">
                  {event.bannerImageUrl ? (
                    <img src={event.bannerImageUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-stone-400">
                      <Sparkles className="h-8 w-8" />
                    </div>
                  )}
                  <div className="absolute left-3 top-3">
                    <EventStatus status={status} />
                  </div>
                  <span className="absolute right-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
                    {getEventTemplate(event.template_key).name}
                  </span>
                </div>
                <div className="space-y-4 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-display text-lg font-bold text-stone-900">{event.name}</h2>
                      <p lang="km" className="mt-0.5 text-sm text-stone-600">{event.name_km}</p>
                      {event.description && (
                        <p className="mt-2 line-clamp-2 text-sm leading-5 text-stone-600">{event.description}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button type="button" aria-label={`Preview ${event.name}`} onClick={() => setDialog({ type: "preview", event })} className="rounded-lg border border-stone-200 p-2 text-stone-600 hover:bg-stone-50">
                        <Eye className="h-4 w-4" />
                      </button>
                      <button type="button" aria-label={`Edit ${event.name}`} onClick={() => openEdit(event)} className="rounded-lg border border-stone-200 p-2 text-stone-600 hover:bg-stone-50">
                        <Pencil className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-xl bg-stone-50 px-3 py-2.5 text-xs text-stone-600">
                    <p className="flex items-center gap-2">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                      <span>{formatEventDate(event.starts_at)} – {formatEventDate(event.ends_at)}</span>
                    </p>
                    <p>{event.selected_product_ids?.length ?? 0} selected featured products</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={busy} onClick={() => status === "Expired" ? openEdit(event) : void handleToggleActive(event)} className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold disabled:opacity-50 ${event.is_active ? "border border-amber-300 text-amber-800 hover:bg-amber-50" : status === "Expired" ? "border border-stone-300 text-stone-700 hover:bg-stone-50" : "bg-emerald-700 text-white hover:bg-emerald-800"}`}>
                        <Power className="h-3.5 w-3.5" />
                        {busy ? "Saving…" : event.is_active ? "Deactivate" : status === "Expired" ? "Edit schedule" : "Activate"}
                      </button>
                      {status === "Scheduled" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleActivateNow(event)}
                          className="min-h-9 rounded-lg border border-[#059669]/30 px-3 text-xs font-semibold text-[#059669] hover:bg-[#059669]/5 disabled:opacity-50"
                        >
                          Activate now
                        </button>
                      )}
                      <button type="button" disabled={busy} onClick={() => void handleDuplicate(event)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-stone-300 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50">
                        <Copy className="h-3.5 w-3.5" />
                        Duplicate
                      </button>
                    </div>
                    <button type="button" aria-label={`Delete ${event.name}`} onClick={() => setDialog({ type: "delete", event })} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-red-700 hover:bg-red-50">
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {dialog?.type === "create" && (
          <EventFormDialog
          initialTemplate={dialog.templateKey}
          templates={templates}
          products={products}
          onClose={() => setDialog(null)}
          onSave={handleSave}
          onSaveTemplate={handleSaveTemplate}
        />
      )}
      {dialog?.type === "edit" && (
        <EventFormDialog
          event={dialog.event}
          templates={templates}
          products={products}
          onClose={() => setDialog(null)}
          onSave={handleSave}
        />
      )}
      {dialog?.type === "preview" && (
        <EventPreviewDialog
          event={dialog.event}
          onClose={() => setDialog(null)}
          onEdit={() => openEdit(dialog.event)}
        />
      )}
      {dialog?.type === "delete" && (
        <DeleteEventDialog
          event={dialog.event}
          deleting={deleting}
          onClose={() => setDialog(null)}
          onConfirm={() => void handleDelete()}
        />
      )}
    </div>
  );
}

export { AdminEventsPage };
