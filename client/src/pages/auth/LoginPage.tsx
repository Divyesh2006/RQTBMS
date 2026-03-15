import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export function LoginPage() {
  const navigate = useNavigate();

  useEffect(() => {
    // Redirect to customer login as default
    navigate('/login/customer', { replace: true });
  }, [navigate]);

  return null;
}
