-- This rule controls dashboard access, leaving the registry and balances intact.
-- Only the two existing owner-run checks below call this invoker function.
CREATE OR REPLACE FUNCTION vice_private.holder_missing_allocations()
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog AS $$
 SELECT EXISTS (
   SELECT 1 FROM public.profiles p
   WHERE p.id=auth.uid() AND coalesce(p.role,'HOLDER')='HOLDER'
 ) AND NOT EXISTS (
   SELECT 1 FROM public.holders h
   WHERE coalesce(h.profile_id,h.user_id)=auth.uid()
     AND (h.user_id IS NULL OR h.user_id=auth.uid())
     AND h.status='ACTIVE' AND h.closed_at IS NULL
     AND h.vice_units>0 AND h.v4x_units>0
 );
$$;
REVOKE ALL ON FUNCTION vice_private.holder_missing_allocations() FROM PUBLIC,anon,authenticated;

-- Keep the shared RLS gate and membership RPC on the same rule. A user who
-- has no profile yet must still be able to redeem a pending invitation.
CREATE OR REPLACE FUNCTION vice_private.account_allowed()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT auth.uid() IS NOT NULL
 AND EXISTS(SELECT 1 FROM auth.users u WHERE u.id=auth.uid() AND u.deleted_at IS NULL
   AND (u.banned_until IS NULL OR u.banned_until<=now()))
 AND NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=auth.uid()
   AND (p.account_suspended OR p.account_revoked))
 AND NOT EXISTS(SELECT 1 FROM public.holders h WHERE (h.user_id=auth.uid() OR h.profile_id=auth.uid()
   OR (h.user_id IS NULL AND h.profile_id IS NULL AND nullif(lower(btrim(h.email)),'')=
      (SELECT lower(btrim(u.email)) FROM auth.users u WHERE u.id=auth.uid())))
   AND (h.account_suspended OR h.account_revoked OR h.closed_at IS NOT NULL))
 AND (nullif(auth.jwt()->>'session_id','') IS NULL OR EXISTS(
   SELECT 1 FROM auth.sessions s WHERE s.user_id=auth.uid() AND s.id::text=auth.jwt()->>'session_id'))
 AND NOT vice_private.holder_missing_allocations();
$$;

CREATE OR REPLACE FUNCTION public.vice_member_access_status()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('allowed',vice_private.account_allowed(),
   'allocations_required',vice_private.holder_missing_allocations(),
   'suspended',coalesce((SELECT account_suspended FROM public.profiles WHERE id=auth.uid()),false),
   'revoked',coalesce((SELECT account_revoked FROM public.profiles WHERE id=auth.uid()),false));
$$;
