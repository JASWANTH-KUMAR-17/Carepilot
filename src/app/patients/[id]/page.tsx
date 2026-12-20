"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { createClient } from "@/lib/supabase/client";

type Patient = {
  id: string;
  patient_code: string | null;
  full_name: string;
  email: string | null;
  phone: string;
  date_of_birth: string | null;
  sex: string | null;
  address: string | null;
  blood_group: string | null;
  allergies: string | null;
  existing_conditions: string | null;
  current_medications: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  status: string;
  archived_at: string | null;
  created_at: string;
};

export default function PatientProfilePage() {
  const router = useRouter();
  const patientId =
    typeof window === "undefined"
      ? ""
      : decodeURIComponent(window.location.pathname.split("/").filter(Boolean).at(-1) ?? "");
  const [patient, setPatient] = useState<Patient | null>(null);
  const [appointments, setAppointments] = useState<
    Array<{ id: string; starts_at: string; status: string; reason: string | null }>
  >([]);
  const [records, setRecords] = useState<
    Array<{ id: string; record_type: string; title: string; recorded_at: string }>
  >([]);
  const [consents, setConsents] = useState<
    Array<{ id: string; consent_type: string; accepted_at: string | null; revoked_at: string | null }>
  >([]);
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

      const { data: patientData, error: patientError } = await supabase
        .from("patients")
        .select(
          "id, patient_code, full_name, email, phone, date_of_birth, sex, address, blood_group, allergies, existing_conditions, current_medications, emergency_contact_name, emergency_contact_phone, status, archived_at, created_at",
        )
        .eq("id", patientId)
        .maybeSingle();

      if (patientError) {
        setError(patientError.message);
        setLoading(false);
        return;
      }
      if (!patientData) {
        setError("Patient record not found or access is not permitted.");
        setLoading(false);
        return;
      }

      setPatient(patientData);

      const [{ data: appointmentData }, { data: recordData }, { data: consentData }] =
        await Promise.all([
          supabase
            .from("appointments")
            .select("id, starts_at, status, reason")
            .eq("patient_id", patientId)
            .order("starts_at", { ascending: false }),
          supabase
            .from("patient_medical_records")
            .select("id, record_type, title, recorded_at")
            .eq("patient_id", patientId)
            .order("recorded_at", { ascending: false }),
          supabase
            .from("patient_consents")
            .select("id, consent_type, accepted_at, revoked_at")
            .eq("patient_id", patientId)
            .order("created_at", { ascending: false }),
        ]);

      setAppointments(appointmentData ?? []);
      setRecords(recordData ?? []);
      setConsents(consentData ?? []);
      setLoading(false);
    }

    load();
  }, [patientId, router]);

  async function archivePatient() {
    if (!patient) return;
    if (!window.confirm("Archive this patient record? It will remain available for audit.")) {
      return;
    }

    setError("");
    setMessage("");
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("patients")
      .update({
        status: "inactive",
        archived_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", patient.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setPatient({
      ...patient,
      status: "inactive",
      archived_at: new Date().toISOString(),
    });
    setMessage("Patient record archived.");
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-500">Loading patient profile...</p>
      </main>
    );
  }

  if (!patient) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-5 py-4 text-sm text-red-700">
          {error || "Patient record unavailable."}
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f7f6] px-6 py-10 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <Link href="/patients" className="text-sm font-bold text-teal-700">← Patient directory</Link>

        <div className="mt-5 grid gap-6 xl:grid-cols-[0.7fr_1.3fr]">
          <section className="cp-card h-fit rounded-[28px] p-6">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-700 text-xl font-black text-white">
              {patient.full_name.slice(0, 2).toUpperCase()}
            </div>
            <h1 className="mt-5 text-2xl font-black text-slate-950">{patient.full_name}</h1>
            <p className="mt-1 text-sm font-bold text-teal-700">{patient.patient_code || "Patient ID pending"}</p>
            <span className={`mt-4 inline-flex rounded-full px-3 py-1 text-xs font-bold ${patient.archived_at ? "bg-slate-200 text-slate-700" : "bg-teal-100 text-teal-700"}`}>
              {patient.archived_at ? "Archived" : patient.status}
            </span>

            <dl className="mt-6 space-y-4 text-sm">
              <div><dt className="text-xs text-slate-400">Email</dt><dd className="mt-1 font-bold">{patient.email || "Not recorded"}</dd></div>
              <div><dt className="text-xs text-slate-400">Phone</dt><dd className="mt-1 font-bold">{patient.phone}</dd></div>
              <div><dt className="text-xs text-slate-400">Date of birth</dt><dd className="mt-1 font-bold">{patient.date_of_birth || "Not recorded"}</dd></div>
              <div><dt className="text-xs text-slate-400">Sex</dt><dd className="mt-1 font-bold">{patient.sex || "Prefer not to say"}</dd></div>
              <div><dt className="text-xs text-slate-400">Blood group</dt><dd className="mt-1 font-bold">{patient.blood_group || "Not recorded"}</dd></div>
              <div><dt className="text-xs text-slate-400">Address</dt><dd className="mt-1 font-bold">{patient.address || "Not recorded"}</dd></div>
            </dl>

            {error ? <p role="alert" className="mt-5 text-sm text-red-700">{error}</p> : null}
            {message ? <p role="status" className="mt-5 text-sm text-teal-700">{message}</p> : null}

            {!patient.archived_at ? (
              <button type="button" onClick={archivePatient} className="mt-6 w-full rounded-xl border border-red-200 px-4 py-3 text-sm font-bold text-red-700">
                Archive patient
              </button>
            ) : null}
          </section>

          <div className="space-y-6">
            <section className="cp-card rounded-[28px] p-6">
              <h2 className="text-lg font-black">Clinical profile</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <article className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-400">Known allergies</p><p className="mt-2 text-sm font-bold">{patient.allergies || "No information recorded"}</p></article>
                <article className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-400">Existing conditions</p><p className="mt-2 text-sm font-bold">{patient.existing_conditions || "No information recorded"}</p></article>
                <article className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-400">Current medications</p><p className="mt-2 text-sm font-bold">{patient.current_medications || "No information recorded"}</p></article>
                <article className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-400">Emergency contact</p><p className="mt-2 text-sm font-bold">{patient.emergency_contact_name || "Not recorded"}<br />{patient.emergency_contact_phone || ""}</p></article>
              </div>
            </section>

            <section className="cp-card rounded-[28px] p-6">
              <h2 className="text-lg font-black">Timeline</h2>
              <div className="mt-5 space-y-3">
                {consents.map((consent) => (
                  <article key={consent.id} className="rounded-xl border border-slate-100 p-4 text-sm">
                    <p className="font-bold">{consent.consent_type.replace("_", " ")}</p>
                    <p className="mt-1 text-xs text-slate-500">{consent.revoked_at ? "Revoked" : consent.accepted_at ? "Accepted" : "Pending"}</p>
                  </article>
                ))}
                {appointments.map((appointment) => (
                  <article key={appointment.id} className="rounded-xl border border-slate-100 p-4 text-sm">
                    <p className="font-bold">Appointment · {appointment.status}</p>
                    <p className="mt-1 text-xs text-slate-500">{new Date(appointment.starts_at).toLocaleString()} · {appointment.reason || "No reason"}</p>
                  </article>
                ))}
                {records.map((record) => (
                  <article key={record.id} className="rounded-xl border border-slate-100 p-4 text-sm">
                    <p className="font-bold">{record.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{record.record_type.replace("_", " ")} · {new Date(record.recorded_at).toLocaleString()}</p>
                  </article>
                ))}
                {consents.length === 0 && appointments.length === 0 && records.length === 0 ? (
                  <p className="text-sm text-slate-500">No timeline events recorded.</p>
                ) : null}
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
