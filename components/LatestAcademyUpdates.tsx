
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Megaphone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type AcademyUpdate = {
  id: string;
  title: string;
  content: string | null;
  category: string | null;
  created_at: string;
};

export default function LatestAcademyUpdates() {
  const supabase = createClient();

  const [updates, setUpdates] = useState<AcademyUpdate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadUpdates() {
      try {
        const { data, error } = await supabase
          .from("site_updates")
          .select("id,title,content,category,created_at")
          .eq("status", "published")
          .order("created_at", { ascending: false })
          .limit(4);

        if (error) throw error;

        setUpdates(data || []);
      } catch (error) {
        console.error("Unable to load academy updates:", error);
      } finally {
        setLoading(false);
      }
    }

    loadUpdates();
  }, []);

  if (!loading && updates.length === 0) return null;

  return (
    <section className="bg-[#F7FAFC] px-5 py-20">
      <div className="mx-auto max-w-7xl">

        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="font-bold uppercase tracking-widest text-[#12B6AE]">
              Stay Informed
            </p>

            <h2 className="mt-3 text-3xl font-extrabold text-[#082C8B] md:text-4xl">
              Latest Academy Updates
            </h2>

            <p className="mt-3 max-w-xl text-slate-600">
              Stay connected with the latest announcements, training
              opportunities and important news from MedCraft Telehealth Academy.
            </p>
          </div>

          <Megaphone size={42} className="text-[#12B6AE]" />
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white p-10 text-center text-slate-500">
            Loading academy updates...
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {updates.map((update) => (
              <article
                key={update.id}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >
                <span className="inline-block rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-[#12B6AE]">
                  {update.category || "Announcement"}
                </span>

                <h3 className="mt-5 text-lg font-bold leading-7 text-[#082C8B]">
                  {update.title}
                </h3>

                <p className="mt-3 text-sm leading-6 text-slate-600">
                  {update.content || "Visit MedCraft for more information."}
                </p>

                <div className="mt-5 flex items-center gap-2 text-xs text-slate-400">
                  <CalendarDays size={15} />
                  {new Date(update.created_at).toLocaleDateString()}
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-10 text-center">
          <Link
            href="/updates"
            className="inline-flex items-center gap-2 rounded-xl bg-[#082C8B] px-7 py-3 font-bold text-white transition hover:bg-blue-900"
          >
            View All Updates
            <ArrowRight size={18} />
          </Link>
        </div>

      </div>
    </section>
  );
}
