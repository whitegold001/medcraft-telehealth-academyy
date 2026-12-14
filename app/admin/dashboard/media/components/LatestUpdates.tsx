"use client";

import { useEffect, useState } from "react";
import {
  CalendarDays,
  Megaphone,
  ArrowUpRight,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type SiteUpdate = {
  id: string;
  title: string;
  content: string;
  category: string | null;
  created_at: string;
};

export default function LatestUpdates() {
  const [updates, setUpdates] = useState<SiteUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadUpdates() {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("site_updates")
        .select("id, title, content, category, created_at")
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(3);

      if (!active) return;

      if (error) {
        console.error("Unable to load academy updates:", error);
        setError("Academy updates are temporarily unavailable.");
        setLoading(false);
        return;
      }

      setUpdates((data || []) as SiteUpdate[]);
      setLoading(false);
    }

    loadUpdates();

    return () => {
      active = false;
    };
  }, []);

  function formatDate(date: string) {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  return (
    <section id="updates" className="bg-[#F7FAFC] py-20 md:py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#12B6AE]/10 px-4 py-2 text-sm font-semibold text-[#082C8B]">
            <Megaphone size={16} />
            MEDCRAFT NEWSROOM
          </span>

          <h2 className="mt-5 text-3xl font-bold tracking-tight text-[#082C8B] md:text-4xl">
            Latest Academy Updates
          </h2>

          <p className="mt-4 text-base leading-7 text-gray-600 md:text-lg">
            Stay informed about upcoming cohorts, academy announcements,
            programme updates and opportunities at MedCraft Telehealth Academy.
          </p>
        </div>

        {loading && (
          <div className="py-12 text-center text-gray-500">
            Loading the latest updates...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-600">
            {error}
          </div>
        )}

        {!loading && !error && updates.length === 0 && (
          <div className="rounded-2xl border border-gray-200 bg-white px-6 py-12 text-center shadow-sm">
            <Megaphone className="mx-auto mb-4 text-[#12B6AE]" size={34} />

            <h3 className="text-xl font-semibold text-[#082C8B]">
              No announcements yet
            </h3>

            <p className="mt-2 text-gray-600">
              Check back soon for the latest news and announcements from
              MedCraft Telehealth Academy.
            </p>
          </div>
        )}

        {!loading && !error && updates.length > 0 && (
          <div className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">
            {updates.map((update) => (
              <article
                key={update.id}
                className="group flex h-full flex-col rounded-2xl border border-gray-100 bg-white p-7 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
              >
                <div className="mb-5 flex items-center justify-between gap-3">
                  <span className="rounded-full bg-[#12B6AE]/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-[#082C8B]">
                    {update.category || "Academy News"}
                  </span>

                  <Megaphone size={21} className="shrink-0 text-[#12B6AE]" />
                </div>

                <h3 className="text-xl font-bold leading-snug text-[#082C8B] transition group-hover:text-[#12B6AE]">
                  {update.title}
                </h3>

                <p className="mt-4 flex-1 whitespace-pre-line text-sm leading-7 text-gray-600">
                  {update.content}
                </p>

                <div className="mt-6 flex items-center justify-between border-t border-gray-100 pt-5">
                  <span className="flex items-center gap-2 text-xs text-gray-500">
                    <CalendarDays size={15} />
                    {formatDate(update.created_at)}
                  </span>

                  <ArrowUpRight
                    size={18}
                    className="text-[#12B6AE] transition group-hover:translate-x-1 group-hover:-translate-y-1"
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}