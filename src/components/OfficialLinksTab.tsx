"use client";

import { useEffect, useState, useTransition } from "react";
import {
  addOfficialLink,
  deleteOfficialLink,
  listOfficialLinks,
  updateOfficialLink,
  type LinkModule,
  type OfficialLinkInput,
  type OfficialLinkRow,
} from "@/lib/actions/official-links";

const emptyForm: OfficialLinkInput = { title: "", url: "", steps: "" };

const COPY: Record<LinkModule, { intro: string; titleHint: string; stepsHint: string }> = {
  house: {
    intro: "Keep property tax, electricity, water, registration and other official websites here, with the steps to follow on each.",
    titleHint: "Property tax portal",
    stepsHint: "1. Log in with the assessment number\n2. Open Pay tax\n3. Download the receipt",
  },
  baby: {
    intro: "Keep birth certificate, Aadhaar, school, vaccination and scheme websites here, with the steps to follow on each.",
    titleHint: "Birth certificate portal",
    stepsHint: "1. Choose your municipality\n2. Search by date of birth and hospital\n3. Download the certificate",
  },
};

/** Lines of the steps text, without list markers the user may have typed. */
function stepLines(steps: string) {
  return steps
    .split("\n")
    .map((line) => line.trim().replace(/^(\d+[.)]|[-*•])\s*/, ""))
    .filter(Boolean);
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function OfficialLinksTab({ module }: { module: LinkModule }) {
  const copy = COPY[module];
  const [links, setLinks] = useState<OfficialLinkRow[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [form, setForm] = useState<OfficialLinkInput>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let live = true;
    listOfficialLinks(module)
      .then((rows) => live && setLinks(rows))
      .catch(() => live && setLoadFailed(true));
    return () => {
      live = false;
    };
  }, [module]);

  function flash(message: string) {
    setSuccess(message);
    setTimeout(() => setSuccess(null), 1800);
  }

  async function reload() {
    setLinks(await listOfficialLinks(module));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const id = editingId;
    startTransition(async () => {
      const result = id ? await updateOfficialLink(id, form) : await addOfficialLink(module, form);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setError(null);
      resetForm();
      await reload();
      flash(id ? "Link updated" : "Link added");
    });
  }

  function startEdit(link: OfficialLinkRow) {
    setEditingId(link.id);
    setForm({ title: link.title, url: link.url, steps: link.steps });
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function onDelete(link: OfficialLinkRow) {
    if (!confirm(`Delete "${link.title}"?`)) return;
    startTransition(async () => {
      const result = await deleteOfficialLink(link.id);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      if (editingId === link.id) resetForm();
      await reload();
      flash("Link deleted");
    });
  }

  function toggle(id: string) {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      flash("Link copied");
    } catch {
      setError("Could not copy the link.");
    }
  }

  const q = query.trim().toLowerCase();
  const shown = (links ?? []).filter(
    (l) => !q || l.title.toLowerCase().includes(q) || l.url.toLowerCase().includes(q) || l.steps.toLowerCase().includes(q),
  );

  return (
    <div className="space-y-6">
      {error ? <div role="alert" className="notice-error">{error}</div> : null}
      {success ? <div role="status" className="notice-success">{success}</div> : null}

      <section className="rounded-2xl border border-line bg-white/50 p-5">
        <h2 className="text-lg font-bold text-ink">{editingId ? "Edit official link" : "Official links"}</h2>
        <p className="mt-1 text-sm text-ink-soft">{copy.intro}</p>

        <form className="mt-4 space-y-3" onSubmit={onSubmit}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs text-ink-soft">For which</span>
              <input
                className="field"
                value={form.title}
                maxLength={120}
                placeholder={copy.titleHint}
                onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-ink-soft">Link</span>
              <input
                className="field"
                type="text"
                inputMode="url"
                required
                value={form.url}
                placeholder="https://"
                onChange={(e) => setForm((s) => ({ ...s, url: e.target.value }))}
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs text-ink-soft">Steps to follow (one per line)</span>
            <textarea
              className="field min-h-32 font-mono text-sm"
              value={form.steps}
              maxLength={10000}
              placeholder={copy.stepsHint}
              onChange={(e) => setForm((s) => ({ ...s, steps: e.target.value }))}
            />
          </label>
          <div className="flex gap-2">
            <button disabled={pending} className="btn-primary px-4 py-2 text-sm" type="submit">
              {editingId ? "Update link" : "Add link"}
            </button>
            {editingId ? (
              <button type="button" className="btn-secondary px-4 py-2 text-sm" onClick={resetForm}>
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-line bg-white/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold text-ink">
            Saved links{links && links.length ? <span className="ml-1 font-normal text-ink-soft">({links.length})</span> : null}
          </h3>
          {links && links.length > 3 ? (
            <input
              className="field max-w-64"
              type="search"
              placeholder="Search links or steps"
              aria-label="Search links or steps"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          ) : null}
        </div>

        {loadFailed ? (
          <div role="alert" className="notice-error mt-4">Could not load the links. Refresh the page to try again.</div>
        ) : links === null ? (
          <p className="mt-4 font-mono text-sm text-ink-soft">Loading links…</p>
        ) : links.length === 0 ? (
          <p className="mt-4 text-sm text-ink-soft">No official links added yet.</p>
        ) : shown.length === 0 ? (
          <p className="mt-4 text-sm text-ink-soft">No links match “{query}”.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {shown.map((link) => {
              const steps = stepLines(link.steps);
              const open = openIds.has(link.id);
              return (
                <li key={link.id} className="rounded-xl border border-line/70 bg-white/40 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{link.title}</p>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="break-all text-sm text-ink-soft underline decoration-line underline-offset-2 hover:text-ink"
                      >
                        {hostOf(link.url)} ↗
                      </a>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs">
                      <a href={link.url} target="_blank" rel="noopener noreferrer" className="font-medium text-ink hover:underline">
                        open
                      </a>
                      <button type="button" className="text-ink-soft hover:text-ink" onClick={() => copyLink(link.url)}>
                        copy
                      </button>
                      <button type="button" className="text-ink-soft hover:text-ink" onClick={() => startEdit(link)}>
                        edit
                      </button>
                      <button type="button" className="text-coral hover:underline" disabled={pending} onClick={() => onDelete(link)}>
                        delete
                      </button>
                    </div>
                  </div>
                  {steps.length ? (
                    <div className="mt-2">
                      <button
                        type="button"
                        aria-expanded={open}
                        className="text-xs font-medium text-ink-soft hover:text-ink"
                        onClick={() => toggle(link.id)}
                      >
                        {open ? "Hide" : "Show"} {steps.length} step{steps.length === 1 ? "" : "s"}
                      </button>
                      {open ? (
                        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink">
                          {steps.map((step, i) => (
                            <li key={i} className="whitespace-pre-wrap break-words">
                              {step}
                            </li>
                          ))}
                        </ol>
                      ) : null}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-ink-soft">No steps written yet.</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
