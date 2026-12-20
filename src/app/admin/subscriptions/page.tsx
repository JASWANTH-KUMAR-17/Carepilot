"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type Plan = {
  id: string;
  name: string;
  code: string;
  monthly_price: number;
  currency: string;
  max_staff: number | null;
  max_patients: number | null;
  is_active: boolean;
};

export default function SubscriptionPlansPage() {
  const router = useRouter();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

      const { data: isSuperAdmin, error: roleError } =
        await supabase.rpc("is_super_admin");

      if (roleError || !isSuperAdmin) {
        setError("Super administrator access is required.");
        setLoading(false);
        return;
      }

      setAuthorized(true);
      const { data, error: plansError } = await supabase
        .from("subscription_plans")
        .select(
          "id, name, code, monthly_price, currency, max_staff, max_patients, is_active",
        )
        .order("monthly_price");

      if (plansError) {
        setError(plansError.message);
      } else {
        setPlans(data ?? []);
      }
      setLoading(false);
    }

    load();
  }, [router]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-slate-600">Loading subscription plans...</p>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
          {error || "Access denied."}
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-3xl font-bold text-slate-950">
          Subscription plans
        </h1>
        <p className="mt-2 text-slate-600">
          Review platform plans and organization limits.
        </p>

        {error ? (
          <p role="alert" className="mt-5 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {plans.map((plan) => (
            <article
              key={plan.id}
              className="rounded-xl border border-slate-200 bg-white p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-xl font-bold text-slate-950">
                  {plan.name}
                </h2>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">
                  {plan.is_active ? "Active" : "Inactive"}
                </span>
              </div>
              <p className="mt-4 text-3xl font-bold text-teal-700">
                {plan.currency} {plan.monthly_price}
              </p>
              <p className="mt-1 text-sm text-slate-500">per month</p>
              <dl className="mt-6 space-y-2 text-sm text-slate-600">
                <div className="flex justify-between gap-3">
                  <dt>Staff limit</dt>
                  <dd>{plan.max_staff ?? "Unlimited"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Patient limit</dt>
                  <dd>{plan.max_patients ?? "Unlimited"}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
