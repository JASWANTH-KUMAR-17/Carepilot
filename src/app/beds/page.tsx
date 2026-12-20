"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Organization = { id: string; name: string; is_demo: boolean };
type Bed = {
  id: string;
  ward: string;
  floor: string | null;
  bed_number: string;
  bed_type: string;
  status: "available" | "occupied" | "reserved" | "under_maintenance";
};

export default function BedsPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [isDemo, setIsDemo] = useState(false);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [patients, setPatients] = useState<Array<{ id: string; full_name: string; patient_code: string | null }>>([]);
  const [allocations, setAllocations] = useState<
    Array<{
      id: string;
      bed_id: string;
      patient_id: string;
      admitted_at: string;
      discharged_at: string | null;
      reason: string | null;
    }>
  >([]);
  const [selectedBedId, setSelectedBedId] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [allocationReason, setAllocationReason] = useState("");
  const [bedWard, setBedWard] = useState("");
  const [bedFloor, setBedFloor] = useState("");
  const [bedNumber, setBedNumber] = useState("");
  const [bedType, setBedType] = useState("General");

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/login");
        return;
      }
      const { data: memberships } = await supabase
        .from("organization_memberships")
        .select("organization_id, organizations(id, name, is_demo)")
        .eq("user_id", user.id)
        .eq("status", "active");
      const available = (memberships ?? [])
        .map((membership) => {
          const organization = Array.isArray(membership.organizations)
            ? membership.organizations[0]
            : membership.organizations;
          return organization ? {
            id: organization.id,
            name: organization.name,
            is_demo: organization.is_demo,
          } : null;
        })
        .filter((organization): organization is Organization => Boolean(organization));
      setOrganizations(available);
      if (available[0]) {
        setOrganizationId(available[0].id);
        setIsDemo(available[0].is_demo);
        await Promise.all([
          loadBeds(available[0].id),
          loadPatients(available[0].id),
          loadAllocations(available[0].id),
        ]);
      }
      setLoading(false);
    }
    load();
  }, [router]);

  async function loadBeds(selectedOrganizationId: string) {
    const supabase = createClient();
    const { data, error: requestError } = await supabase
      .from("hospital_beds")
      .select("id, ward, floor, bed_number, bed_type, status")
      .eq("organization_id", selectedOrganizationId)
      .order("ward");
    if (requestError) setError(requestError.message);
    else setBeds(data ?? []);
  }

  async function loadPatients(selectedOrganizationId: string) {
    const supabase = createClient();
    const { data, error: requestError } = await supabase
      .from("patients")
      .select("id, full_name, patient_code")
      .eq("organization_id", selectedOrganizationId)
      .eq("status", "active")
      .is("archived_at", null)
      .order("full_name");
    if (requestError) setError(requestError.message);
    else setPatients(data ?? []);
  }

  async function loadAllocations(selectedOrganizationId: string) {
    const supabase = createClient();
    const { data, error: requestError } = await supabase
      .from("bed_allocations")
      .select("id, bed_id, patient_id, admitted_at, discharged_at, reason")
      .eq("organization_id", selectedOrganizationId)
      .order("admitted_at", { ascending: false })
      .limit(50);
    if (requestError) setError(requestError.message);
    else setAllocations(data ?? []);
  }

  async function changeOrganization(event: React.ChangeEvent<HTMLSelectElement>) {
    const selectedId = event.target.value;
    const selected = organizations.find((organization) => organization.id === selectedId);
    setOrganizationId(selectedId);
    setIsDemo(selected?.is_demo ?? false);
    setError("");
    await Promise.all([
      loadBeds(selectedId),
      loadPatients(selectedId),
      loadAllocations(selectedId),
    ]);
  }

  async function addBed(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const supabase = createClient();
    const { error: requestError } = await supabase.rpc("add_hospital_bed", {
      p_organization_id: organizationId,
      p_ward: bedWard,
      p_floor: bedFloor,
      p_bed_number: bedNumber,
      p_bed_type: bedType,
      p_status: "available",
    });
    if (requestError) {
      setError(requestError.message);
      return;
    }
    setBedWard("");
    setBedFloor("");
    setBedNumber("");
    setBedType("General");
    setMessage("Bed registered.");
    await loadBeds(organizationId);
  }

  async function allocateBed(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!selectedBedId || !selectedPatientId) {
      setError("Select a bed and patient.");
      return;
    }
    const supabase = createClient();
    const { error: requestError } = await supabase.rpc("allocate_bed", {
      p_bed_id: selectedBedId,
      p_patient_id: selectedPatientId,
      p_reason: allocationReason,
    });
    if (requestError) {
      setError(requestError.message);
      return;
    }
    setSelectedBedId("");
    setSelectedPatientId("");
    setAllocationReason("");
    setMessage("Patient allocated to bed.");
    await Promise.all([
      loadBeds(organizationId),
      loadAllocations(organizationId),
    ]);
  }

  async function dischargeBed(bedId: string) {
    const reason = window.prompt("Discharge or release reason");
    setError("");
    setMessage("");
    const supabase = createClient();
    const { error: requestError } = await supabase.rpc("discharge_bed", {
      p_bed_id: bedId,
      p_reason: reason?.trim() || null,
    });
    if (requestError) {
      setError(requestError.message);
      return;
    }
    setMessage("Bed released.");
    await Promise.all([
      loadBeds(organizationId),
      loadAllocations(organizationId),
    ]);
  }

  if (loading) {
    return <main className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading beds...</main>;
  }

  const filteredBeds = filter === "all" ? beds : beds.filter((bed) => bed.status === filter);
  const counts = {
    available: beds.filter((bed) => bed.status === "available").length,
    occupied: beds.filter((bed) => bed.status === "occupied").length,
    reserved: beds.filter((bed) => bed.status === "reserved").length,
    maintenance: beds.filter((bed) => bed.status === "under_maintenance").length,
  };

  const statusClass: Record<Bed["status"], string> = {
    available: "bg-teal-100 text-teal-700",
    occupied: "bg-sky-100 text-sky-700",
    reserved: "bg-amber-100 text-amber-700",
    under_maintenance: "bg-red-100 text-red-700",
  };

  return (
    <main className="min-h-screen bg-[#f4f7f6] px-6 py-10 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-teal-700">Hospital operations</p>
            <h1 className="mt-2 text-3xl font-black text-slate-950">Bed management</h1>
            {isDemo ? <p className="mt-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">DEMO HOSPITAL · Fictional sample data</p> : null}
          </div>
          {allocations.length > 0 ? (
            <section className="cp-card mt-6 rounded-[24px] p-5">
              <h2 className="font-black text-slate-950">Allocation history</h2>
              <div className="mt-4 space-y-2">
                {allocations.slice(0, 20).map((allocation) => (
                  <article key={allocation.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 text-sm">
                    <div>
                      <p className="font-bold">
                        Bed {beds.find((bed) => bed.id === allocation.bed_id)?.bed_number || "record"} · Patient {patients.find((patient) => patient.id === allocation.patient_id)?.full_name || allocation.patient_id}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Admitted {new Date(allocation.admitted_at).toLocaleString()}
                      </p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${allocation.discharged_at ? "bg-slate-100 text-slate-600" : "bg-sky-100 text-sky-700"}`}>
                      {allocation.discharged_at ? "Discharged" : "Active"}
                    </span>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
          {organizations.length > 0 ? (
            <select value={organizationId} onChange={changeOrganization} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold">
              {organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}
            </select>
          ) : null}
        </div>

        {error ? <p role="alert" className="mt-6 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
        {message ? <p role="status" className="mt-6 rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-sm text-teal-700">{message}</p> : null}

        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <form onSubmit={addBed} className="cp-card rounded-[24px] p-5">
            <h2 className="font-black text-slate-950">Register bed</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input required value={bedWard} onChange={(event) => setBedWard(event.target.value)} placeholder="Ward" className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
              <input value={bedFloor} onChange={(event) => setBedFloor(event.target.value)} placeholder="Floor" className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
              <input required value={bedNumber} onChange={(event) => setBedNumber(event.target.value)} placeholder="Bed number" className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
              <select value={bedType} onChange={(event) => setBedType(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-3 text-sm">
                <option>General</option>
                <option>ICU</option>
                <option>Private</option>
                <option>Pediatric</option>
                <option>Maternity</option>
              </select>
            </div>
            <button type="submit" className="mt-4 rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white">Add bed</button>
          </form>

          <form onSubmit={allocateBed} className="cp-card rounded-[24px] p-5">
            <h2 className="font-black text-slate-950">Allocate bed</h2>
            <div className="mt-4 grid gap-3">
              <select required value={selectedBedId} onChange={(event) => setSelectedBedId(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-3 text-sm">
                <option value="">Select available bed</option>
                {beds.filter((bed) => bed.status === "available").map((bed) => (
                  <option key={bed.id} value={bed.id}>{bed.ward} · {bed.bed_number}</option>
                ))}
              </select>
              <select required value={selectedPatientId} onChange={(event) => setSelectedPatientId(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-3 text-sm">
                <option value="">Select patient</option>
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>{patient.patient_code || "CP"} · {patient.full_name}</option>
                ))}
              </select>
              <input value={allocationReason} onChange={(event) => setAllocationReason(event.target.value)} placeholder="Admission reason" className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
            </div>
            <button type="submit" className="mt-4 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white">Allocate patient</button>
          </form>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ["Available", counts.available, "available"],
            ["Occupied", counts.occupied, "occupied"],
            ["Reserved", counts.reserved, "reserved"],
            ["Maintenance", counts.maintenance, "under_maintenance"],
          ].map(([label, count, value]) => (
            <button key={String(value)} type="button" onClick={() => setFilter(String(value))} className="cp-card rounded-[22px] p-5 text-left">
              <p className="text-xs font-bold text-slate-500">{label}</p>
              <strong className="mt-3 block text-3xl font-black text-slate-950">{count}</strong>
            </button>
          ))}
        </div>

        <button type="button" onClick={() => setFilter("all")} className="mt-5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold">Show all beds</button>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredBeds.map((bed) => (
            <article key={bed.id} className="cp-card rounded-[24px] p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-slate-400">{bed.ward}</p>
                  <h2 className="mt-2 text-xl font-black text-slate-950">Bed {bed.bed_number}</h2>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass[bed.status]}`}>{bed.status.replace("_", " ")}</span>
              </div>
              <div className="mt-5 text-xs text-slate-500">
                <p>{bed.floor || "Floor not set"}</p>
                <p className="mt-1">{bed.bed_type} bed</p>
              </div>
              {bed.status === "occupied" ? (
                <button
                  type="button"
                  onClick={() => dischargeBed(bed.id)}
                  className="mt-4 w-full rounded-xl border border-teal-200 px-3 py-2 text-xs font-bold text-teal-700"
                >
                  Discharge / release
                </button>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
