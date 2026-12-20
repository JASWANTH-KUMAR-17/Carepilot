"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

export default function OrganizationSettingsPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<
    Array<{ id: string; name: string }>
  >([]);
  const [organizationId, setOrganizationId] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [locale, setLocale] = useState("en-IN");
  const [allowRegistration, setAllowRegistration] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: memberships } = await supabase
        .from("organization_memberships")
        .select("organization_id, role, organizations(id, name)")
        .eq("user_id", user.id)
        .eq("status", "active")
        .in("role", ["hospital_owner", "admin"]);

      const available = (memberships ?? [])
        .map((membership) => {
          const organization = Array.isArray(membership.organizations)
            ? membership.organizations[0]
            : membership.organizations;
          return organization
            ? { id: organization.id, name: organization.name }
            : null;
        })
        .filter(
          (
            organization,
          ): organization is { id: string; name: string } =>
            Boolean(organization),
        );

      setOrganizations(available);
      if (available[0]) {
        setOrganizationId(available[0].id);
        const supabase = createClient();
        const { data, error: settingsError } = await supabase
          .from("organization_settings")
          .select("timezone, locale, allow_patient_self_registration")
          .eq("organization_id", available[0].id)
          .maybeSingle();

        if (settingsError) {
          setError(settingsError.message);
        } else if (data) {
          setTimezone(data.timezone);
          setLocale(data.locale);
          setAllowRegistration(data.allow_patient_self_registration);
        }
      }
      setLoading(false);
    }

    load();
  }, [router]);

  async function loadSettings(selectedOrganizationId: string) {
    const supabase = createClient();
    const { data, error: settingsError } = await supabase
      .from("organization_settings")
      .select("timezone, locale, allow_patient_self_registration")
      .eq("organization_id", selectedOrganizationId)
      .maybeSingle();

    if (settingsError) {
      setError(settingsError.message);
      return;
    }

    if (data) {
      setTimezone(data.timezone);
      setLocale(data.locale);
      setAllowRegistration(data.allow_patient_self_registration);
    }
  }

  async function handleOrganizationChange(
    event: React.ChangeEvent<HTMLSelectElement>,
  ) {
    setOrganizationId(event.target.value);
    setError("");
    await loadSettings(event.target.value);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const supabase = createClient();

    const { error: updateError } = await supabase
      .from("organization_settings")
      .upsert(
        {
          organization_id: organizationId,
          timezone,
          locale,
          allow_patient_self_registration: allowRegistration,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "organization_id" },
      );

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setMessage("Organization settings saved.");
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-600">Loading settings...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <form
        onSubmit={handleSubmit}
        className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8"
      >
        <h1 className="text-3xl font-bold text-slate-950">
          Organization settings
        </h1>
        {organizations.length === 0 ? (
          <p className="mt-6 text-sm text-slate-600">
            No organization administrator access is available.
          </p>
        ) : (
          <>
            <label className="mt-8 block text-sm font-medium text-slate-700">
              Organization
              <select
                value={organizationId}
                onChange={handleOrganizationChange}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
              >
                {organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="mt-5 block text-sm font-medium text-slate-700">
              Timezone
              <input
                value={timezone}
                onChange={(event) => setTimezone(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
              />
            </label>

            <label className="mt-5 block text-sm font-medium text-slate-700">
              Locale
              <input
                value={locale}
                onChange={(event) => setLocale(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
              />
            </label>

            <label className="mt-5 flex items-center gap-3 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={allowRegistration}
                onChange={(event) => setAllowRegistration(event.target.checked)}
              />
              Allow patient self-registration
            </label>

            {error ? (
              <p role="alert" className="mt-5 text-sm text-red-700">
                {error}
              </p>
            ) : null}
            {message ? (
              <p role="status" className="mt-5 text-sm text-teal-700">
                {message}
              </p>
            ) : null}

            <button
              type="submit"
              className="mt-6 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white"
            >
              Save settings
            </button>
          </>
        )}
      </form>
    </main>
  );
}
