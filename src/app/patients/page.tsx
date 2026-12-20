"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Organization = {
  id: string;
  name: string;
};

type Patient = {
  id: string;
  patient_code: string | null;
  full_name: string;
  email: string | null;
  phone: string;
  date_of_birth: string | null;
  sex: string | null;
  status: string;
};

type DuplicateMatch = {
  id: string;
  patient_code: string | null;
  full_name: string;
  phone: string;
  email: string | null;
  match_reason: string;
};

export default function PatientsPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [sex, setSex] = useState("");
  const [address, setAddress] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [allergies, setAllergies] = useState("");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState<DuplicateMatch[]>([]);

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
        const { data, error: patientsError } = await supabase
          .from("patients")
          .select("id, patient_code, full_name, email, phone, date_of_birth, sex, status")
          .eq("organization_id", available[0].id)
          .order("created_at", { ascending: false });

        if (patientsError) {
          setError(patientsError.message);
        } else {
          setPatients(data ?? []);
        }
      }
      setLoading(false);
    }

    load();
  }, [router]);

  async function loadPatients(selectedOrganizationId: string) {
    const supabase = createClient();
    let query = supabase
      .from("patients")
      .select("id, patient_code, full_name, email, phone, date_of_birth, sex, status")
      .eq("organization_id", selectedOrganizationId)
      .order("created_at", { ascending: false });

    if (search.trim()) {
      query = query.or(
        `full_name.ilike.%${search.trim()}%,phone.ilike.%${search.trim()}%,email.ilike.%${search.trim()}%`,
      );
    }

    const { data, error: patientsError } = await query;
    if (patientsError) {
      setError(patientsError.message);
      return;
    }
    setPatients(data ?? []);
  }

  async function handleOrganizationChange(
    event: React.ChangeEvent<HTMLSelectElement>,
  ) {
    const selectedOrganizationId = event.target.value;
    setOrganizationId(selectedOrganizationId);
    setError("");
    await loadPatients(selectedOrganizationId);
  }

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    await loadPatients(organizationId);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (email.trim()) {
      const normalizedEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        setError("Enter a valid email address such as name@example.com.");
        return;
      }
    }

    if (dateOfBirth) {
      const birthDate = new Date(`${dateOfBirth}T00:00:00`);
      if (birthDate > new Date()) {
        setError("Date of birth cannot be in the future.");
        return;
      }
    }

    if (!consentAccepted) {
      setError("Patient consent is required before registration.");
      return;
    }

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

    const { data: duplicateData } = await supabase.rpc(
      "find_duplicate_patients",
      {
        p_organization_id: organizationId,
        p_full_name: fullName.trim(),
        p_phone: phone.trim(),
        p_email: email.trim() ? email.trim().toLowerCase() : null,
      },
    );

    const matches = (duplicateData ?? []) as DuplicateMatch[];
    setDuplicateMatches(matches);

    if (matches.length > 0) {
      setSaving(false);
      setError(
        "Possible duplicate patient found. Review the matches before registration.",
      );
      return;
    }

    const { data: codeData } = await supabase.rpc(
      "generate_patient_code",
      { p_organization_id: organizationId },
    );

    const patientCode = codeData as string | null;
    const { data: patient, error: insertError } = await supabase
      .from("patients")
      .insert({
        organization_id: organizationId,
        patient_code: patientCode,
        full_name: fullName.trim(),
        email: email.trim() ? email.trim().toLowerCase() : null,
        phone: phone.trim(),
        date_of_birth: dateOfBirth || null,
        sex: sex || null,
        address: address.trim() || null,
        blood_group: bloodGroup || null,
        allergies: allergies.trim() || null,
        emergency_contact_name: emergencyName.trim() || null,
        emergency_contact_phone: emergencyPhone.trim() || null,
        status: "active",
        created_by: user.id,
      })
      .select("id")
      .single();

    setSaving(false);

    if (insertError) {
      setError(
        insertError.message.includes("patients_email_check")
          ? "Enter a valid email address such as name@example.com."
          : insertError.message,
      );
      return;
    }

    if (patient) {
      await supabase.from("patient_consents").insert({
        organization_id: organizationId,
        patient_id: patient.id,
        consent_type: "patient_registration",
        consent_version: "1.0",
        accepted_at: new Date().toISOString(),
        recorded_by: user.id,
      });
    }

    setFullName("");
    setEmail("");
    setPhone("");
    setDateOfBirth("");
    setSex("");
    setMessage("Patient registered.");
    await loadPatients(organizationId);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-600">Loading patients...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-3xl font-bold text-slate-950">Patients</h1>
        <p className="mt-2 text-slate-600">
          Register and search patients within your organization.
        </p>

        {organizations.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8">
            <p className="text-sm text-slate-600">
              Join or create an organization before registering patients.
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
                  Full name
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={200}
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Email
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Phone
                  <input
                    type="tel"
                    required
                    minLength={5}
                    maxLength={30}
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Date of birth
                  <input
                    type="date"
                    max={new Date().toISOString().slice(0, 10)}
                    value={dateOfBirth}
                    onChange={(event) => setDateOfBirth(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Sex
                  <select
                    value={sex}
                    onChange={(event) => setSex(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  >
                    <option value="">Prefer not to say</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="intersex">Intersex</option>
                  </select>
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Address
                  <input
                    type="text"
                    maxLength={500}
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Blood group
                  <select
                    value={bloodGroup}
                    onChange={(event) => setBloodGroup(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  >
                    <option value="">Not recorded</option>
                    <option value="A+">A+</option>
                    <option value="A-">A-</option>
                    <option value="B+">B+</option>
                    <option value="B-">B-</option>
                    <option value="AB+">AB+</option>
                    <option value="AB-">AB-</option>
                    <option value="O+">O+</option>
                    <option value="O-">O-</option>
                  </select>
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Allergies
                  <input
                    type="text"
                    maxLength={500}
                    value={allergies}
                    onChange={(event) => setAllergies(event.target.value)}
                    placeholder="Known allergies, if any"
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Emergency contact name
                  <input
                    type="text"
                    maxLength={200}
                    value={emergencyName}
                    onChange={(event) => setEmergencyName(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Emergency contact phone
                  <input
                    type="tel"
                    maxLength={30}
                    value={emergencyPhone}
                    onChange={(event) => setEmergencyPhone(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                  />
                </label>
              </div>

              <label className="mt-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(event) => setConsentAccepted(event.target.checked)}
                  className="mt-0.5"
                />
                <span>I confirm that patient registration consent has been obtained and recorded.</span>
              </label>

              {error ? (
                <p role="alert" className="mt-4 text-sm text-red-700">
                  {error}
                </p>
              ) : null}
              {duplicateMatches.length > 0 ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm font-bold text-amber-900">
                    Possible matching patients
                  </p>
                  <div className="mt-3 space-y-2">
                    {duplicateMatches.map((match) => (
                      <a
                        key={match.id}
                        href={`/patients/${match.id}`}
                        className="block rounded-lg border border-amber-100 bg-white px-3 py-2 text-sm"
                      >
                        <strong>{match.full_name}</strong>
                        {" · "}
                        {match.patient_code || "No CP ID"}
                        {" · matched by "}
                        {match.match_reason}
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
              {message ? (
                <p role="status" className="mt-4 text-sm text-teal-700">
                  {message}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={saving}
                className="mt-5 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? "Registering..." : "Register patient"}
              </button>
            </form>

            <form
              onSubmit={handleSearch}
              className="mt-8 flex gap-3"
            >
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email, or phone"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5"
              />
              <button
                type="submit"
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold"
              >
                Search
              </button>
            </form>

            <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {patients.length === 0 ? (
                <p className="p-6 text-sm text-slate-600">
                  No patients found.
                </p>
              ) : (
                patients.map((patient) => (
                  <article
                    key={patient.id}
                    className="grid gap-2 border-b border-slate-200 p-5 last:border-b-0 sm:grid-cols-4"
                  >
                    <div>
                      <a
                        href={`/patients/${patient.id}`}
                        className="font-semibold text-slate-950 hover:text-teal-700"
                      >
                        {patient.full_name}
                      </a>
                      <p className="mt-1 text-xs text-slate-500">
                        {patient.patient_code || "Patient ID pending"}
                      </p>
                      <p className="text-sm text-slate-500">{patient.status}</p>
                    </div>
                    <p className="text-sm text-slate-600">
                      {patient.phone}
                    </p>
                    <p className="text-sm text-slate-600">
                      {patient.email || "No email"}
                    </p>
                    <p className="text-sm text-slate-600">
                      {patient.date_of_birth || "DOB not set"}
                    </p>
                  </article>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
