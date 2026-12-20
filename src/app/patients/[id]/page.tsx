"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { createClient } from "@/lib/supabase/client";

type Patient = {
  id: string;
  organization_id: string;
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
  const [organizationId, setOrganizationId] = useState("");
  const [documents, setDocuments] = useState<
    Array<{ id: string; title: string; document_type: string; storage_path: string; created_at: string }>
  >([]);
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentTitle, setDocumentTitle] = useState("");
  const [correctionField, setCorrectionField] = useState("phone");
  const [correctionValue, setCorrectionValue] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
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
          "id, organization_id, patient_code, full_name, email, phone, date_of_birth, sex, address, blood_group, allergies, existing_conditions, current_medications, emergency_contact_name, emergency_contact_phone, status, archived_at, created_at",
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
      setOrganizationId(patientData.organization_id);

      const [
        { data: appointmentData },
        { data: recordData },
        { data: consentData },
        { data: documentData },
      ] =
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
          supabase
            .from("patient_documents")
            .select("id, title, document_type, storage_path, created_at")
            .eq("patient_id", patientId)
            .order("created_at", { ascending: false }),
        ]);

      setAppointments(appointmentData ?? []);
      setRecords(recordData ?? []);
      setConsents(consentData ?? []);
      setDocuments(documentData ?? []);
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

  async function uploadDocument() {
    if (!patient || !documentFile) {
      setError("Select a document and enter a title.");
      return;
    }
    if (!documentTitle.trim()) {
      setError("Document title is required.");
      return;
    }
    if (documentFile.size > 10 * 1024 * 1024) {
      setError("Document size must be 10 MB or less.");
      return;
    }

    setError("");
    setMessage("");
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.replace("/login");
      return;
    }

    const safeName = documentFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `patients/${organizationId}/${patient.id}/${crypto.randomUUID()}-${safeName}`;
    const { error: uploadError } = await supabase.storage
      .from("patient-documents")
      .upload(storagePath, documentFile, {
        contentType: documentFile.type,
        upsert: false,
      });

    if (uploadError) {
      setError(uploadError.message);
      return;
    }

    const { error: insertError } = await supabase
      .from("patient_documents")
      .insert({
        organization_id: organizationId,
        patient_id: patient.id,
        title: documentTitle.trim(),
        document_type: documentFile.type || "application/octet-stream",
        storage_path: storagePath,
        mime_type: documentFile.type,
        file_size: documentFile.size,
        uploaded_by: user.id,
      });

    if (insertError) {
      await supabase.storage.from("patient-documents").remove([storagePath]);
      setError(insertError.message);
      return;
    }

    const uploadedTitle = documentTitle.trim();
    const uploadedMime = documentFile.type;
    setDocumentFile(null);
    setDocumentTitle("");
    setDocuments((current) => [
      {
        id: crypto.randomUUID(),
        title: uploadedTitle,
        document_type: uploadedMime,
        storage_path: storagePath,
        created_at: new Date().toISOString(),
      },
      ...current,
    ]);
    setMessage("Patient document uploaded.");
  }

  async function downloadDocument(storagePath: string) {
    setError("");
    const supabase = createClient();
    const { data, error: signedUrlError } = await supabase.storage
      .from("patient-documents")
      .createSignedUrl(storagePath, 300);

    if (signedUrlError || !data?.signedUrl) {
      setError(signedUrlError?.message || "Document could not be opened.");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function exportPatientRecord() {
    if (!patient) return;
    setError("");
    setMessage("");
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.replace("/login");
      return;
    }

    const reason = window.prompt(
      "Why are you exporting this patient record?",
      "Authorized patient care review",
    );
    if (!reason?.trim()) {
      setError("A reason is required for record export.");
      return;
    }

    const exportPayload = {
      patient,
      appointments,
      medical_records: records,
      consents,
      documents,
      exported_at: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${patient.patient_code || patient.id}-carepilot-record.json`;
    anchor.click();
    URL.revokeObjectURL(url);

    await supabase.from("patient_export_logs").insert({
      organization_id: organizationId,
      patient_id: patient.id,
      exported_by: user.id,
      export_format: "json",
      reason: reason.trim(),
    });
    setMessage("Patient record exported and export event logged.");
  }

  async function submitCorrection() {
    if (!patient) return;
    if (!correctionValue.trim()) {
      setError("Enter the corrected value.");
      return;
    }
    if (!correctionReason.trim()) {
      setError("A reason is required for record correction.");
      return;
    }

    setError("");
    setMessage("");
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.replace("/login");
      return;
    }

    const allowedFields = new Set([
      "phone",
      "email",
      "address",
      "blood_group",
      "allergies",
      "existing_conditions",
      "current_medications",
      "emergency_contact_name",
      "emergency_contact_phone",
    ]);
    if (!allowedFields.has(correctionField)) {
      setError("This field cannot be corrected from this screen.");
      return;
    }

    const previousValue =
      patient[correctionField as keyof Patient] as string | null;
    const updatePayload: Record<string, string | null> = {
      [correctionField]: correctionValue.trim() || null,
      updated_at: new Date().toISOString(),
    };

    const { error: updateError } = await supabase
      .from("patients")
      .update(updatePayload)
      .eq("id", patient.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    await supabase.from("patient_record_corrections").insert({
      organization_id: organizationId,
      patient_id: patient.id,
      field_name: correctionField,
      previous_value: { value: previousValue },
      corrected_value: { value: correctionValue.trim() },
      reason: correctionReason.trim(),
      corrected_by: user.id,
    });

    setPatient({
      ...patient,
      [correctionField]: correctionValue.trim(),
    } as Patient);
    setCorrectionValue("");
    setCorrectionReason("");
    setMessage("Patient record corrected and change logged.");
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
            <button type="button" onClick={exportPatientRecord} className="mt-3 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700">
              Export patient record
            </button>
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
              <h2 className="text-lg font-black">Documents</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={documentTitle}
                  onChange={(event) => setDocumentTitle(event.target.value)}
                  placeholder="Document title"
                  className="rounded-xl border border-slate-200 px-4 py-3 text-sm"
                />
                <input
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  onChange={(event) => setDocumentFile(event.target.files?.[0] ?? null)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <button type="button" onClick={uploadDocument} className="mt-3 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white">
                Upload private document
              </button>
              <div className="mt-5 space-y-2">
                {documents.length === 0 ? (
                  <p className="text-sm text-slate-500">No documents uploaded.</p>
                ) : documents.map((document) => (
                  <button
                    type="button"
                    key={document.id}
                    onClick={() => downloadDocument(document.storage_path)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-100 p-4 text-left text-sm"
                  >
                    <span>
                      <strong>{document.title}</strong>
                      <small className="mt-1 block text-slate-400">{document.document_type}</small>
                    </span>
                    <span className="text-xs font-bold text-teal-700">Open</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="cp-card rounded-[28px] p-6">
              <h2 className="text-lg font-black">Correct patient information</h2>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                Corrections are audited. A reason is required, and the original value is retained in the audit log.
              </p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <select
                  value={correctionField}
                  onChange={(event) => setCorrectionField(event.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-3 text-sm"
                >
                  <option value="phone">Phone</option>
                  <option value="email">Email</option>
                  <option value="address">Address</option>
                  <option value="blood_group">Blood group</option>
                  <option value="allergies">Allergies</option>
                  <option value="existing_conditions">Existing conditions</option>
                  <option value="current_medications">Current medications</option>
                  <option value="emergency_contact_name">Emergency contact name</option>
                  <option value="emergency_contact_phone">Emergency contact phone</option>
                </select>
                <input
                  type="text"
                  value={correctionValue}
                  onChange={(event) => setCorrectionValue(event.target.value)}
                  placeholder="Corrected value"
                  className="rounded-xl border border-slate-200 px-4 py-3 text-sm"
                />
              </div>
              <textarea
                value={correctionReason}
                onChange={(event) => setCorrectionReason(event.target.value)}
                rows={3}
                placeholder="Reason for correction"
                className="mt-3 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm"
              />
              <button type="button" onClick={submitCorrection} className="mt-3 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white">
                Apply audited correction
              </button>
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
