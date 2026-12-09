import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  Camera,
  CheckCircle2,
  Edit3,
  ExternalLink,
  ImagePlus,
  PauseCircle,
  PlayCircle,
  Plus,
  QrCode,
  ScanLine,
  Search,
  Sparkles,
  Ticket,
  Trash2,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import { CATEGORY_META, apiRequest, formatFullDateTime, formatPrice } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

function toLocalInputValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

function defaultFormState() {
  const start = new Date();
  start.setDate(start.getDate() + 7);
  start.setHours(19, 0, 0, 0);
  const end = new Date(start.getTime() + 3 * 3600 * 1000);

  return {
    id: null,
    title: '',
    subtitle: '',
    description: '',
    category: 'concerts',
    venueName: '',
    address: '',
    city: '',
    startDate: toLocalInputValue(start.toISOString()),
    endDate: toLocalInputValue(end.toISOString()),
    allowCancellation: true,
    cancellationDeadlineHours: 24,
    status: 'published',
    highlightsText: 'Mobile QR Entry, Accessible Venue',
    images: [],
    tiers: [
      { name: 'General Admission', description: 'Standard entry ticket', price: '35', totalQuantity: 100, salesPaused: false },
      { name: 'VIP Pass', description: 'Priority entry & lounge access', price: '85', totalQuantity: 25, salesPaused: false },
    ],
  };
}

