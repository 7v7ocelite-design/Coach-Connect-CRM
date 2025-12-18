import { useEffect } from 'react';
import { useLocation, Redirect } from 'wouter';

export default function Login() {
  return <Redirect to="/auth" />;
}
