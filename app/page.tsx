"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { ReelViewer } from "@/components/ReelViewer";
import { DoneDateGroups } from "@/components/DoneDateGroups";
import { TeamManager } from "@/components/TeamManager";
import { CompanySelector } from "@/components/CompanySelector";
import type {
  CompanyDTO,
  SectionTab,
  TaskDTO,
  TeamMemberDTO,
} from "@/lib/types";

const EMPTY_COUNTS: Record<SectionTab, number> = {
  feed: 0,
  pending: 0,
  mine: 0,
  requests: 0,
  queries: 0,
  review: 0,
  done: 0,
  team: 0,
};

export default function HomePage() {
  const router = useRouter();
  const { data: session, status } = useSession();

  const [companies, setCompanies] = useState<CompanyDTO[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<CompanyDTO | null>(
    null
  );
  const [section, setSection] = useState<SectionTab>("feed");
  const [mineTab, setMineTab] = useState<"pending" | "completed">("pending");
  const [feedTab, setFeedTab] = useState<"left" | "completed">("left");
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [counts, setCounts] = useState<Record<SectionTab, number>>(EMPTY_COUNTS);
  const [developers, setDevelopers] = useState<TeamMemberDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCompanies = useCallback(async () => {
    try {
      const res = await fetch("/api/companies", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { companies: CompanyDTO[] };
      setCompanies(data.companies ?? []);
    } catch (err) {
      console.error("Failed to fetch companies:", err);
    }
  }, []);

  const fetchTasks = useCallback(
    async (
      targetSection: SectionTab,
      targetMineTab: "pending" | "completed" = "pending",
      targetCompanyId?: string,
      targetFeedTab: "left" | "completed" = "left"
    ) => {
      try {
        const mineQuery =
          targetSection === "mine" ? `&mineTab=${targetMineTab}` : "";
        const feedQuery =
          targetSection === "feed" ? `&feedTab=${targetFeedTab}` : "";
        const compQuery = targetCompanyId
          ? `&companyId=${encodeURIComponent(targetCompanyId)}`
          : "";
        const res = await fetch(
          `/api/tasks?section=${targetSection}${mineQuery}${feedQuery}${compQuery}`,
          {
            cache: "no-store",
          }
        );
      if (!res.ok) return;
      const data = (await res.json()) as {
        tasks: TaskDTO[];
        counts: Record<SectionTab, number>;
      };
      setTasks(data.tasks ?? []);
      if (data.counts) {
        setCounts(data.counts);
      }
    } catch (err) {
      console.error("Failed to fetch tasks:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchDevelopers = useCallback(async () => {
    try {
      const res = await fetch("/api/users", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { users: TeamMemberDTO[] };
      setDevelopers(data.users ?? []);
    } catch (err) {
      console.error("Failed to fetch team members:", err);
    }
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;
    (async () => {
      await fetchCompanies();
      if (!cancelled) {
        await fetchDevelopers();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, fetchCompanies, fetchDevelopers]);

  useEffect(() => {
    if (status !== "authenticated" || !selectedCompany) return;
    let cancelled = false;
    (async () => {
      await fetchTasks(section, mineTab, selectedCompany._id, feedTab);
      if (!cancelled) {
        await fetchDevelopers();
      }
    })();

    const onTaskCreated = () =>
      fetchTasks(section, mineTab, selectedCompany._id, feedTab);
    window.addEventListener("managetwp:task-created", onTaskCreated);

    const interval = setInterval(() => {
      fetchTasks(section, mineTab, selectedCompany._id, feedTab);
    }, 5000);

    return () => {
      cancelled = true;
      window.removeEventListener("managetwp:task-created", onTaskCreated);
      clearInterval(interval);
    };
  }, [
    status,
    selectedCompany,
    section,
    mineTab,
    feedTab,
    fetchTasks,
    fetchDevelopers,
  ]);

  if (status === "loading" || !session?.user) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (!selectedCompany) {
    return (
      <CompanySelector
        companies={companies}
        user={{
          name: session.user.name || "User",
          role: session.user.role,
        }}
        onSelectCompany={(comp) => {
          setLoading(true);
          setSelectedCompany(comp);
        }}
        onCompanyCreated={fetchCompanies}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 md:flex-row">
      <Sidebar
        company={selectedCompany}
        onChangeCompany={() => {
          setSelectedCompany(null);
          fetchCompanies();
        }}
        activeSection={section}
        onSelectSection={setSection}
        counts={counts}
      />

      <main className="flex-1 overflow-y-auto pb-24">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
          </div>
        ) : section === "done" ? (
          <DoneDateGroups
            tasks={tasks}
            canDelete={
              session.user.role === "sir" || session.user.role === "tester"
            }
            onRefresh={() =>
              fetchTasks(section, mineTab, selectedCompany._id, feedTab)
            }
          />
        ) : section === "team" ? (
          <TeamManager members={developers} onRefresh={fetchDevelopers} />
        ) : (
          <ReelViewer
            key={section}
            tasks={tasks}
            currentUser={{
              id: session.user.id,
              name: session.user.name || "User",
              role: session.user.role,
            }}
            developers={developers}
            section={section}
            mineTab={mineTab}
            onMineTabChange={setMineTab}
            feedTab={feedTab}
            onFeedTabChange={setFeedTab}
            onActionComplete={() =>
              fetchTasks(section, mineTab, selectedCompany._id, feedTab)
            }
          />
        )}
      </main>
    </div>
  );
}