export default function OrganizerPage() {
  const { user, loading: authLoading, openAuthModal, upgradeToOrganizer } = useAuth();

  const [tab, setTab] = useState('events'); // 'events' | 'create' | 'checkin'
  const [myEvents, setMyEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  // Upgrade form for attendees
  const [upgradeName, setUpgradeName] = useState('');
  const [upgradeBio, setUpgradeBio] = useState('');
  const [upgradeBusy, setUpgradeBusy] = useState(false);
  const [upgradeError, setUpgradeError] = useState('');

  // Create / Edit event form
  const [form, setForm] = useState(defaultFormState);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingEvent, setSavingEvent] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Check-in & Attendees
  const [selectedEventId, setSelectedEventId] = useState('');
  const [attendees, setAttendees] = useState([]);
  const [loadingAttendees, setLoadingAttendees] = useState(false);
  const [attendeeSearch, setAttendeeSearch] = useState('');
  const [qrInput, setQrInput] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [scanningBusy, setScanningBusy] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraMessage, setCameraMessage] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const loadOrganizerEvents = useCallback(async () => {
    if (!user || user.role !== 'organizer') return;
    setLoadingEvents(true);
    try {
      const data = await apiRequest('/api/organizer/events');
      const list = data.events || [];
      setMyEvents(list);
      if (list.length > 0 && !selectedEventId) {
        setSelectedEventId(String(list[0].id));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingEvents(false);
    }
  }, [user, selectedEventId]);

  useEffect(() => {
    loadOrganizerEvents();
  }, [loadOrganizerEvents]);

  const loadAttendees = useCallback(async (evId) => {
    if (!evId || !user || user.role !== 'organizer') return;
    setLoadingAttendees(true);
    try {
      const data = await apiRequest(`/api/organizer/events/${evId}/attendees`);
      setAttendees(data.tickets || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAttendees(false);
    }
  }, [user]);

  useEffect(() => {
    if (tab === 'checkin' && selectedEventId) {
      loadAttendees(selectedEventId);
    }
  }, [tab, selectedEventId, loadAttendees]);

  // Stop camera stream on unmount or tab switch
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  async function handleUpgrade(e) {
    e.preventDefault();
    setUpgradeBusy(true);
    setUpgradeError('');
    try {
      await upgradeToOrganizer({ organizerName: upgradeName, organizerBio: upgradeBio });
    } catch (err) {
      setUpgradeError(err.message || 'Could not upgrade account.');
    } finally {
      setUpgradeBusy(false);
    }
  }

  async function handlePhotoUpload(e) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingImage(true);
    setFormError('');
    try {
      const uploaded = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append('image', file);
        const data = await apiRequest('/api/uploads', { method: 'POST', body: fd });
        uploaded.push({ url: data.url, caption: file.name.replace(/\.[^.]+$/, '') });
      }
      setForm((prev) => ({
        ...prev,
        images: [...prev.images, ...uploaded],
      }));
    } catch (err) {
      setFormError(err.message || 'Image upload failed.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  }

  function startEditEvent(ev) {
    setForm({
      id: ev.id,
      title: ev.title,
      subtitle: ev.subtitle || '',
      description: ev.description,
      category: ev.category,
      venueName: ev.venueName,
      address: ev.address,
      city: ev.city,
      startDate: toLocalInputValue(ev.startDate),
      endDate: toLocalInputValue(ev.endDate),
      allowCancellation: ev.allowCancellation,
      cancellationDeadlineHours: ev.cancellationDeadlineHours,
      status: ev.status,
      highlightsText: (ev.highlights || []).join(', '),
      images: (ev.images || []).map((img) => ({ url: img.url, caption: img.caption || '' })),
      tiers: (ev.tiers || []).map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description || '',
        price: String(t.priceCents / 100),
        totalQuantity: t.totalQuantity,
        remainingQuantity: t.remainingQuantity,
        salesPaused: t.salesPaused,
      })),
    });
    setFormError('');
    setFormSuccess('');
    setTab('create');
  }

  async function handleSaveEvent(e) {
    e.preventDefault();
    setSavingEvent(true);
    setFormError('');
    setFormSuccess('');

    try {
      const payload = {
        title: form.title,
        subtitle: form.subtitle,
        description: form.description,
        category: form.category,
        venueName: form.venueName,
        address: form.address,
        city: form.city,
        startDate: new Date(form.startDate).toISOString(),
        endDate: new Date(form.endDate).toISOString(),
        allowCancellation: form.allowCancellation,
        cancellationDeadlineHours: Number(form.cancellationDeadlineHours) || 0,
        status: form.status,
        highlights: form.highlightsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        coverImage: form.images[0]?.url || undefined,
        images: form.images,
        tiers: form.tiers.map((t) => ({
          ...(t.id ? { id: t.id } : {}),
          name: t.name,
          description: t.description,
          priceCents: Math.max(0, Math.round((Number(t.price) || 0) * 100)),
          totalQuantity: Number(t.totalQuantity) || 1,
          salesPaused: Boolean(t.salesPaused),
        })),
      };

      if (form.id) {
        await apiRequest(`/api/organizer/events/${form.id}`, {
          method: 'PUT',
          body: payload,
        });
        setFormSuccess('Event updated successfully!');
      } else {
        const created = await apiRequest('/api/organizer/events', {
          method: 'POST',
          body: payload,
        });
        setFormSuccess(`Event "${created.event.title}" published to Evently!`);
        setSelectedEventId(String(created.event.id));
      }

      await loadOrganizerEvents();
      setForm(defaultFormState());
      setTab('events');
    } catch (err) {
      setFormError(err.message || 'Could not save event.');
    } finally {
      setSavingEvent(false);
    }
  }

  async function toggleTierPause(ev, tier) {
    try {
      await apiRequest(`/api/organizer/events/${ev.id}`, {
        method: 'PUT',
        body: {
          tiers: ev.tiers.map((t) =>
            t.id === tier.id ? { ...t, salesPaused: !t.salesPaused } : t
          ),
        },
      });
      await loadOrganizerEvents();
    } catch (err) {
      alert(err.message);
    }
  }

  async function verifyCode(codeToCheck) {
    const cleaned = String(codeToCheck || '').trim();
    if (!cleaned) return;
    setScanningBusy(true);
    try {
      const result = await apiRequest('/api/organizer/checkin/verify', {
        method: 'POST',
        body: {
          code: cleaned,
          eventId: selectedEventId ? Number(selectedEventId) : null,
        },
      });
      setScanResult(result);
      if (selectedEventId) await loadAttendees(selectedEventId);
      await loadOrganizerEvents();
    } catch (err) {
      setScanResult({
        valid: false,
        status: 'error',
        message: err.message || 'Verification failed.',
      });
    } finally {
      setScanningBusy(false);
    }
  }

  async function startCameraScanner() {
    setCameraMessage('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraMessage('Camera API unavailable in this browser. Paste or click "Scan at Gate" below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);

      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              setQrInput(codes[0].rawValue);
              await verifyCode(codes[0].rawValue);
              stopCamera();
              return;
            }
          } catch {
            // ignore frame detection error
          }
          if (streamRef.current) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      } else {
        setCameraMessage('Live camera preview active. Your browser lacks BarcodeDetector — enter or paste QR code below.');
      }
    } catch {
      setCameraMessage('Camera permission denied or no webcam found. Use manual code / quick gate check-in below.');
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-56 animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-600 to-rose-500 text-white shadow-lg">
          <Briefcase className="h-8 w-8" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold text-slate-900">Evently Organizer Studio</h1>
        <p className="mt-2 text-sm text-slate-600">
          Publish events, upload photo galleries, control ticket tiers, monitor registrations, and verify
          guest QR codes at the entrance.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="rounded-full bg-gradient-to-r from-rose-500 to-violet-600 px-6 py-3 text-sm font-bold text-white shadow-md"
          >
            Sign In as Organizer
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700"
          >
            Create Organizer Account
          </button>
        </div>
      </div>
    );
  }

  if (user.role !== 'organizer') {
    return (
      <div className="mx-auto max-w-xl px-4 py-14">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-violet-600">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
            Become an Evently Organizer
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Upgrade your account ({user.email}) to publish events, upload photos, and scan entrance QR passes.
          </p>

          {upgradeError && (
            <div className="mt-4 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {upgradeError}
            </div>
          )}

          <form onSubmit={handleUpgrade} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Organizer / Brand Name
              </label>
              <input
                type="text"
                required
                value={upgradeName}
                onChange={(e) => setUpgradeName(e.target.value)}
                placeholder="e.g., Horizon Live Events"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Bio / Description</label>
              <textarea
                rows={3}
                value={upgradeBio}
                onChange={(e) => setUpgradeBio(e.target.value)}
                placeholder="Tell attendees about your events..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={upgradeBusy}
              className="w-full rounded-xl bg-gradient-to-r from-rose-500 to-violet-600 py-3 text-sm font-bold text-white shadow-md"
            >
              {upgradeBusy ? 'Activating...' : 'Activate Organizer Studio'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const totalSold = myEvents.reduce((sum, e) => sum + (e.stats?.activeTickets || 0), 0);
  const totalCheckedIn = myEvents.reduce((sum, e) => sum + (e.stats?.checkedInCount || 0), 0);
  const totalRevenue = myEvents.reduce((sum, e) => sum + (e.stats?.revenueCents || 0), 0);

  const selectedEvent = myEvents.find((e) => String(e.id) === String(selectedEventId));
  const filteredAttendees = attendees.filter((a) => {
    const q = attendeeSearch.trim().toLowerCase();
    if (!q) return true;
    return [a.holderName, a.attendeeEmail, a.ticketCode, a.bookingCode, a.tierName]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Studio Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700">
            <Briefcase className="h-3.5 w-3.5" />
            Organizer Studio · {user.organizerName || user.name}
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">
            Manage Events &amp; Entrance Check-In
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setTab('events');
            }}
            className={`flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold transition ${
              tab === 'events'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            My Events ({myEvents.length})
          </button>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              setForm(defaultFormState());
              setFormError('');
              setFormSuccess('');
              setTab('create');
            }}
            className={`flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold transition ${
              tab === 'create'
                ? 'bg-gradient-to-r from-rose-500 to-violet-600 text-white shadow-md'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Plus className="h-4 w-4" />
            Publish Event
          </button>

          <button
            type="button"
            onClick={() => setTab('checkin')}
            className={`flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold transition ${
              tab === 'checkin'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <QrCode className="h-4 w-4" />
            Entrance QR Check-In
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold text-slate-400 uppercase">Published Events</div>
          <div className="mt-1 font-display text-3xl font-extrabold text-slate-900">{myEvents.length}</div>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold text-slate-400 uppercase">Registered Tickets</div>
          <div className="mt-1 font-display text-3xl font-extrabold text-rose-600">{totalSold}</div>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold text-slate-400 uppercase">Checked In at Gate</div>
          <div className="mt-1 font-display text-3xl font-extrabold text-emerald-600">{totalCheckedIn}</div>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-bold text-slate-400 uppercase">Gross Ticket Sales</div>
          <div className="mt-1 font-display text-3xl font-extrabold text-violet-600">
            {formatPrice(totalRevenue)}
          </div>
        </div>
      </div>

      {formSuccess && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
          {formSuccess}
        </div>
      )}

      {/* TAB 1: MY EVENTS */}
      {tab === 'events' && (
        <div className="space-y-4">
          {loadingEvents ? (
            <div className="h-44 animate-pulse rounded-3xl bg-slate-200/70" />
          ) : myEvents.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <h3 className="font-display text-xl font-bold text-slate-900">No events published yet</h3>
              <p className="mt-1 text-sm text-slate-500">Create your first event to start selling QR tickets.</p>
              <button
                type="button"
                onClick={() => setTab('create')}
                className="mt-4 rounded-full bg-rose-600 px-5 py-2.5 text-xs font-bold text-white"
              >
                Publish Your First Event
              </button>
            </div>
          ) : (
            myEvents.map((ev) => {
              const cat = CATEGORY_META[ev.category] || CATEGORY_META.other;
              return (
                <div
                  key={ev.id}
                  className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="flex items-start gap-4">
                      <img
                        src={ev.coverImage}
                        alt={ev.title}
                        className="h-24 w-36 shrink-0 rounded-2xl object-cover bg-slate-900"
                      />
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${cat.badge}`}>
                            {cat.label}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              ev.status === 'published'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {ev.status}
                          </span>
                        </div>
                        <h3 className="font-display text-xl font-bold text-slate-900">{ev.title}</h3>
                        <p className="text-xs text-slate-500">
                          {formatFullDateTime(ev.startDate)} · {ev.venueName}, {ev.city}
                        </p>
                        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold">
                          <span className="text-rose-600">
                            <Users className="inline h-3.5 w-3.5 mr-1" />
                            {ev.stats?.activeTickets || 0} registered
                          </span>
                          <span className="text-emerald-600">
                            <CheckCircle2 className="inline h-3.5 w-3.5 mr-1" />
                            {ev.stats?.checkedInCount || 0} checked in
                          </span>
                          <span className="text-violet-600">
                            {formatPrice(ev.stats?.revenueCents || 0)} revenue
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Link
                        to={`/events/${ev.slug}`}
                        className="flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        View Page
                      </Link>
                      <button
                        type="button"
                        onClick={() => startEditEvent(ev)}
                        className="flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit &amp; Photos
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEventId(String(ev.id));
                          setTab('checkin');
                        }}
                        className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        Registrations &amp; Gate
                      </button>
                    </div>
                  </div>

                  {/* Quick Ticket Availability Management */}
                  <div className="mt-4 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-3">
                    {ev.tiers.map((tier) => (
                      <div
                        key={tier.id}
                        className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                      >
                        <div>
                          <div className="text-xs font-bold text-slate-900">{tier.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {formatPrice(tier.priceCents)} · {tier.remainingQuantity}/{tier.totalQuantity} left
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleTierPause(ev, tier)}
                          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            tier.salesPaused
                              ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {tier.salesPaused ? (
                            <>
                              <PlayCircle className="h-3.5 w-3.5" /> Resume
                            </>
                          ) : (
                            <>
                              <PauseCircle className="h-3.5 w-3.5" /> Pause
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: PUBLISH / EDIT EVENT */}
      {tab === 'create' && (
        <form
          onSubmit={handleSaveEvent}
          className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="font-display text-2xl font-bold text-slate-900">
              {form.id ? `Edit Event: ${form.title}` : 'Publish a New Event'}
            </h2>
            {form.id && (
              <button
                type="button"
                onClick={() => setForm(defaultFormState())}
                className="text-xs font-bold text-rose-600 hover:underline"
              >
                Switch to New Event
              </button>
            )}
          </div>

          {formError && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Event Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Midnight Synthwave Festival"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Tagline / Subtitle</label>
              <input
                type="text"
                value={form.subtitle}
                onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                placeholder="Short catchy summary shown on event cards"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              >
                <option value="concerts">Concerts</option>
                <option value="festivals">Festivals</option>
                <option value="conferences">Conferences</option>
                <option value="exhibitions">Exhibitions</option>
                <option value="sports">Sports</option>
                <option value="other">Other Activities</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Visibility Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              >
                <option value="published">Published (Live in Marketplace)</option>
                <option value="draft">Draft (Hidden)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Start Date &amp; Time *</label>
              <input
                type="datetime-local"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">End Date &amp; Time *</label>
              <input
                type="datetime-local"
                required
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Venue Name *</label>
              <input
                type="text"
                required
                value={form.venueName}
                onChange={(e) => setForm({ ...form, venueName: e.target.value })}
                placeholder="e.g., Harbor Pavilion"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">City *</label>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="e.g., Austin"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Street Address *</label>
              <input
                type="text"
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="e.g., 500 Congress Ave"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Event Description *</label>
              <textarea
                rows={4}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe the lineup, schedule, perks, and what attendees should expect..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Highlights (comma-separated)
              </label>
              <input
                type="text"
                value={form.highlightsText}
                onChange={(e) => setForm({ ...form, highlightsText: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {/* Photo Upload Gallery */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Event Photos &amp; Cover Gallery</h3>
                <p className="text-xs text-slate-500">
                  Upload JPG, PNG, WebP, or SVG images. The first photo becomes the cover image.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800">
                <Upload className="h-4 w-4" />
                {uploadingImage ? 'Uploading...' : 'Upload Pictures'}
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            {form.images.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-500">
                <ImagePlus className="h-5 w-5 text-slate-400" />
                No custom pictures uploaded yet — a vibrant category artwork poster will be used automatically if left empty.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {form.images.map((img, idx) => (
                  <div key={`${img.url}-${idx}`} className="relative overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <img src={img.url} alt={img.caption || 'Event photo'} className="h-24 w-full object-cover" />
                    {idx === 0 && (
                      <span className="absolute left-1.5 top-1.5 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        Cover
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          images: prev.images.filter((_, i) => i !== idx),
                        }))
                      }
                      className="absolute right-1.5 top-1.5 rounded-full bg-slate-900/75 p-1 text-white hover:bg-rose-600"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Ticket Tiers Builder */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Ticket Tiers &amp; Availability</h3>
                <p className="text-xs text-slate-500">Set price ($0 for free), capacity, and description per tier.</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    tiers: [
                      ...prev.tiers,
                      { name: '', description: '', price: '25', totalQuantity: 50, salesPaused: false },
                    ],
                  }))
                }
                className="flex items-center gap-1 rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
              >
                <Plus className="h-3.5 w-3.5" /> Add Tier
              </button>
            </div>

            <div className="space-y-3">
              {form.tiers.map((tier, idx) => (
                <div
                  key={idx}
                  className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-12 items-end"
                >
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Tier Name *</label>
                    <input
                      type="text"
                      required
                      value={tier.name}
                      onChange={(e) => {
                        const tiers = [...form.tiers];
                        tiers[idx] = { ...tiers[idx], name: e.target.value };
                        setForm({ ...form, tiers });
                      }}
                      placeholder="General Admission"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Description</label>
                    <input
                      type="text"
                      value={tier.description}
                      onChange={(e) => {
                        const tiers = [...form.tiers];
                        tiers[idx] = { ...tiers[idx], description: e.target.value };
                        setForm({ ...form, tiers });
                      }}
                      placeholder="Perks or access info"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Price ($)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={tier.price}
                      onChange={(e) => {
                        const tiers = [...form.tiers];
                        tiers[idx] = { ...tiers[idx], price: e.target.value };
                        setForm({ ...form, tiers });
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Capacity</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={tier.totalQuantity}
                      onChange={(e) => {
                        const tiers = [...form.tiers];
                        tiers[idx] = { ...tiers[idx], totalQuantity: e.target.value };
                        setForm({ ...form, tiers });
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    {form.tiers.length > 1 && !tier.id && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm({ ...form, tiers: form.tiers.filter((_, i) => i !== idx) })
                        }
                        className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Cancellation Policy */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4">
            <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.allowCancellation}
                onChange={(e) => setForm({ ...form, allowCancellation: e.target.checked })}
                className="h-4 w-4 rounded accent-rose-600"
              />
              Allow attendees to cancel bookings for a refund
            </label>

            {form.allowCancellation && (
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <span>Deadline before event:</span>
                <input
                  type="number"
                  min="0"
                  value={form.cancellationDeadlineHours}
                  onChange={(e) => setForm({ ...form, cancellationDeadlineHours: e.target.value })}
                  className="w-20 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
                />
                <span>hours</span>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setTab('events')}
              className="rounded-full border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEvent}
              className="rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-600 px-7 py-2.5 text-xs font-extrabold text-white shadow-lg"
            >
              {savingEvent ? 'Saving...' : form.id ? 'Save Event Changes' : 'Publish Event Live'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: REGISTRATIONS & ENTRANCE QR CHECK-IN */}
      {tab === 'checkin' && (
        <div className="space-y-6">
          {/* Event selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                Select Event for Gate Check-In &amp; Registrations
              </label>
              <select
                value={selectedEventId}
                onChange={(e) => {
                  setSelectedEventId(e.target.value);
                  setScanResult(null);
                }}
                className="w-full max-w-lg rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900"
              >
                {myEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.stats?.activeTickets || 0} registered · {ev.stats?.checkedInCount || 0} checked in)
                  </option>
                ))}
              </select>
            </div>

            {selectedEvent && (
              <div className="flex items-center gap-6 text-sm">
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-400">Checked In</div>
                  <div className="font-display text-2xl font-extrabold text-emerald-600">
                    {selectedEvent.stats?.checkedInCount || 0}{' '}
                    <span className="text-sm font-medium text-slate-400">
                      / {selectedEvent.stats?.activeTickets || 0}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* QR Scanner Panel */}
            <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
                    <ScanLine className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900">Entrance QR Scanner</h2>
                    <p className="text-xs text-slate-500">Verify &amp; admit attendees at the door</p>
                  </div>
                </div>

                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={startCameraScanner}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <Camera className="h-4 w-4" />
                    Camera
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="rounded-xl bg-rose-100 px-3 py-2 text-xs font-bold text-rose-700"
                  >
                    Stop Camera
                  </button>
                )}
              </div>

              {cameraActive && (
                <div className="overflow-hidden rounded-2xl bg-slate-950">
                  <video ref={videoRef} className="h-52 w-full object-cover" muted playsInline />
                </div>
              )}

              {cameraMessage && (
                <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                  {cameraMessage}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  verifyCode(qrInput);
                }}
                className="space-y-3"
              >
                <label className="block text-xs font-bold text-slate-700">
                  Ticket Code or Signed QR Payload
                </label>
                <input
                  type="text"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="e.g., EVT-ABCD-1234 or EVT1:..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-xs"
                />
                <button
                  type="submit"
                  disabled={scanningBusy || !qrInput.trim()}
                  className="w-full rounded-xl bg-emerald-600 py-3 text-xs font-extrabold text-white shadow-md hover:bg-emerald-700 disabled:opacity-50"
                >
                  {scanningBusy ? 'Verifying...' : 'Verify & Check In Ticket'}
                </button>
              </form>

              {/* Gate Scan Result Card */}
              {scanResult && (
                <div
                  className={`rounded-2xl border p-4 ${
                    scanResult.valid
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : scanResult.status === 'already_checked_in'
                        ? 'border-amber-300 bg-amber-50 text-amber-900'
                        : 'border-rose-300 bg-rose-50 text-rose-900'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {scanResult.valid ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
                    ) : scanResult.status === 'already_checked_in' ? (
                      <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                    ) : (
                      <XCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
                    )}
                    <div className="space-y-1 text-xs">
                      <div className="font-extrabold uppercase tracking-wider">
                        {scanResult.valid
                          ? 'ADMITTED — CHECKED IN'
                          : scanResult.status === 'already_checked_in'
                            ? 'ALREADY SCANNED'
                            : 'ACCESS DENIED'}
                      </div>
                      <div className="font-semibold">{scanResult.message}</div>
                      {scanResult.ticket && (
                        <div className="mt-2 rounded-xl bg-white/80 p-2.5 text-[11px] space-y-0.5">
                          <div>
                            <strong>Guest:</strong> {scanResult.ticket.holderName}
                          </div>
                          <div>
                            <strong>Tier:</strong> {scanResult.ticket.tierName}
                          </div>
                          <div>
                            <strong>Code:</strong> <code>{scanResult.ticket.ticketCode}</code>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Registered Attendees Roster */}
            <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Registered Attendees ({filteredAttendees.length})
                </h2>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={attendeeSearch}
                    onChange={(e) => setAttendeeSearch(e.target.value)}
                    placeholder="Filter guest or code..."
                    className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs"
                  />
                </div>
              </div>

              {loadingAttendees ? (
                <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
              ) : filteredAttendees.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                  <Ticket className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                  No registered attendees match your filter yet.
                </div>
              ) : (
                <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100">
                  {filteredAttendees.map((t) => (
                    <div
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900">{t.holderName}</div>
                        <div className="text-[11px] text-slate-500">
                          {t.attendeeEmail} · {t.tierName} ·{' '}
                          <code className="font-semibold text-slate-700">{t.ticketCode}</code>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {t.status === 'valid' && (
                          <>
                            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-700">
                              Valid
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setQrInput(t.qrPayload);
                                verifyCode(t.qrPayload);
                              }}
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                            >
                              Scan at Gate
                            </button>
                          </>
                        )}
                        {t.status === 'checked_in' && (
                          <button
                            type="button"
                            onClick={() => {
                              setQrInput(t.qrPayload);
                              verifyCode(t.qrPayload);
                            }}
                            title="Click to test duplicate scan protection"
                            className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-200"
                          >
                            Checked In
                          </button>
                        )}
                        {t.status === 'cancelled' && (
                          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                            Cancelled
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
