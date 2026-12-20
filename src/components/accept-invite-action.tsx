"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { createClient } from "@/lib/supabase/client";

export default function AcceptInviteAction({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function acceptInvitation() {
    setError("");
    setLoading(true);
    const supabase = createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push(`/login?next=/accept-invite/${token}`);
      return;
    }

    const { error: acceptError } = await supabase.rpc(
      "accept_organization_invitation",
      { p_token: token },
    );

    setLoading(false);

    if (acceptError) {
      setError(acceptError.message);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <>
      {error ? (
        <p role="alert" className="mt-5 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        disabled={loading}
        onClick={acceptInvitation}
        className="mt-6 rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {loading ? "Accepting..." : "Accept invitation"}
      </button>
    </>
  );
}
