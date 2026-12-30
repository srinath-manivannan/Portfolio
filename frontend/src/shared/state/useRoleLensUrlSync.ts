import { useEffect, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { setRoleLens } from '@/shared/state/uiSlice';
import {
  decideRoleSync,
  parseRoleParam,
  ROLE_PARAM,
  type RoleSyncSnapshot,
} from '@/shared/state/roleParam';

/** Keeps `?role=` and the selected role view in step on public pages. */
export function useRoleLensUrlSync(): void {
  const dispatch = useAppDispatch();
  const active = useAppSelector((s) => s.ui.activeRoleLens);
  const { pathname } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const prevRef = useRef<RoleSyncSnapshot | null>(null);

  const urlRole = parseRoleParam(searchParams.get(ROLE_PARAM));
  const isOwnerArea = pathname.startsWith('/admin');

  useEffect(() => {
    if (isOwnerArea) return;
    const action = decideRoleSync(prevRef.current, urlRole, active);
    if (action.type === 'set-state') {
      prevRef.current = { url: urlRole, active: action.role };
      dispatch(setRoleLens(action.role));
      return;
    }
    if (action.type === 'write-url') {
      prevRef.current = { url: active, active };
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (action.param === null) next.delete(ROLE_PARAM);
          else next.set(ROLE_PARAM, action.param);
          return next;
        },
        { replace: true },
      );
      return;
    }
    prevRef.current = { url: urlRole, active };
  }, [active, dispatch, isOwnerArea, pathname, setSearchParams, urlRole]);
}
