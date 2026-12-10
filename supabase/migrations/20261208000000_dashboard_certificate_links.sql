create or replace function public.trg_queue_token_cert_mail()
returns trigger language plpgsql security definer set search_path='' as $$
declare address text;kind text;key text;link text;p jsonb;
begin
 if tg_op='INSERT' then kind:='TOKEN_CERTIFICATE_EMAIL';key:='issue:'||new.cert_id;
 elsif tg_op='UPDATE' and new.revoked=true and old.revoked=false then kind:='REVOCATION_EMAIL';key:='revoke:'||new.cert_id;
 else return new;end if;
 select coalesce(nullif(h.email,''),nullif(pf.email,'')) into address
 from public.holders h left join public.profiles pf on pf.id=coalesce(h.profile_id,h.user_id)
 where h.id=new.holder_id;
 if coalesce(address,'')='' then return new;end if;
 link:='https://dashboard.vicecapital.org/verify.html?id='||new.cert_id;
 p:=jsonb_build_object('cert_id',new.cert_id,'kind',new.kind,'program',new.program,
 'units',new.units,'issued_at',new.issued_at,'verify_url',link,'reason',new.revoked_reason,'revoked_at',new.revoked_at);
 insert into public.email_outbox(event_key,kind,email_to,payload)
 values(key,kind,address,p) on conflict(event_key) do nothing;
 return new;
end $$;
revoke all on function public.trg_queue_token_cert_mail() from public,anon,authenticated;

-- Keep undelivered issuance and revocation messages consistent at cutover.
update public.email_outbox
set payload = jsonb_set(payload, '{verify_url}',
    to_jsonb('https://dashboard.vicecapital.org/verify.html?id=' || (payload->>'cert_id')))
where status in ('PENDING', 'FAILED')
  and kind in ('TOKEN_CERTIFICATE_EMAIL', 'REVOCATION_EMAIL')
  and payload->>'verify_url' = 'https://vice4x.netlify.app/verify.html?id=' || (payload->>'cert_id');
