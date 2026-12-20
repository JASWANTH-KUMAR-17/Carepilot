"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Organization = { id: string; name: string };
type Patient = { id: string; full_name: string };
type MedicalRecord = {
  id: string;
  record_type: string;
  title: string;
  summary: string;
  recorded_at: string;
  recorded_by: string;
  patients: Patient | Patient[] | null;
};

export default function MedicalRecordsPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [patientId, setPatientId] = useState("");
  const [recordType, setRecordType] = useState("consultation");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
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
          loadRecords(available[0].id),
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
      .select("id, full_name")
      .eq("organization_id", selectedOrganizationId)
      .eq("status", "active")
      .order("full_name");

    if (patientsError) {
      setError(patientsError.message);
      return;
    }
    setPatients(data ?? []);
  }

  async function loadRecords(selectedOrganizationId: string) {
    const supabase = createClient();
    const { data, error: recordsError } = await supabase
      .from("patient_medical_records")
      .select(
        "id, record_type, title, summary, recorded_at, recorded_by, patients(id, full_name)",
      )
      .eq("organization_id", selectedOrganizationId)
      .order("recorded_at", { ascending: false });

    if (recordsError) {
      setError(recordsError.message);
      return;
    }
    setRecords(data ?? []);
  }

  async function handleOrganizationChange(
    event: React.ChangeEvent<HTMLSelectElement>,
  ) {
    const selectedOrganizationId = event.target.value;
    setOrganizationId(selectedOrganizationId);
    setError("");
    await Promise.all([
      loadPatients(selectedOrganizationId),
      loadRecords(selectedOrganizationId),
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

    const { error: insertError } = await supabase
      .from("patient_medical_records")
      .insert({
        organization_id: organizationId,
        patient_id: patientId,
        record_type: recordType,
        title: title.trim(),
        summary: summary.trim(),
        recorded_by: user.id,
      });

    setSaving(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    setPatientId("");
    setRecordType("consultation");
    setTitle("");
    setSummary("");
    setMessage("Medical record added.");
    await loadRecords(organizationId);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-600">Loading medical records...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-3xl font-bold text-slate-950">Medical records</h1>
        <p className="mt-2 text-slate-600">
          Create append-only clinical records for organization patients.
        </p>

        {organizations.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8">
            <p className="text-sm text-slate-600">
              Join or create an organization before adding records.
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
                        {patient.full_name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Record type
                  <select
                    value={recordType}
                    onChange={(event) => setRecordType(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  >
                    <option value="consultation">Consultation</option>
                    <option value="diagnosis">Diagnosis</option>
                    <option value="prescription">Prescription</option>
                    <option value="lab_result">Lab result</option>
                    <option value="procedure">Procedure</option>
                    <option value="general_note">General note</option>
                  </select>
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Title
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={200}
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Clinical summary
                  <textarea
                    required
                    rows={5}
                    minLength={2}
                    maxLength={5000}
                    value={summary}
                    onChange={(event) => setSummary(event.target.value)}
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
                {saving ? "Saving..." : "Add record"}
              </button>
            </form>

            <div className="mt-8 space-y-4">
              {records.length === 0 ? (
                <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                  No medical records found.
                </p>
              ) : (
                records.map((record) => {
                  const patient = Array.isArray(record.patients)
                    ? record.patients[0]
                    : record.patients;

                  return (
                    <article
                      key={record.id}
                      className="rounded-xl border border-slate-200 bg-white p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                            {record.record_type.replace("_", " ")}
                          </p>
                          <h2 className="mt-1 font-semibold text-slate-950">
                            {record.title}
                          </h2>
                          <p className="mt-1 text-sm text-slate-500">
                            {patient?.full_name || "Unknown patient"}
                          </p>
                        </div>
                        <time className="text-xs text-slate-500">
                          {new Date(record.recorded_at).toLocaleString()}
                        </time>
                      </div>
                      <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                        {record.summary}
                      </p>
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
