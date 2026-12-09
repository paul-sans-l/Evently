export const CATEGORY_META = {
  all: {
    id: 'all',
    label: 'All Events',
    gradient: 'from-rose-500 via-fuchsia-500 to-violet-600',
    pillBg: 'bg-slate-900 text-white',
    badge: 'bg-slate-100 text-slate-700',
  },
  concerts: {
    id: 'concerts',
    label: 'Concerts',
    gradient: 'from-rose-500 to-purple-600',
    pillBg: 'bg-rose-600 text-white',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  festivals: {
    id: 'festivals',
    label: 'Festivals',
    gradient: 'from-amber-500 to-pink-600',
    pillBg: 'bg-amber-500 text-white',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  conferences: {
    id: 'conferences',
    label: 'Conferences',
    gradient: 'from-sky-500 to-indigo-600',
    pillBg: 'bg-indigo-600 text-white',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  exhibitions: {
    id: 'exhibitions',
    label: 'Exhibitions',
    gradient: 'from-teal-500 to-violet-600',
    pillBg: 'bg-teal-600 text-white',
    badge: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  sports: {
    id: 'sports',
    label: 'Sports',
    gradient: 'from-emerald-500 to-cyan-600',
    pillBg: 'bg-emerald-600 text-white',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  other: {
    id: 'other',
    label: 'Other Activities',
    gradient: 'from-orange-500 to-rose-500',
    pillBg: 'bg-orange-500 text-white',
    badge: 'bg-orange-50 text-orange-700 border-orange-200',
  },
};

export function formatPrice(cents) {
  if (!cents || cents === 0) return 'Free';
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

export function formatEventDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatEventTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatFullDateTime(iso) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export async function apiRequest(path, options = {}) {
  const { body, headers = {}, ...rest } = options;
  const isFormData = body instanceof FormData;

  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    ...rest,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
