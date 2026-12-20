"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Organization = { id: string; name: string };
type Branch = { id: string; name: string; code: string | null; address: string | null; is_active: boolean };
type Department = { id: string; name: string; code: string | null; description: string | null; is_active: boolean };

export default function HospitalFoundationPage() {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [branchName, setBranchName] = useState("");
  const [branchCode, setBranchCode] = useState("");
  const [branchAddress, setBranchAddress] = useState("");
  const [departmentName, setDepartmentName] = useState("");
  const [departmentCode, setDepartmentCode] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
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
        .select("organization_id, role, organizations(id, name)")
        .eq("user_id", user.id)
        .eq("status", "active")
        .in("role", ["hospital_owner", "admin"]);

      const available = (memberships ?? [])
        .map((membership) => {
          const organization = Array.isArray(membership.organizations)
            ? membership.organizations[0]
            : membership.organizations;
          return organization ? { id: organization.id, name: organization.name } : null;
        })
        .filter((organization): organization is Organization => Boolean(organization));

      setOrganizations(available);
      if (available[0]) {
        setOrganizationId(available[0].id);
        await Promise.all([loadBranches(available[0].id), loadDepartments(available[0].id)]);
      }
      setLoading(false);
    }
    load();
  }, [router]);

  async function loadBranches(selectedOrganizationId: string) {
    const supabase = createClient();
    const { data, error: requestError } = await supabase
      .from("hospital_branches")
      .select("id, name, code, address, is_active")
      .eq("organization_id", selectedOrganizationId)
      .order("name");
    if (requestError) setError(requestError.message);
    else setBranches(data ?? []);
  }

  async function loadDepartments(selectedOrganizationId: string) {
    const supabase = createClient();
    const { data, error: requestError } = await supabase
      .from("departments")
      .select("id, name, code, description, is_active")
      .eq("organization_id", selectedOrganizationId)
      .order("name");
    if (requestError) setError(requestError.message);
    else setDepartments(data ?? []);
  }

  async function changeOrganization(event: React.ChangeEvent<HTMLSelectElement>) {
    const selectedOrganizationId = event.target.value;
    setOrganizationId(selectedOrganizationId);
    setError("");
    await Promise.all([loadBranches(selectedOrganizationId), loadDepartments(selectedOrganizationId)]);
  }

  async function addBranch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const supabase = createClient();
    const { error: requestError } = await supabase.from("hospital_branches").insert({
      organization_id: organizationId,
      name: branchName.trim(),
      code: branchCode.trim() || null,
      address: branchAddress.trim() || null,
    });
    if (requestError) setError(requestError.message);
    else {
      setBranchName("");
      setBranchCode("");
      setBranchAddress("");
      setMessage("Branch added.");
      await loadBranches(organizationId);
    }
  }

  async function addDepartment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const supabase = createClient();
    const { error: requestError } = await supabase.from("departments").insert({
      organization_id: organizationId,
      name: departmentName.trim(),
      code: departmentCode.trim() || null,
    });
    if (requestError) setError(requestError.message);
    else {
      setDepartmentName("");
      setDepartmentCode("");
      setMessage("Department added.");
      await loadDepartments(organizationId);
    }
  }

  if (loading) {
    return <main className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading hospital foundation...</main>;
  }

  return (
    <main className="min-h-screen bg-[#f4f7f6] px-6 py-10 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-teal-700">Hospital foundation</p>
            <h1 className="mt-2 text-3xl font-black text-slate-950">Branches and departments</h1>
          </div>
          {organizations.length > 0 ? (
            <select value={organizationId} onChange={changeOrganization} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold">
              {organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}
            </select>
          ) : null}
        </div>

        {error ? <p role="alert" className="mt-6 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
        {message ? <p role="status" className="mt-6 rounded-xl border border-teal-100 bg-teal-50 px-4 py-3 text-sm text-teal-700">{message}</p> : null}

        {organizations.length === 0 ? (
          <section className="cp-card mt-8 rounded-[28px] p-8 text-center">
            <h2 className="text-xl font-black">Hospital administrator access required</h2>
            <p className="mt-2 text-sm text-slate-500">Create or join an organization to manage its branches.</p>
          </section>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <section className="cp-card rounded-[28px] p-6">
              <h2 className="text-xl font-black">Branches</h2>
              <form onSubmit={addBranch} className="mt-5 grid gap-3">
                <input required value={branchName} onChange={(event) => setBranchName(event.target.value)} placeholder="Branch name" className="rounded-xl border border-slate-200 px-4 py-3 text-sm" />
                <input value={branchCode} onChange={(event) => setBranchCode(event.target.value)} placeholder="Branch code" className="rounded-xl border border-slate-200 px-4 py-3 text-sm" />
                <input value={branchAddress} onChange={(event) => setBranchAddress(event.target.value)} placeholder="Address" className="rounded-xl border border-slate-200 px-4 py-3 text-sm" />
                <button type="submit" className="rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white">Add branch</button>
              </form>
              <div className="mt-5 space-y-2">
                {branches.length === 0 ? <p className="text-sm text-slate-500">No branches added.</p> : branches.map((branch) => (
                  <article key={branch.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <p className="font-bold">{branch.name}</p>
                    <p className="mt-1 text-xs text-slate-500">{branch.code || "No code"} · {branch.address || "Address not set"}</p>
                  </article>
                ))}
              </div>
            </section>

            <section className="cp-card rounded-[28px] p-6">
              <h2 className="text-xl font-black">Departments</h2>
              <form onSubmit={addDepartment} className="mt-5 grid gap-3">
                <input required value={departmentName} onChange={(event) => setDepartmentName(event.target.value)} placeholder="Department name" className="rounded-xl border border-slate-200 px-4 py-3 text-sm" />
                <input value={departmentCode} onChange={(event) => setDepartmentCode(event.target.value)} placeholder="Department code" className="rounded-xl border border-slate-200 px-4 py-3 text-sm" />
                <button type="submit" className="rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white">Add department</button>
              </form>
              <div className="mt-5 space-y-2">
                {departments.length === 0 ? <p className="text-sm text-slate-500">No departments added.</p> : departments.map((department) => (
                  <article key={department.id} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <p className="font-bold">{department.name}</p>
                    <p className="mt-1 text-xs text-slate-500">{department.code || "No code"}</p>
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
