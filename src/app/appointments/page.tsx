"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Organization = { id: string; name: string };
type Patient = { id: string; full_name: string; phone: string };
type AppointmentStatus =
  | "scheduled"
  | "confirmed"
  | "checked_in"
  | "completed"
  | "cancelled"
  | "no_show";
type Appointment = {
  id: string;
  patient_id: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
  status: AppointmentStatus;
  patients: Patient | Patient[] | null;
};

export default function AppointmentsPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patientId, setPatientId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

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
        .select("organization_id, organizations(id, name)")
        .eq("user_id", user.id)
        .eq("status", "active");

      const available = (memberships ?? [])
        .map((membership) => {
          const organization = Array.isArray(membership.organizations)
            ? membership.organizations[0]
            : membership.organizations;
          return organization
            ? { id: organization.id, name: organization.name }
            : null;
        })
        .filter((organization): organization is Organization =>
          Boolean(organization),
        );

      setOrganizations(available);
      if (available[0]) {
        setOrganizationId(available[0].id);
        await Promise.all([
          loadPatients(available[0].id),
          loadAppointments(available[0].id),
        ]);
      }
      setLoading(false);
    }

    load();
  }, [router]);

  async function loadPatients(selectedOrganizationId: string) {
    const supabase = createClient();
    const { data, error: patientsError } = await supabase
      .from("patients")
      .select("id, full_name, phone")
      .eq("organization_id", selectedOrganizationId)
      .eq("status", "active")
      .order("full_name");

    if (patientsError) {
      setError(patientsError.message);
      return;
    }
    setPatients(data ?? []);
  }

  async function loadAppointments(selectedOrganizationId: string) {
    const supabase = createClient();
    const { data, error: appointmentsError } = await supabase
      .from("appointments")
      .select(
        "id, patient_id, starts_at, ends_at, reason, status, patients(id, full_name, phone)",
      )
      .eq("organization_id", selectedOrganizationId)
      .order("starts_at", { ascending: true });

    if (appointmentsError) {
      setError(appointmentsError.message);
      return;
    }
    setAppointments(data ?? []);
  }

  async function handleOrganizationChange(
    event: React.ChangeEvent<HTMLSelectElement>,
  ) {
    const selectedOrganizationId = event.target.value;
    setOrganizationId(selectedOrganizationId);
    setError("");
    await Promise.all([
      loadPatients(selectedOrganizationId),
      loadAppointments(selectedOrganizationId),
    ]);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setSaving(false);
      router.push("/login");
      return;
    }

    if (new Date(endsAt) <= new Date(startsAt)) {
      setSaving(false);
      setError("End time must be after start time.");
      return;
    }

    const { error: insertError } = await supabase.from("appointments").insert({
      organization_id: organizationId,
      patient_id: patientId,
      starts_at: new Date(startsAt).toISOString(),
      ends_at: new Date(endsAt).toISOString(),
      reason: reason.trim() || null,
      status: "scheduled",
      created_by: user.id,
    });

    setSaving(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    setPatientId("");
    setStartsAt("");
    setEndsAt("");
    setReason("");
    setMessage("Appointment scheduled.");
    await loadAppointments(organizationId);
  }

  async function updateStatus(
    appointmentId: string,
    status: AppointmentStatus,
  ) {
    setError("");
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("appointments")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", appointmentId)
      .eq("organization_id", organizationId);

    if (updateError) {
      setError(updateError.message);
      return;
    }
    await loadAppointments(organizationId);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-600">Loading appointments...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-3xl font-bold text-slate-950">Appointments</h1>
        <p className="mt-2 text-slate-600">
          Schedule visits and manage appointment status.
        </p>

        {organizations.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8">
            <p className="text-sm text-slate-600">
              Join or create an organization before scheduling appointments.
            </p>
          </div>
        ) : (
          <>
            <form
              onSubmit={handleSubmit}
              className="mt-8 rounded-xl border border-slate-200 bg-white p-6"
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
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

                <label className="text-sm font-medium text-slate-700">
                  Patient
                  <select
                    required
                    value={patientId}
                    onChange={(event) => setPatientId(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  >
                    <option value="">Select a patient</option>
                    {patients.map((patient) => (
                      <option key={patient.id} value={patient.id}>
                        {patient.full_name} · {patient.phone}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Starts at
                  <input
                    type="datetime-local"
                    required
                    value={startsAt}
                    onChange={(event) => setStartsAt(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Ends at
                  <input
                    type="datetime-local"
                    required
                    value={endsAt}
                    onChange={(event) => setEndsAt(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Reason
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                </label>
              </div>

              {error ? (
                <p role="alert" className="mt-4 text-sm text-red-700">
                  {error}
                </p>
              ) : null}
              {message ? (
                <p role="status" className="mt-4 text-sm text-teal-700">
                  {message}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={saving || patients.length === 0}
                className="mt-5 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? "Scheduling..." : "Schedule appointment"}
              </button>
            </form>

            <div className="mt-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {appointments.length === 0 ? (
                <p className="p-6 text-sm text-slate-600">
                  No appointments scheduled.
                </p>
              ) : (
                appointments.map((appointment) => {
                  const patient = Array.isArray(appointment.patients)
                    ? appointment.patients[0]
                    : appointment.patients;

                  return (
                    <article
                      key={appointment.id}
                      className="grid gap-3 border-b border-slate-200 p-5 last:border-b-0 md:grid-cols-[1.4fr_1fr_1fr]"
                    >
                      <div>
                        <p className="font-semibold text-slate-950">
                          {patient?.full_name || "Unknown patient"}
                        </p>
                        <p className="text-sm text-slate-500">
                          {appointment.reason || "No reason provided"}
                        </p>
                      </div>
                      <div className="text-sm text-slate-600">
                        <p>{new Date(appointment.starts_at).toLocaleString()}</p>
                        <p>to {new Date(appointment.ends_at).toLocaleString()}</p>
                      </div>
                      <select
                        value={appointment.status}
                        onChange={(event) =>
                          updateStatus(
                            appointment.id,
                            event.target.value as AppointmentStatus,
                          )
                        }
                        className="h-10 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="scheduled">Scheduled</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="checked_in">Checked in</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="no_show">No show</option>
                      </select>
                    </article>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
