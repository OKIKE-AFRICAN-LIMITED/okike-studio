"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Users,
  Plus,
  ExternalLink,
  FolderDown,
  Layers,
  MessageSquare,
  Send,
  Trash2,
  Loader2,
  CheckCircle2,
  Upload,
  X,
} from "lucide-react";
import { EmailComposerModal } from "@/components/admin/email-composer-modal";

export interface AdminProfileOption {
  id: string;
  email: string;
  full_name: string | null;
  company_name: string | null;
}

export interface AdminMilestoneItem {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  order_index: number;
  status: string;
  due_date: string | null;
}

export interface AdminDeliverableItem {
  id: string;
  project_id: string;
  title: string;
  category: string;
  file_url: string | null;
  external_url: string | null;
  notes: string | null;
  is_final: boolean;
  created_at: string;
}

export interface AdminFeedbackItem {
  id: string;
  project_id: string | null;
  author_email: string;
  author_name: string | null;
  feedback_type: string;
  priority: string;
  message: string;
  reference_url: string | null;
  status: string;
  created_at: string;
}

export interface AdminClientProject {
  id: string;
  client_id: string;
  name: string;
  current_phase: string;
  status: string;
  start_date: string | null;
  target_completion_date: string | null;
  created_at: string;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  milestones: AdminMilestoneItem[];
  deliverables: AdminDeliverableItem[];
  feedback: AdminFeedbackItem[];
}

