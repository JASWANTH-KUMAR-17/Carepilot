begin;

select plan(12);

select has_table('public', 'organizations', 'organizations table exists');
select has_table('public', 'organization_memberships', 'memberships table exists');
select has_table('public', 'patients', 'patients table exists');
select has_table('public', 'appointments', 'appointments table exists');
select has_table('public', 'patient_medical_records', 'medical records table exists');
select has_table('public', 'organization_invitations', 'invitations table exists');

select ok((select relrowsecurity from pg_class where oid = 'public.organizations'::regclass), 'organizations RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.organization_memberships'::regclass), 'memberships RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.patients'::regclass), 'patients RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.appointments'::regclass), 'appointments RLS enabled');

select has_function('public', 'accept_organization_invitation', array['text'], 'secure invitation function exists');
select has_function('public', 'bootstrap_super_admin', array[]::text[], 'super-admin bootstrap function exists');

select * from finish();
rollback;
