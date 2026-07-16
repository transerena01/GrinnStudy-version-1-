-- Two permanent, clearly-labeled test-fixture accounts for the automated integration
-- test (tests/reservation-overlap.test.ts) — not real students. A fixed password lets
-- the test sign in via the password-login path (added specifically for testing
-- without depending on email delivery) so it can run repeatedly, including in CI.
do $$
declare
  v_user record;
  v_uid uuid;
begin
  for v_user in
    select * from (values
      ('QA Tester Alpha', 'qa.tester.alpha@grinnell.edu'),
      ('QA Tester Beta', 'qa.tester.beta@grinnell.edu')
    ) as t(full_name, email)
  loop
    if exists (select 1 from auth.users where email = v_user.email) then
      continue;
    end if;

    v_uid := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
      v_user.email, extensions.crypt('QaFixture!2026', extensions.gen_salt('bf')),
      now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb,
      jsonb_build_object('full_name', v_user.full_name),
      now(), now(), '', '', '', ''
    );

    insert into auth.identities (
      user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
    ) values (
      v_uid,
      jsonb_build_object('sub', v_uid::text, 'email', v_user.email),
      'email', v_uid::text, now(), now(), now()
    );
  end loop;
end $$;
