"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Organization = { id: string; name: string; is_demo: boolean };
type InventoryItem = {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  minimum_threshold: number;
  expiry_date: string | null;
  supplier_name: string | null;
};

export default function InventoryPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [isDemo, setIsDemo] = useState(false);
  const [items, setItems] = useState<InventoryItem[]>([]);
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
        await loadItems(available[0].id);
      }
      setLoading(false);
    }
    load();
  }, [router]);

  async function loadItems(selectedOrganizationId: string) {
    const supabase = createClient();
    const { data, error: requestError } = await supabase
      .from("inventory_items")
      .select("id, name, category, quantity, unit, minimum_threshold, expiry_date, supplier_name")
      .eq("organization_id", selectedOrganizationId)
      .order("name");
    if (requestError) setError(requestError.message);
    else setItems(data ?? []);
  }

  async function changeOrganization(event: React.ChangeEvent<HTMLSelectElement>) {
    const selectedId = event.target.value;
    const selected = organizations.find((organization) => organization.id === selectedId);
    setOrganizationId(selectedId);
    setIsDemo(selected?.is_demo ?? false);
    setError("");
    await loadItems(selectedId);
  }

  if (loading) {
    return <main className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading inventory...</main>;
  }

  const today = new Date();
  const filteredItems = items.filter((item) => {
    if (filter === "all") return true;
    if (filter === "low") return item.quantity <= item.minimum_threshold;
    if (filter === "expiry") {
      if (!item.expiry_date) return false;
      const expiry = new Date(`${item.expiry_date}T00:00:00`);
      const days = (expiry.getTime() - today.getTime()) / 86400000;
      return days >= 0 && days <= 180;
    }
    if (filter === "expired") {
      return item.expiry_date ? new Date(`${item.expiry_date}T00:00:00`) < today : false;
    }
    return true;
  });

  return (
    <main className="min-h-screen bg-[#f4f7f6] px-6 py-10 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-teal-700">Hospital operations</p>
            <h1 className="mt-2 text-3xl font-black text-slate-950">Inventory</h1>
            {isDemo ? <p className="mt-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">DEMO HOSPITAL · Fictional sample data</p> : null}
          </div>
          {organizations.length > 0 ? (
            <select value={organizationId} onChange={changeOrganization} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold">
              {organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}
            </select>
          ) : null}
        </div>

        {error ? <p role="alert" className="mt-6 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

        <div className="mt-8 flex flex-wrap gap-2">
          {[
            ["all", "All items"],
            ["low", "Low stock"],
            ["expiry", "Near expiry"],
            ["expired", "Expired"],
          ].map(([value, label]) => (
            <button key={value} type="button" onClick={() => setFilter(value)} className={`rounded-full px-4 py-2 text-xs font-bold ${filter === value ? "bg-slate-950 text-white" : "border border-slate-200 bg-white text-slate-600"}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((item) => {
            const isLow = item.quantity <= item.minimum_threshold;
            const isExpired = item.expiry_date ? new Date(`${item.expiry_date}T00:00:00`) < today : false;
            return (
              <article key={item.id} className="cp-card rounded-[24px] p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{item.category}</p>
                    <h2 className="mt-2 font-black text-slate-950">{item.name}</h2>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${isExpired ? "bg-red-100 text-red-700" : isLow ? "bg-amber-100 text-amber-700" : "bg-teal-100 text-teal-700"}`}>
                    {isExpired ? "Expired" : isLow ? "Low stock" : "Available"}
                  </span>
                </div>
                <p className="mt-5 text-3xl font-black text-slate-950">{item.quantity} <span className="text-sm font-bold text-slate-400">{item.unit}</span></p>
                <div className="mt-4 space-y-1 text-xs text-slate-500">
                  <p>Minimum: {item.minimum_threshold} {item.unit}</p>
                  <p>Expiry: {item.expiry_date || "Not applicable"}</p>
                  <p>Supplier: {item.supplier_name || "Not recorded"}</p>
                </div>
              </article>
            );
          })}
        </div>
        {filteredItems.length === 0 ? <p className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">No inventory items match this filter.</p> : null}
      </div>
    </main>
  );
}
