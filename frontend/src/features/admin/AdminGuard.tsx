import { useEffect, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { Container } from '@mui/material';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { checkAdminSession } from '@/features/admin/adminSlice';
import { LoadingPanel } from '@/shared/components/StateFeedback';

export function AdminGuard({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const { authenticated, sessionStatus } = useAppSelector((s) => s.admin);

  useEffect(() => {
    if (sessionStatus === 'idle') {
      void dispatch(checkAdminSession());
    }
  }, [dispatch, sessionStatus]);

  if (sessionStatus === 'idle' || sessionStatus === 'loading') {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <LoadingPanel rows={3} />
      </Container>
    );
  }

  if (!authenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
}