export function ClientsManager({
  initialProjects,
  profiles,
  unassignedFeedback,
}: {
  initialProjects: AdminClientProject[];
  profiles: AdminProfileOption[];
  unassignedFeedback: AdminFeedbackItem[];
}) {
  const [projects, setProjects] = useState<AdminClientProject[]>(initialProjects);
  const [generalFeedback, setGeneralFeedback] =
    useState<AdminFeedbackItem[]>(unassignedFeedback);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialProjects[0]?.id || null
  );
  const [activeTab, setActiveTab] = useState<
    "milestones" | "deliverables" | "feedback"
  >("milestones");

  // Create Project Modal
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newClientId, setNewClientId] = useState<string>(profiles[0]?.id || "");
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectPhase, setNewProjectPhase] = useState(
    "Phase 1: Discovery & Strategic Blueprint"
  );
  const [newTargetDate, setNewTargetDate] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);

  // Add Milestone form
  const [msTitle, setMsTitle] = useState("");
  const [msDesc, setMsDesc] = useState("");
  const [msDue, setMsDue] = useState("");
  const [savingMs, setSavingMs] = useState(false);

  // Add Deliverable form
  const [delTitle, setDelTitle] = useState("");
  const [delCategory, setDelCategory] = useState("figma");
  const [delUrl, setDelUrl] = useState("");
  const [delNotes, setDelNotes] = useState("");
  const [delFinal, setDelFinal] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [savingDel, setSavingDel] = useState(false);

  // Email Composer Modal
  const [emailTarget, setEmailTarget] = useState<{
    email: string;
    name: string;
    projectName: string;
  } | null>(null);

  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const selectedProject =
    projects.find((p) => p.id === selectedId) || projects[0] || null;

  const notify = (type: "success" | "error", text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4000);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientId || !newProjectName.trim()) return;
    setCreatingProject(true);
    try {
      const res = await fetch("/api/admin/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_project",
          clientId: newClientId,
          name: newProjectName.trim(),
          currentPhase: newProjectPhase.trim(),
          targetCompletionDate: newTargetDate,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to create project.");
      }

      const profile = profiles.find((p) => p.id === newClientId);
      const hydrated: AdminClientProject = {
        id: data.project.id,
        client_id: data.project.client_id,
        name: data.project.name,
        current_phase: data.project.current_phase,
        status: data.project.status,
        start_date: data.project.start_date,
        target_completion_date: data.project.target_completion_date,
        created_at: data.project.created_at,
        clientName:
          profile?.full_name || profile?.email.split("@")[0] || "Client Partner",
        clientCompany: profile?.company_name || data.project.name,
        clientEmail: profile?.email || "",
        milestones: data.milestones || [],
        deliverables: [],
        feedback: [],
      };

      setProjects((prev) => [hydrated, ...prev]);
      setSelectedId(hydrated.id);
      setNewProjectName("");
      setIsNewModalOpen(false);
      notify("success", `Created "${hydrated.name}" with 4 starter milestones.`);
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : "Could not create project."
      );
    } finally {
      setCreatingProject(false);
    }
  };

  const handleUpdateProjectField = async (
    projectId: string,
    updates: { status?: string; currentPhase?: string; targetCompletionDate?: string }
  ) => {
    try {
      const res = await fetch("/api/admin/clients", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_project", id: projectId, ...updates }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Update failed.");

      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                status: updates.status ?? p.status,
                current_phase: updates.currentPhase ?? p.current_phase,
                target_completion_date:
                  updates.targetCompletionDate !== undefined
                    ? updates.targetCompletionDate
                    : p.target_completion_date,
              }
            : p
        )
      );
      notify("success", "Project settings updated.");
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : "Could not update project."
      );
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !msTitle.trim()) return;
    setSavingMs(true);
    try {
      const res = await fetch("/api/admin/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_milestone",
          projectId: selectedProject.id,
          title: msTitle.trim(),
          description: msDesc.trim() || null,
          dueDate: msDue || null,
          orderIndex: selectedProject.milestones.length,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed to add milestone.");

      setProjects((prev) =>
        prev.map((p) =>
          p.id === selectedProject.id
            ? { ...p, milestones: [...p.milestones, data.milestone] }
            : p
        )
      );
      setMsTitle("");
      setMsDesc("");
      setMsDue("");
      notify("success", "Milestone added to client schedule.");
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : "Could not add milestone."
      );
    } finally {
      setSavingMs(false);
    }
  };

  const handleUpdateMilestoneStatus = async (
    projectId: string,
    milestoneId: string,
    status: string
  ) => {
    try {
      const res = await fetch("/api/admin/clients", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_milestone", id: milestoneId, status }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Update failed.");

      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                milestones: p.milestones.map((m) =>
                  m.id === milestoneId ? { ...m, status } : m
                ),
              }
            : p
        )
      );
      notify("success", "Milestone status synced to client portal.");
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : "Could not update milestone."
      );
    }
  };

  const handleDeleteItem = async (
    type: "milestone" | "deliverable" | "project",
    id: string,
    projectId?: string
  ) => {
    try {
      const res = await fetch(
        `/api/admin/clients?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Delete failed.");

      if (type === "project") {
        setProjects((prev) => {
          const next = prev.filter((p) => p.id !== id);
          if (selectedId === id) setSelectedId(next[0]?.id || null);
          return next;
        });
      } else if (type === "milestone" && projectId) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projectId
              ? { ...p, milestones: p.milestones.filter((m) => m.id !== id) }
              : p
          )
        );
      } else if (type === "deliverable" && projectId) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projectId
              ? { ...p, deliverables: p.deliverables.filter((d) => d.id !== id) }
              : p
          )
        );
      }
      notify("success", `Removed ${type}.`);
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : `Could not delete ${type}.`
      );
    }
  };

  const handleUploadDeliverableFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Upload failed.");
      }
      setDelUrl(data.url);
      if (!delTitle) setDelTitle(file.name.replace(/\.[^/.]+$/, ""));
      notify("success", `Uploaded ${file.name}.`);
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : "Could not upload file."
      );
    } finally {
      setUploadingFile(false);
    }
  };

  const handleAddDeliverable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !delTitle.trim() || !delUrl.trim()) return;
    setSavingDel(true);
    try {
      const isExternal = /^https?:\/\//i.test(delUrl.trim());
      const res = await fetch("/api/admin/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_deliverable",
          projectId: selectedProject.id,
          title: delTitle.trim(),
          category: delCategory,
          externalUrl: isExternal ? delUrl.trim() : null,
          fileUrl: isExternal ? null : delUrl.trim(),
          notes: delNotes.trim() || null,
          isFinal: delFinal,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to deposit deliverable.");
      }

      setProjects((prev) =>
        prev.map((p) =>
          p.id === selectedProject.id
            ? { ...p, deliverables: [data.deliverable, ...p.deliverables] }
            : p
        )
      );
      setDelTitle("");
      setDelUrl("");
      setDelNotes("");
      setDelFinal(false);
      notify("success", "Deliverable deposited into client vault.");
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : "Could not add deliverable."
      );
    } finally {
      setSavingDel(false);
    }
  };

  const handleUpdateFeedbackStatus = async (
    feedbackId: string,
    status: string,
    projectId: string | null
  ) => {
    try {
      const res = await fetch("/api/admin/clients", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_feedback", id: feedbackId, status }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Update failed.");

      if (projectId) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  feedback: p.feedback.map((f) =>
                    f.id === feedbackId ? { ...f, status } : f
                  ),
                }
              : p
          )
        );
      } else {
        setGeneralFeedback((prev) =>
          prev.map((f) => (f.id === feedbackId ? { ...f, status } : f))
        );
      }
      notify("success", `Feedback marked as ${status.replace("_", " ")}.`);
    } catch (err) {
      notify(
        "error",
        err instanceof Error ? err.message : "Could not update feedback."
      );
    }
  };

  const completedCount = selectedProject
    ? selectedProject.milestones.filter((m) => m.status === "completed").length
    : 0;
  const totalMilestones = selectedProject?.milestones.length || 0;
  const progressPct =
    totalMilestones > 0 ? Math.round((completedCount / totalMilestones) * 100) : 0;

  return (
    <div className="space-y-8 font-sans">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-ink/15 pb-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-muted">
            Client Portfolio &amp; Workspaces
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold uppercase tracking-tight text-ink mt-1">
            Client Spaces
          </h1>
          <p className="text-xs text-muted mt-1 font-medium">
            Create client projects, update live sprint milestones, deposit vault assets, and resolve client feedback.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="inline-flex items-center gap-2 bg-lime text-ink hover:bg-ink hover:text-white px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Client Project</span>
          </button>

          <Link
            href="/portal"
            target="_blank"
            className="inline-flex items-center gap-2 bg-ink text-white hover:bg-lime hover:text-ink px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors shrink-0 shadow-xs"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Preview Portal</span>
          </Link>
        </div>
      </div>

      {banner && (
        <div
          className={`p-3.5 border text-xs font-bold flex items-center justify-between ${
            banner.type === "success"
              ? "bg-emerald-50 border-emerald-300 text-emerald-900"
              : "bg-red-50 border-red-300 text-red-900"
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Workspace */}
      {projects.length === 0 ? (
        <div className="border border-ink/15 bg-surface p-12 text-center space-y-4 shadow-xs">
          <div className="mx-auto w-12 h-12 border border-ink/10 flex items-center justify-center bg-paper text-muted">
            <Users className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-ink">
              No Active Client Spaces Yet
            </h3>
            <p className="text-xs text-muted max-w-md mx-auto">
              Create a project directly here or convert an inbound lead from the Inquiries CRM to activate a client&apos;s live portal, milestones, and deliverables vault.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setIsNewModalOpen(true)}
              className="inline-flex items-center gap-2 bg-ink text-white hover:bg-lime hover:text-ink px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-action" />
              <span>Create First Client Project</span>
            </button>
            <Link
              href="/admin/enquiries"
              className="inline-flex items-center gap-2 bg-paper hover:bg-ink hover:text-white border border-ink/20 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors"
            >
              <span>Go to Inquiries CRM</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Project Selector List */}
          <div className="lg:col-span-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-muted px-1">
              {projects.length} Active Space{projects.length === 1 ? "" : "s"}
            </div>
            <div className="divide-y divide-ink/10 border border-ink/15 bg-surface shadow-xs">
              {projects.map((p) => {
                const isSelected = selectedProject?.id === p.id;
                const done = p.milestones.filter((m) => m.status === "completed").length;
                const pct =
                  p.milestones.length > 0
                    ? Math.round((done / p.milestones.length) * 100)
                    : 0;
                const openFeedback = p.feedback.filter((f) => f.status === "open").length;

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-paper border-l-4 border-ink"
                        : "hover:bg-paper/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-extrabold text-xs uppercase text-ink">
                          {p.name}
                        </p>
                        <p className="text-[11px] text-muted font-medium mt-0.5">
                          {p.clientName} · {p.clientEmail}
                        </p>
                      </div>
                      <span className="text-[9px] uppercase font-extrabold px-2 py-0.5 bg-lime text-ink tracking-wider shrink-0">
                        {p.status.replace("_", " ")}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted">
                      <span>{pct}% Milestones</span>
                      <span>{p.deliverables.length} Assets</span>
                      {openFeedback > 0 && (
                        <span className="text-amber-700">{openFeedback} Open Notes</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Project Control Center */}
          {selectedProject && (
            <div className="lg:col-span-8 border border-ink/15 bg-surface p-6 sm:p-8 space-y-6 shadow-xs">
              {/* Project Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-ink/10 pb-5">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">
                    Client Space Control
                  </span>
                  <h2 className="text-xl font-extrabold uppercase tracking-tight text-ink mt-0.5">
                    {selectedProject.name}
                  </h2>
                  <p className="text-xs text-muted font-medium mt-1">
                    {selectedProject.clientName} ({selectedProject.clientEmail || "No email"})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedProject.clientEmail && (
                    <button
                      type="button"
                      onClick={() =>
                        setEmailTarget({
                          email: selectedProject.clientEmail,
                          name: selectedProject.clientName,
                          projectName: selectedProject.name,
                        })
                      }
                      className="inline-flex items-center gap-1.5 bg-ink text-white hover:bg-lime hover:text-ink px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      <Send className="h-3 w-3" />
                      <span>Email Client</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          `Delete "${selectedProject.name}" and all its milestones and deliverables?`
                        )
                      ) {
                        handleDeleteItem("project", selectedProject.id);
                      }
                    }}
                    className="inline-flex items-center gap-1 border border-red-200 text-red-700 hover:bg-red-50 px-3 py-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                    title="Delete project"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Project Settings Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-paper/50 border border-ink/10 p-4 text-xs">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted mb-1">
                    Project Status
                  </label>
                  <select
                    value={selectedProject.status}
                    onChange={(e) =>
                      handleUpdateProjectField(selectedProject.id, {
                        status: e.target.value,
                      })
                    }
                    className="w-full bg-surface border border-ink/20 px-2.5 py-1.5 text-xs font-extrabold uppercase text-ink cursor-pointer"
                  >
                    <option value="onboarding">Onboarding</option>
                    <option value="active">Active</option>
                    <option value="in_review">In Review</option>
                    <option value="completed">Completed</option>
                    <option value="on_hold">On Hold</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted mb-1">
                    Current Phase
                  </label>
                  <input
                    type="text"
                    defaultValue={selectedProject.current_phase}
                    key={`${selectedProject.id}-phase`}
                    onBlur={(e) => {
                      if (e.target.value.trim() !== selectedProject.current_phase) {
                        handleUpdateProjectField(selectedProject.id, {
                          currentPhase: e.target.value,
                        });
                      }
                    }}
                    className="w-full bg-surface border border-ink/20 px-2.5 py-1.5 text-xs font-bold text-ink"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted mb-1">
                    Target Handover
                  </label>
                  <input
                    type="date"
                    defaultValue={selectedProject.target_completion_date || ""}
                    key={`${selectedProject.id}-date`}
                    onChange={(e) =>
                      handleUpdateProjectField(selectedProject.id, {
                        targetCompletionDate: e.target.value,
                      })
                    }
                    className="w-full bg-surface border border-ink/20 px-2.5 py-1.5 text-xs font-bold text-ink"
                  />
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="uppercase text-muted font-bold tracking-wider">
                    Sprint Progress ({completedCount} of {totalMilestones} Completed)
                  </span>
                  <span className="font-extrabold text-ink">{progressPct}%</span>
                </div>
                <div className="w-full bg-ink/10 h-2 overflow-hidden">
                  <div
                    className="bg-ink h-full transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Inner Tabs */}
              <div className="flex items-center gap-1 border-b border-ink/15">
                <button
                  type="button"
                  onClick={() => setActiveTab("milestones")}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                    activeTab === "milestones"
                      ? "border-ink text-ink"
                      : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Milestones ({selectedProject.milestones.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("deliverables")}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                    activeTab === "deliverables"
                      ? "border-ink text-ink"
                      : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  <FolderDown className="h-3.5 w-3.5" />
                  <span>Vault Deliverables ({selectedProject.deliverables.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("feedback")}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                    activeTab === "feedback"
                      ? "border-ink text-ink"
                      : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Client Feedback ({selectedProject.feedback.length})</span>
                </button>
              </div>

              {/* TAB 1: MILESTONES */}
              {activeTab === "milestones" && (
                <div className="space-y-5">
                  <div className="divide-y divide-ink/10 border border-ink/15">
                    {selectedProject.milestones.map((m, idx) => (
                      <div
                        key={m.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono font-bold text-muted">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <span className="text-xs font-extrabold uppercase text-ink">
                              {m.title}
                            </span>
                          </div>
                          {m.description && (
                            <p className="text-[11px] text-muted">{m.description}</p>
                          )}
                          {m.due_date && (
                            <p className="text-[10px] font-mono text-muted">
                              Due {m.due_date}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            value={m.status}
                            onChange={(e) =>
                              handleUpdateMilestoneStatus(
                                selectedProject.id,
                                m.id,
                                e.target.value
                              )
                            }
                            className="bg-paper border border-ink/20 px-2 py-1 text-[11px] font-extrabold uppercase text-ink cursor-pointer"
                          >
                            <option value="pending">Pending</option>
                            <option value="in_progress">In Sprint</option>
                            <option value="in_review">In Review</option>
                            <option value="completed">Completed</option>
                          </select>

                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteItem("milestone", m.id, selectedProject.id)
                            }
                            className="p-1.5 text-muted hover:text-red-600 cursor-pointer"
                            title="Delete milestone"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add Milestone Form */}
                  <form
                    onSubmit={handleAddMilestone}
                    className="border border-ink/15 bg-paper/50 p-4 space-y-3"
                  >
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink">
                      + Add Sprint Milestone
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        value={msTitle}
                        onChange={(e) => setMsTitle(e.target.value)}
                        placeholder="Milestone title (e.g. Figma Handoff)"
                        className="sm:col-span-2 bg-surface border border-ink/20 px-3 py-2 text-xs text-ink"
                      />
                      <input
                        type="date"
                        value={msDue}
                        onChange={(e) => setMsDue(e.target.value)}
                        className="bg-surface border border-ink/20 px-3 py-2 text-xs text-ink"
                      />
                    </div>
                    <input
                      type="text"
                      value={msDesc}
                      onChange={(e) => setMsDesc(e.target.value)}
                      placeholder="Short scope notes (optional)"
                      className="w-full bg-surface border border-ink/20 px-3 py-2 text-xs text-ink"
                    />
                    <button
                      type="submit"
                      disabled={savingMs}
                      className="inline-flex items-center gap-1.5 bg-ink text-white hover:bg-lime hover:text-ink px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {savingMs ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5 text-action" />
                      )}
                      <span>Add Milestone</span>
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 2: DELIVERABLES VAULT */}
              {activeTab === "deliverables" && (
                <div className="space-y-5">
                  {selectedProject.deliverables.length > 0 ? (
                    <div className="divide-y divide-ink/10 border border-ink/15">
                      {selectedProject.deliverables.map((d) => (
                        <div
                          key={d.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-extrabold text-ink">
                                {d.title}
                              </span>
                              <span className="text-[10px] uppercase font-bold px-2 py-0.5 bg-paper border border-ink/15 text-muted">
                                {d.category}
                              </span>
                              {d.is_final && (
                                <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 bg-lime text-ink">
                                  Final
                                </span>
                              )}
                            </div>
                            {d.notes && (
                              <p className="text-[11px] text-muted">{d.notes}</p>
                            )}
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <a
                              href={d.external_url || d.file_url || "#"}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-extrabold uppercase text-ink hover:underline"
                            >
                              <span>Open</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteItem("deliverable", d.id, selectedProject.id)
                              }
                              className="p-1.5 text-muted hover:text-red-600 cursor-pointer"
                              title="Remove deliverable"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="border border-dashed border-ink/20 p-6 text-center text-xs text-muted">
                      No deliverables deposited in this client&apos;s vault yet.
                    </div>
                  )}

                  {/* Deposit Deliverable Form */}
                  <form
                    onSubmit={handleAddDeliverable}
                    className="border border-ink/15 bg-paper/50 p-4 space-y-3"
                  >
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink">
                      + Deposit Deliverable Into Client Vault
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        value={delTitle}
                        onChange={(e) => setDelTitle(e.target.value)}
                        placeholder="Asset title (e.g. Figma Design System)"
                        className="sm:col-span-2 bg-surface border border-ink/20 px-3 py-2 text-xs text-ink"
                      />
                      <select
                        value={delCategory}
                        onChange={(e) => setDelCategory(e.target.value)}
                        className="bg-surface border border-ink/20 px-3 py-2 text-xs font-bold uppercase text-ink"
                      >
                        <option value="figma">Figma</option>
                        <option value="staging">Staging URL</option>
                        <option value="brand">Brand Kit</option>
                        <option value="code">Code / Repo</option>
                        <option value="document">Document</option>
                        <option value="asset">Asset</option>
                      </select>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        required
                        value={delUrl}
                        onChange={(e) => setDelUrl(e.target.value)}
                        placeholder="Paste URL (https://figma.com/..., staging link) or upload file →"
                        className="flex-1 bg-surface border border-ink/20 px-3 py-2 text-xs text-ink"
                      />
                      <label className="inline-flex items-center justify-center gap-1.5 border border-ink/20 bg-surface hover:bg-ink hover:text-white px-3 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors">
                        {uploadingFile ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>Upload File</span>
                        <input
                          type="file"
                          className="hidden"
                          onChange={handleUploadDeliverableFile}
                        />
                      </label>
                    </div>

                    <input
                      type="text"
                      value={delNotes}
                      onChange={(e) => setDelNotes(e.target.value)}
                      placeholder="Handover notes or instructions for the client (optional)"
                      className="w-full bg-surface border border-ink/20 px-3 py-2 text-xs text-ink"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-ink cursor-pointer">
                        <input
                          type="checkbox"
                          checked={delFinal}
                          onChange={(e) => setDelFinal(e.target.checked)}
                        />
                        <span>Mark as Final Sign-off Deliverable</span>
                      </label>

                      <button
                        type="submit"
                        disabled={savingDel}
                        className="inline-flex items-center gap-1.5 bg-ink text-white hover:bg-lime hover:text-ink px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {savingDel ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <FolderDown className="h-3.5 w-3.5 text-action" />
                        )}
                        <span>Deposit to Vault</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 3: CLIENT FEEDBACK */}
              {activeTab === "feedback" && (
                <div className="space-y-4">
                  {selectedProject.feedback.length === 0 ? (
                    <div className="border border-dashed border-ink/20 p-6 text-center text-xs text-muted">
                      No revision requests or client feedback logged for this project yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-ink/10 border border-ink/15">
                      {selectedProject.feedback.map((f) => (
                        <div key={f.id} className="p-4 space-y-2 bg-surface">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 bg-paper border border-ink/15 text-ink">
                                {f.feedback_type}
                              </span>
                              <span className="text-[10px] font-bold uppercase text-muted">
                                Priority: {f.priority}
                              </span>
                              <span className="text-[11px] font-bold text-ink">
                                {f.author_name || f.author_email}
                              </span>
                            </div>
                            <select
                              value={f.status}
                              onChange={(e) =>
                                handleUpdateFeedbackStatus(
                                  f.id,
                                  e.target.value,
                                  selectedProject.id
                                )
                              }
                              className="bg-paper border border-ink/20 px-2 py-1 text-[10px] font-extrabold uppercase text-ink cursor-pointer"
                            >
                              <option value="open">Open</option>
                              <option value="in_review">In Review</option>
                              <option value="resolved">Resolved</option>
                              <option value="dismissed">Dismissed</option>
                            </select>
                          </div>
                          <p className="text-xs text-ink leading-relaxed">{f.message}</p>
                          {f.reference_url && (
                            <a
                              href={f.reference_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-ink underline"
                            >
                              <span>Reference Link</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Unassigned / General Portal Messages */}
      {generalFeedback.length > 0 && (
        <div className="border border-ink/15 bg-surface p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-ink/10 pb-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-ink flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              General Client Portal Messages ({generalFeedback.length})
            </h2>
          </div>
          <div className="divide-y divide-ink/10">
            {generalFeedback.map((f) => (
              <div key={f.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-ink">
                      {f.author_name || f.author_email}
                    </span>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 bg-paper border border-ink/15 text-muted">
                      {f.feedback_type}
                    </span>
                  </div>
                  <p className="text-xs text-ink/90">{f.message}</p>
                </div>
                <select
                  value={f.status}
                  onChange={(e) => handleUpdateFeedbackStatus(f.id, e.target.value, null)}
                  className="bg-paper border border-ink/20 px-2 py-1 text-[10px] font-extrabold uppercase text-ink cursor-pointer shrink-0"
                >
                  <option value="open">Open</option>
                  <option value="in_review">In Review</option>
                  <option value="resolved">Resolved</option>
                  <option value="dismissed">Dismissed</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create New Client Project Modal */}
      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface border-2 border-ink max-w-lg w-full shadow-2xl font-sans">
            <div className="p-4 border-b border-ink/15 bg-paper flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-ink">
                Create New Client Project
              </h3>
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="text-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateProject} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-muted mb-1">
                  Client Account *
                </label>
                <select
                  required
                  value={newClientId}
                  onChange={(e) => setNewClientId(e.target.value)}
                  className="w-full bg-paper border border-ink/20 px-3 py-2.5 text-xs font-bold text-ink"
                >
                  {profiles.map((prof) => (
                    <option key={prof.id} value={prof.id}>
                      {prof.full_name || prof.company_name || prof.email} ({prof.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-muted mb-1">
                  Project Name *
                </label>
                <input
                  type="text"
                  required
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="e.g. Brand Identity & Web Platform"
                  className="w-full bg-paper border border-ink/20 px-3 py-2.5 text-xs text-ink"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted mb-1">
                    Initial Phase
                  </label>
                  <input
                    type="text"
                    value={newProjectPhase}
                    onChange={(e) => setNewProjectPhase(e.target.value)}
                    className="w-full bg-paper border border-ink/20 px-3 py-2 text-xs text-ink"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted mb-1">
                    Target Handover Date
                  </label>
                  <input
                    type="date"
                    value={newTargetDate}
                    onChange={(e) => setNewTargetDate(e.target.value)}
                    className="w-full bg-paper border border-ink/20 px-3 py-2 text-xs text-ink"
                  />
                </div>
              </div>
              <p className="text-[11px] text-muted">
                4 default sprint milestones will be generated automatically and immediately visible in the client&apos;s portal.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold uppercase text-muted hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingProject || profiles.length === 0}
                  className="inline-flex items-center gap-1.5 bg-lime text-ink hover:bg-ink hover:text-white px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-60"
                >
                  {creatingProject ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  <span>Activate Project Space</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {emailTarget && (
        <EmailComposerModal
          key={emailTarget.email}
          isOpen={Boolean(emailTarget)}
          onClose={() => setEmailTarget(null)}
          recipientEmail={emailTarget.email}
          recipientName={emailTarget.name}
          defaultSubject={`OKIKE STUDIO // Update on ${emailTarget.projectName}`}
        />
      )}
    </div>
  );
}
