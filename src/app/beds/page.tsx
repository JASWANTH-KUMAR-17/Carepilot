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
  const [loading, setLoading] = useState(true);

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
        await loadBeds(available[0].id);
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

  async function changeOrganization(event: React.ChangeEvent<HTMLSelectElement>) {
    const selectedId = event.target.value;
    const selected = organizations.find((organization) => organization.id === selectedId);
    setOrganizationId(selectedId);
    setIsDemo(selected?.is_demo ?? false);
    setError("");
    await loadBeds(selectedId);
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
          {organizations.length > 0 ? (
            <select value={organizationId} onChange={changeOrganization} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold">
              {organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}
            </select>
          ) : null}
        </div>

        {error ? <p role="alert" className="mt-6 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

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
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
