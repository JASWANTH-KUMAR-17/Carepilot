"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Organization = { id: string; name: string; is_demo: boolean };
type InventoryItem = {
  id: string;
  name: string;
  category: string;
  description: string | null;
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
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [itemName, setItemName] = useState("");
  const [itemCategory, setItemCategory] = useState("Medicine");
  const [itemDescription, setItemDescription] = useState("");
  const [itemQuantity, setItemQuantity] = useState("0");
  const [itemUnit, setItemUnit] = useState("unit");
  const [itemThreshold, setItemThreshold] = useState("0");
  const [itemExpiry, setItemExpiry] = useState("");
  const [itemSupplier, setItemSupplier] = useState("");
  const [selectedItemId, setSelectedItemId] = useState("");
  const [transactionType, setTransactionType] = useState("received");
  const [transactionQuantity, setTransactionQuantity] = useState("1");
  const [transactionReference, setTransactionReference] = useState("");
  const [transactionNotes, setTransactionNotes] = useState("");
  const [transactions, setTransactions] = useState<
    Array<{
      id: string;
      transaction_type: string;
      quantity_change: number;
      reference: string | null;
      notes: string | null;
      created_at: string;
    }>
  >([]);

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
      .select("id, name, category, description, quantity, unit, minimum_threshold, expiry_date, supplier_name")
      .eq("organization_id", selectedOrganizationId)
      .order("name");
    if (requestError) setError(requestError.message);
    else setItems(data ?? []);
  }

  async function loadTransactions(selectedItemId: string) {
    if (!selectedItemId) {
      setTransactions([]);
      return;
    }
    const supabase = createClient();
    const { data, error: requestError } = await supabase
      .from("inventory_transactions")
      .select("id, transaction_type, quantity_change, reference, notes, created_at")
      .eq("item_id", selectedItemId)
      .order("created_at", { ascending: false })
      .limit(30);
    if (requestError) setError(requestError.message);
    else setTransactions(data ?? []);
  }

  async function addInventoryItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const quantity = Number(itemQuantity);
    const threshold = Number(itemThreshold);
    if (!Number.isInteger(quantity) || quantity < 0) {
      setError("Opening quantity must be a whole number of zero or more.");
      return;
    }
    if (!Number.isInteger(threshold) || threshold < 0) {
      setError("Minimum threshold must be a whole number of zero or more.");
      return;
    }
    const supabase = createClient();
    const { error: requestError } = await supabase.rpc("add_inventory_item", {
      p_organization_id: organizationId,
      p_name: itemName,
      p_category: itemCategory,
      p_description: itemDescription,
      p_quantity: quantity,
      p_unit: itemUnit,
      p_minimum_threshold: threshold,
      p_expiry_date: itemExpiry || null,
      p_supplier_name: itemSupplier,
    });
    if (requestError) {
      setError(requestError.message);
      return;
    }
    setItemName("");
    setItemDescription("");
    setItemQuantity("0");
    setItemThreshold("0");
    setItemExpiry("");
    setItemSupplier("");
    setShowAdd(false);
    setMessage("Inventory item added.");
    await loadItems(organizationId);
  }

  async function applyTransaction(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!selectedItemId) {
      setError("Select an inventory item.");
      return;
    }
    const quantity = Number(transactionQuantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      setError("Transaction quantity must be a positive whole number.");
      return;
    }
    const supabase = createClient();
    const { error: requestError } = await supabase.rpc(
      "apply_inventory_transaction",
      {
        p_item_id: selectedItemId,
        p_transaction_type: transactionType,
        p_quantity_change: quantity,
        p_reference: transactionReference,
        p_notes: transactionNotes,
      },
    );
    if (requestError) {
      setError(requestError.message);
      return;
    }
    setTransactionQuantity("1");
    setTransactionReference("");
    setTransactionNotes("");
    setMessage("Stock transaction recorded.");
    await Promise.all([
      loadItems(organizationId),
      loadTransactions(selectedItemId),
    ]);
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
          <button
            type="button"
            onClick={() => setShowAdd((current) => !current)}
            className="ml-auto rounded-full bg-slate-950 px-4 py-2 text-xs font-bold text-white"
          >
            {showAdd ? "Close form" : "+ Add inventory item"}
          </button>
        </div>

        {message ? (
          <p role="status" className="mt-4 rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-sm text-teal-700">
            {message}
          </p>
        ) : null}

        {showAdd ? (
          <form onSubmit={addInventoryItem} className="cp-card mt-5 rounded-[24px] p-5">
            <h2 className="font-black text-slate-950">Add inventory item</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
              <input required value={itemName} onChange={(event) => setItemName(event.target.value)} placeholder="Item name" className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
              <select value={itemCategory} onChange={(event) => setItemCategory(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-3 text-sm">
                <option>Medicine</option>
                <option>Consumable</option>
                <option>Protective Equipment</option>
                <option>Laboratory</option>
                <option>Equipment</option>
                <option>Other</option>
              </select>
              <input required type="number" min="0" value={itemQuantity} onChange={(event) => setItemQuantity(event.target.value)} placeholder="Opening quantity" className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
              <input required value={itemUnit} onChange={(event) => setItemUnit(event.target.value)} placeholder="Unit" className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
              <input required type="number" min="0" value={itemThreshold} onChange={(event) => setItemThreshold(event.target.value)} placeholder="Minimum threshold" className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
              <input type="date" value={itemExpiry} onChange={(event) => setItemExpiry(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
              <input value={itemSupplier} onChange={(event) => setItemSupplier(event.target.value)} placeholder="Supplier" className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
              <input value={itemDescription} onChange={(event) => setItemDescription(event.target.value)} placeholder="Description" className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
            </div>
            <button type="submit" className="mt-4 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white">Save item</button>
          </form>
        ) : null}

        <form onSubmit={applyTransaction} className="cp-card mt-5 rounded-[24px] p-5">
          <h2 className="font-black text-slate-950">Stock transaction</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-5">
            <select
              value={selectedItemId}
              onChange={(event) => {
                setSelectedItemId(event.target.value);
                void loadTransactions(event.target.value);
              }}
              className="rounded-xl border border-slate-200 px-3 py-3 text-sm"
            >
              <option value="">Select item</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
            <select value={transactionType} onChange={(event) => setTransactionType(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-3 text-sm">
              <option value="received">Received</option>
              <option value="issued">Issued</option>
              <option value="adjusted">Adjustment</option>
              <option value="returned">Returned</option>
              <option value="expired">Expired</option>
            </select>
            <input required type="number" min="1" value={transactionQuantity} onChange={(event) => setTransactionQuantity(event.target.value)} placeholder="Quantity" className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
            <input value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} placeholder="Reference" className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
            <input value={transactionNotes} onChange={(event) => setTransactionNotes(event.target.value)} placeholder="Notes" className="rounded-xl border border-slate-200 px-3 py-3 text-sm" />
          </div>
          <button type="submit" className="mt-4 rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white">Record transaction</button>
        </form>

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

        {transactions.length > 0 ? (
          <section className="cp-card mt-6 rounded-[24px] p-5">
            <h2 className="font-black text-slate-950">Recent stock transactions</h2>
            <div className="mt-4 space-y-2">
              {transactions.map((transaction) => (
                <article key={transaction.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 text-sm">
                  <div>
                    <p className="font-bold capitalize">{transaction.transaction_type}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {transaction.reference || "No reference"} · {transaction.notes || "No notes"}
                    </p>
                  </div>
                  <div className="text-right">
                    <strong className={transaction.quantity_change < 0 ? "text-red-700" : "text-teal-700"}>
                      {transaction.quantity_change > 0 ? "+" : ""}{transaction.quantity_change}
                    </strong>
                    <p className="mt-1 text-xs text-slate-400">{new Date(transaction.created_at).toLocaleString()}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
