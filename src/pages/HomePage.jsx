import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Compass,
  DollarSign,
  Filter,
  Flame,
  MapPin,
  Mic2,
  Palette,
  Presentation,
  RotateCcw,
  Search,
  Sparkles,
  Tent,
  Trophy,
} from 'lucide-react';
import { CATEGORY_META, apiRequest } from '../api.js';
import EventCard from '../components/EventCard.jsx';

const CATEGORY_BUTTONS = [
  { id: 'all', label: 'All Events', icon: Compass },
  { id: 'concerts', label: 'Concerts', icon: Mic2 },
  { id: 'festivals', label: 'Festivals', icon: Tent },
  { id: 'conferences', label: 'Conferences', icon: Presentation },
  { id: 'exhibitions', label: 'Exhibitions', icon: Palette },
  { id: 'sports', label: 'Sports', icon: Trophy },
  { id: 'other', label: 'Other Activities', icon: Sparkles },
];

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [location, setLocation] = useState(searchParams.get('location') || 'all');
  const [datePreset, setDatePreset] = useState(searchParams.get('datePreset') || 'upcoming');
  const [dateFrom, setDateFrom] = useState(searchParams.get('dateFrom') || '');
  const [dateTo, setDateTo] = useState(searchParams.get('dateTo') || '');
  const [pricePreset, setPricePreset] = useState(searchParams.get('pricePreset') || 'all');
  const [sort, setSort] = useState(searchParams.get('sort') || 'soonest');

  const [events, setEvents] = useState([]);
  const [cities, setCities] = useState([]);
  const [categoryCounts, setCategoryCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [showCustomDates, setShowCustomDates] = useState(Boolean(dateFrom || dateTo));

  // Sync URL ?q= changes from Navbar quick search
  useEffect(() => {
    const urlQ = searchParams.get('q') || '';
    setQ(urlQ);
  }, [searchParams]);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (category !== 'all') params.set('category', category);
      if (location !== 'all') params.set('location', location);
      if (showCustomDates && (dateFrom || dateTo)) {
        if (dateFrom) params.set('dateFrom', dateFrom);
        if (dateTo) params.set('dateTo', dateTo);
      } else {
        params.set('datePreset', datePreset);
      }
      if (pricePreset !== 'all') params.set('pricePreset', pricePreset);
      if (sort !== 'soonest') params.set('sort', sort);

      const data = await apiRequest(`/api/events?${params.toString()}`);
      setEvents(data.events || []);
      setCities(data.facets?.cities || []);
      setCategoryCounts(data.facets?.categoryCounts || {});
    } catch (err) {
      console.error('Failed to load events', err);
    } finally {
      setLoading(false);
    }
  }, [q, category, location, datePreset, dateFrom, dateTo, showCustomDates, pricePreset, sort]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  function resetFilters() {
    setQ('');
    setCategory('all');
    setLocation('all');
    setDatePreset('upcoming');
    setDateFrom('');
    setDateTo('');
    setShowCustomDates(false);
    setPricePreset('all');
    setSort('soonest');
    setSearchParams({});
  }

  function handleHeroSearch(e) {
    e.preventDefault();
    fetchEvents();
  }

  const hasActiveFilters =
    q.trim() !== '' ||
    category !== 'all' ||
    location !== 'all' ||
    datePreset !== 'upcoming' ||
    showCustomDates ||
    pricePreset !== 'all';

  const featuredEvents = !hasActiveFilters ? events.filter((e) => e.isFeatured).slice(0, 3) : [];

  return (
    <div className="pb-16">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        {/* Vibrant ambient gradients */}
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-rose-500/35 blur-3xl" />
        <div className="pointer-events-none absolute right-0 top-0 h-96 w-96 rounded-full bg-violet-600/35 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-amber-500/20 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-rose-200 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Discover live concerts, festivals, conferences &amp; local experiences
            </div>
            <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Find unforgettable moments{' '}
              <span className="bg-gradient-to-r from-rose-400 via-amber-300 to-violet-400 bg-clip-text text-transparent">
                happening around you.
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-base text-slate-300 sm:text-lg">
              Browse curated events across your city, reserve verified tickets in seconds with instant QR passes,
              and never miss a sold-out night.
            </p>
          </div>

          {/* Integrated Marketplace Search Pill */}
          <form
            onSubmit={handleHeroSearch}
            className="mt-8 grid grid-cols-1 gap-2 rounded-3xl border border-white/15 bg-white p-2.5 text-slate-900 shadow-2xl sm:grid-cols-2 lg:grid-cols-12"
          >
            <div className="flex items-center gap-2.5 rounded-2xl bg-slate-50 px-3.5 py-2.5 lg:col-span-5">
              <Search className="h-4 w-4 shrink-0 text-rose-500" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search artist, event, venue, or keyword..."
                className="w-full bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl bg-slate-50 px-3.5 py-2.5 lg:col-span-3">
              <MapPin className="h-4 w-4 shrink-0 text-violet-600" />
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                aria-label="Filter by location"
                className="w-full bg-transparent text-sm font-semibold text-slate-800 focus:outline-none"
              >
                <option value="all">All Cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl bg-slate-50 px-3.5 py-2.5 lg:col-span-2">
              <Calendar className="h-4 w-4 shrink-0 text-amber-500" />
              <select
                value={showCustomDates ? 'custom' : datePreset}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'custom') {
                    setShowCustomDates(true);
                  } else {
                    setShowCustomDates(false);
                    setDateFrom('');
                    setDateTo('');
                    setDatePreset(val);
                  }
                }}
                aria-label="Filter by date"
                className="w-full bg-transparent text-sm font-semibold text-slate-800 focus:outline-none"
              >
                <option value="upcoming">Upcoming</option>
                <option value="today">Today</option>
                <option value="weekend">This Weekend</option>
                <option value="month">Next 30 Days</option>
                <option value="custom">Custom Dates</option>
                <option value="past">Past Events</option>
              </select>
            </div>

            <button
              type="submit"
              className="rounded-2xl bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-rose-500/25 hover:opacity-95 transition lg:col-span-2"
            >
              Find Events
            </button>
          </form>
        </div>
      </section>

      {/* CATEGORY ICON STRIP */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {CATEGORY_BUTTONS.map(({ id, label, icon: Icon }) => {
              const active = category === id;
              const meta = CATEGORY_META[id];
              const count = id === 'all' ? null : categoryCounts[id] ?? 0;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCategory(id)}
                  className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition-all ${
                    active
                      ? `${meta.pillBg} shadow-md`
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                  {count !== null && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECONDARY FILTER & SORT BAR */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400 px-1">
              <Filter className="h-3.5 w-3.5" />
              Filters
            </span>

            {/* Price Preset */}
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
              <DollarSign className="h-3.5 w-3.5 text-emerald-600" />
              <select
                value={pricePreset}
                onChange={(e) => setPricePreset(e.target.value)}
                aria-label="Filter by price"
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
              >
                <option value="all">Any Price</option>
                <option value="free">Free Events</option>
                <option value="under25">Under $25</option>
                <option value="25to75">$25 – $75</option>
                <option value="over75">$75+</option>
              </select>
            </div>

            {/* Custom Date Inputs */}
            {showCustomDates && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  aria-label="From date"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  aria-label="To date"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                />
              </div>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="flex items-center gap-1 rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100 transition"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear All
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">
              {loading ? 'Searching...' : `${events.length} event${events.length === 1 ? '' : 's'} found`}
            </span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort events"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-none"
            >
              <option value="soonest">Sort: Soonest Date</option>
              <option value="popular">Sort: Most Popular</option>
              <option value="price_asc">Sort: Price Low → High</option>
              <option value="price_desc">Sort: Price High → Low</option>
            </select>
          </div>
        </div>
      </section>

      {/* FEATURED SPOTLIGHT */}
      {featuredEvents.length > 0 && !loading && (
        <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 mb-4">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400/20 text-amber-600">
              <Flame className="h-4 w-4" />
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900">Featured Spotlight</h2>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {featuredEvents.map((ev) => (
              <EventCard key={`feat-${ev.id}`} event={ev} />
            ))}
          </div>
        </section>
      )}

      {/* MAIN EVENTS GRID */}
      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-2xl font-bold text-slate-900">
            {category === 'all'
              ? datePreset === 'past'
                ? 'Past Events Archive'
                : 'Discover Upcoming Events'
              : CATEGORY_META[category]?.label || 'Events'}
          </h2>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-80 animate-pulse rounded-3xl bg-slate-200/70" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
              <Search className="h-7 w-7" />
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-slate-900">No matching events found</h3>
            <p className="mt-1.5 text-sm text-slate-500">
              Try broadening your date range, clearing the city filter, or browsing another category.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
