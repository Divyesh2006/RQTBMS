import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

/** Redirect to the unified History page with bookings tab pre-selected. */
export function BookingsPage() {
  const navigate = useNavigate();
  useEffect(() => {
    navigate('/orders?tab=bookings', { replace: true });
  }, [navigate]);
  return null;
}
