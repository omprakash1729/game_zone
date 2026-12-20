import { useCallback, useEffect, useRef, useState } from 'react';
import { api, friendlyError } from './api.js';

/** Live list of booked ranges for a date. Re-fetches on an interval and when the tab regains focus. */
export function useAvailability(date, { pollMs = 20000, enabled = true, realtime = false } = {}) {
  const [booked, setBooked] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);
  const reqId = useRef(0);

  const refresh = useCallback(async () => {
    if (!date) return [];
    const id = ++reqId.current;
    setLoading(true);
    try {
      const rows = (await api.getBookedRanges(date)) || [];
      if (id !== reqId.current) return rows; // a newer request (e.g. another date) superseded this one
      setBooked(rows);
      setUpdatedAt(Date.now());
      setError(null);
      return rows;
    } catch (e) {
      if (id === reqId.current) setError(friendlyError(e));
      return null;
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    setBooked([]);
    setUpdatedAt(null);
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!enabled) return undefined;
    const t = setInterval(() => !document.hidden && refresh(), pollMs);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    const unsub = realtime ? safeSubscribe(refresh) : null;
    return () => {
      clearInterval(t);
      window.removeEventListener('focus', onFocus);
      unsub?.();
    };
  }, [refresh, enabled, pollMs, realtime]);

  return { booked, loading, error, updatedAt, refresh };
}

function safeSubscribe(cb) {
  try {
    return api.subscribe(cb);
  } catch {
    return null;
  }
}
