"use client";

import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Filter,
  Flag,
  Inbox,
  LayoutDashboard,
  Mail,
  Menu,
  MoreHorizontal,
  Paperclip,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Users,
  WalletCards,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { clubs, demoEmails, type ClubId, type DemoEmail } from "@/lib/demo-inbox";
import { createClient } from "@/lib/supabse/client";

type Section = "Overview" | "Inbox" | "Members" | "Teams & schedule" | "Volunteers" | "Membership fees" | "Settings";
type InboxFilter = "All messages" | "Needs review" | "Urgent" | "Approved";

const navigation: { name: Section; icon: LucideIcon; count?: string }[] = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Inbox", icon: Inbox, count: "6" },
  { name: "Members", icon: Users },
  { name: "Teams & schedule", icon: CalendarDays },
  { name: "Volunteers", icon: Zap },
  { name: "Membership fees", icon: WalletCards },
];

const filterOptions: InboxFilter[] = ["All messages", "Needs review", "Urgent", "Approved"];

export type ClubWorkspace = {
  id: string;
  name: string;
  shortName: string;
  initials: string;
  color: string;
};

const demoWorkspaces: ClubWorkspace[] = (Object.entries(clubs) as [ClubId, (typeof clubs)[ClubId]][]).map(([id, club]) => ({
  id,
  name: club.name,
  shortName: club.shortName,
  initials: club.initials,
  color: club.color,
}));

async function fetchClubInbox(clubId: string, signal?: AbortSignal): Promise<DemoEmail[]> {
  const response = await fetch(`/api/inbox?clubId=${encodeURIComponent(clubId)}`, { signal });
  const result = await response.json() as { emails?: DemoEmail[]; error?: string };
  if (!response.ok) throw new Error(result.error ?? "Could not load inbox.");
  if (!Array.isArray(result.emails)) throw new Error("Inbox response was invalid.");
  return result.emails;
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function getAvatarColor(name: string) {
  const colors = ["lavender", "peach", "sky", "mint", "rose", "sand"];
  return colors[name.charCodeAt(0) % colors.length];
}

function formatTime(date: string, time: string) {
  return `${date} · ${time}`;
}

export default function ClubdeskApp({ mode = "demo", workspaceClubs }: { mode?: "demo" | "live"; workspaceClubs?: ClubWorkspace[] }) {
  const router = useRouter();
  const availableClubs = useMemo(() => mode === "demo" ? demoWorkspaces : workspaceClubs ?? [], [mode, workspaceClubs]);
  const initialClubId = availableClubs[0]?.id ?? "zwaluwen";
  const [clubId, setClubId] = useState(initialClubId);
  const [section, setSection] = useState<Section>("Inbox");
  const [activeFilter, setActiveFilter] = useState<InboxFilter>("All messages");
  const [selectedId, setSelectedId] = useState("email-3");
  const [query, setQuery] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [readyIds, setReadyIds] = useState<string[]>([]);
  const [emails, setEmails] = useState<DemoEmail[]>(() => mode === "demo" ? demoEmails.filter((email) => email.clubId === initialClubId) : []);
  const [loadingInbox, setLoadingInbox] = useState(mode === "live");
  const [inboxError, setInboxError] = useState("");
  const [toast, setToast] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showClubMenu, setShowClubMenu] = useState(false);

  useEffect(() => {
    function handleSearchShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.getElementById("inbox-search")?.focus();
      }
    }

    window.addEventListener("keydown", handleSearchShortcut);
    return () => window.removeEventListener("keydown", handleSearchShortcut);
  }, []);

  useEffect(() => {
    if (mode === "demo") return;
    const controller = new AbortController();
    fetchClubInbox(clubId, controller.signal)
      .then((loadedEmails) => {
        setEmails(loadedEmails);
        setDrafts(Object.fromEntries(loadedEmails.filter((email) => email.reply).map((email) => [email.id, email.reply])));
        setReadyIds(loadedEmails.filter((email) => email.approved).map((email) => email.id));
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setInboxError(error instanceof Error ? error.message : "Could not load inbox.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingInbox(false);
      });
    return () => controller.abort();
  }, [clubId, mode]);

  const visibleEmails = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return emails.filter((email) => {
      const isReady = readyIds.includes(email.id);
      const matchesFilter =
        activeFilter === "All messages" ||
        (activeFilter === "Needs review" && !isReady) ||
        (activeFilter === "Urgent" && email.urgency === "High") ||
        (activeFilter === "Approved" && isReady);
      const matchesQuery =
        !needle ||
        [email.from, email.subject, email.summary, email.category, ...email.details.map((item) => item.value)]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      return matchesFilter && matchesQuery;
    });
  }, [activeFilter, emails, query, readyIds]);

  const selectedEmail = visibleEmails.find((email) => email.id === selectedId) ?? visibleEmails[0];
  const currentClub = availableClubs.find((club) => club.id === clubId) ?? availableClubs[0] ?? demoWorkspaces[0];
  const unreadCount = emails.filter((email) => email.unread && !readyIds.includes(email.id)).length;
  const urgentCount = emails.filter((email) => email.urgency === "High").length;
  const readyCount = emails.filter((email) => readyIds.includes(email.id)).length;
  const selectedDraft = selectedEmail
    ? drafts[selectedEmail.id] ?? selectedEmail.reply
    : "";

  function showMessage(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  }

  function selectClub(nextClub: string) {
    setClubId(nextClub);
    const firstEmail = mode === "demo" ? demoEmails.find((email) => email.clubId === nextClub) : undefined;
    setEmails(firstEmail ? demoEmails.filter((email) => email.clubId === nextClub) : []);
    setLoadingInbox(mode === "live");
    setSelectedId(firstEmail?.id ?? "");
    setActiveFilter("All messages");
    setQuery("");
    setInboxError("");
    setReadyIds([]);
    setShowClubMenu(false);
    setSection("Inbox");
    setMobileNavOpen(false);
  }

  async function markReady(email: DemoEmail) {
    if (!selectedDraft.trim()) {
      showMessage("Add a reply before marking this email ready.");
      return;
    }
    if (mode === "live") {
      try {
        const response = await fetch("/api/inbox/drafts", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ emailId: email.id, body: selectedDraft, status: "approved" }),
        });
        const result = await response.json() as { error?: string };
        if (!response.ok) throw new Error(result.error ?? "Unable to approve this reply.");
      } catch (error) {
        showMessage(error instanceof Error ? error.message : "Unable to approve this reply.");
        return;
      }
    }
    setReadyIds((current) => (current.includes(email.id) ? current : [...current, email.id]));
    showMessage("Reply approved and saved. Nothing was sent.");
  }

  async function saveDraft(email: DemoEmail) {
    if (mode === "live") {
      try {
        const response = await fetch("/api/inbox/drafts", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ emailId: email.id, body: drafts[email.id] ?? email.reply, status: "draft" }),
        });
        const result = await response.json() as { error?: string };
        if (!response.ok) throw new Error(result.error ?? "Unable to save this reply.");
      } catch (error) {
        showMessage(error instanceof Error ? error.message : "Unable to save this reply.");
        return;
      }
    }
    showMessage("Reply saved as a draft.");
  }

  function updateDraft(emailId: string, value: string) {
    setDrafts((current) => ({ ...current, [emailId]: value }));
    setReadyIds((current) => current.filter((id) => id !== emailId));
  }

  function navTo(nextSection: Section) {
    setSection(nextSection);
    setMobileNavOpen(false);
  }

  async function syncInbox() {
    if (mode === "demo") {
      showMessage("Demo inbox is up to date. No mailbox is connected.");
      return;
    }
    setLoadingInbox(true);
    setInboxError("");
    try {
      const response = await fetch("/api/inbox/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clubId }),
      });
      const result = await response.json() as { error?: string; synced?: number; analyzed?: number; analysisFailures?: number; aiEnabled?: boolean };
      if (!response.ok) throw new Error(result.error ?? "Mailbox sync failed.");
      const loadedEmails = await fetchClubInbox(clubId);
      setEmails(loadedEmails);
      setDrafts(Object.fromEntries(loadedEmails.filter((email) => email.reply).map((email) => [email.id, email.reply])));
      setReadyIds(loadedEmails.filter((email) => email.approved).map((email) => email.id));
      showMessage(`${result.synced ?? 0} messages synced; ${result.analyzed ?? 0} triaged${result.aiEnabled ? "" : ". AI is not enabled"}.`);
      if ((result.analysisFailures ?? 0) > 0) {
        setInboxError(`${result.analysisFailures} messages could not be analyzed. Sync again after checking the AI provider configuration.`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Mailbox sync failed.";
      setInboxError(message);
      showMessage(message);
    } finally {
      setLoadingInbox(false);
    }
  }

  function connectMailbox() {
    if (mode === "demo") {
      showMessage("Mailbox OAuth is available in the configured production workspace.");
      return;
    }
    const label = window.prompt("Enter the exact Gmail label to sync for this club:");
    if (!label?.trim()) return;
    window.open(`/api/mailbox/google/connect?clubId=${encodeURIComponent(clubId)}&label=${encodeURIComponent(label.trim())}`, "_self");
  }

  async function signOut() {
    if (mode === "demo") {
      showMessage("The local demo has no signed-in account.");
      return;
    }
    const { error } = await createClient().auth.signOut();
    if (error) {
      showMessage("Could not sign out. Please try again.");
      return;
    }
    router.replace("/auth/login");
  }

  return (
    <div className="app-shell">
      {mobileNavOpen && <button className="mobile-scrim" aria-label="Close menu" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><span /><span /><span /></div>
          <span>clubdesk</span>
          <button className="icon-button mobile-close" aria-label="Close menu" onClick={() => setMobileNavOpen(false)}><X size={18} /></button>
        </div>

        <div className="club-picker-wrap">
          <button className="club-picker" onClick={() => setShowClubMenu((open) => !open)} aria-expanded={showClubMenu}>
            <span className={`club-avatar ${currentClub.color}`}>{currentClub.initials}</span>
            <span className="club-picker-copy">
              <span className="eyebrow">YOUR CLUB</span>
              <span className="club-name">{currentClub.name}</span>
            </span>
            <ChevronDown size={16} className="club-chevron" />
          </button>
          {showClubMenu && (
            <div className="club-menu">
              {availableClubs.map((club) => (
                <button key={club.id} onClick={() => selectClub(club.id)} className={club.id === clubId ? "club-option selected" : "club-option"}>
                  <span className={`club-avatar small ${club.color}`}>{club.initials}</span>
                  <span>{club.name}</span>
                  {club.id === clubId && <Check size={15} />}
                </button>
              ))}
              <div className="club-menu-note"><Shield size={13} />{mode === "demo" ? "Sample inboxes · demo only" : "Only clubs assigned to your account"}</div>
            </div>
          )}
        </div>

        <div className="nav-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          {navigation.map(({ name, icon: Icon, count }) => (
            <button key={name} onClick={() => navTo(name)} className={`nav-item ${section === name ? "nav-active" : ""}`}>
              <Icon size={18} strokeWidth={1.8} />
              <span>{name}</span>
              {name === "Inbox" ? <span className="nav-count">{unreadCount}</span> : count && <span className="nav-count subdued">{count}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><CircleHelp size={17} /></div>
            <strong>Here for the club</strong>
            <span>Questions? We’re happy to help.</span>
            <button onClick={() => showMessage("Help centre is a demo placeholder.")}>Visit help centre <ArrowUpRight size={13} /></button>
          </div>
          <button onClick={() => navTo("Settings")} className={`nav-item settings-nav ${section === "Settings" ? "nav-active" : ""}`}>
            <Settings size={18} strokeWidth={1.8} /><span>Settings</span>
          </button>
          <div className="profile">
            <div className="profile-avatar">JD</div>
            <div className="profile-copy"><strong>Jamie de Vries</strong><span>Club volunteer</span></div>
            <button className="icon-button profile-more" aria-label={mode === "demo" ? "Profile options" : "Sign out"} onClick={signOut}><MoreHorizontal size={19} /></button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open menu" onClick={() => setMobileNavOpen(true)}><Menu size={20} /></button>
          <div className="breadcrumbs"><span>{currentClub.shortName}</span><ChevronRight size={14} /><strong>{section}</strong></div>
          <div className="topbar-actions">
            <div className="demo-pill"><span /> {mode === "demo" ? "DEMO WORKSPACE" : "SECURE WORKSPACE"}</div>
            <button className="icon-button top-search" aria-label="Search" onClick={() => document.getElementById("inbox-search")?.focus()}><Search size={18} /></button>
            <button className="icon-button notification-button" aria-label="Notifications" onClick={() => showMessage("You’re all caught up.")}><Bell size={18} /><i /></button>
            <div className="topbar-avatar">JD</div>
          </div>
        </header>

        {section === "Inbox" ? (
          <InboxPage
            club={currentClub.name}
            mode={mode}
            emails={visibleEmails}
            allCount={emails.length}
            urgentCount={urgentCount}
            readyCount={readyCount}
            loadingInbox={loadingInbox}
            inboxError={inboxError}
            activeFilter={activeFilter}
            setActiveFilter={setActiveFilter}
            query={query}
            setQuery={setQuery}
            selectedEmail={selectedEmail}
            selectedDraft={selectedDraft}
            setSelectedId={setSelectedId}
            updateDraft={updateDraft}
            onMarkReady={markReady}
            readyIds={readyIds}
            onRefresh={syncInbox}
            onConnectMailbox={connectMailbox}
            onSaveDraft={saveDraft}
            onToast={showMessage}
          />
        ) : section === "Overview" ? (
          <OverviewPage club={currentClub.name} emails={emails} urgentCount={urgentCount} readyCount={readyCount} onNavigate={navTo} onSelectEmail={(id) => { setSelectedId(id); navTo("Inbox"); }} />
        ) : (
          <PlaceholderPage section={section} club={currentClub.name} onToast={showMessage} />
        )}
      </main>
      {toast && <div className="toast" role="status"><Check size={16} />{toast}</div>}
    </div>
  );
}

function InboxPage({
  club,
  mode,
  emails,
  allCount,
  urgentCount,
  readyCount,
  loadingInbox,
  inboxError,
  activeFilter,
  setActiveFilter,
  query,
  setQuery,
  selectedEmail,
  selectedDraft,
  setSelectedId,
  updateDraft,
  onMarkReady,
  readyIds,
  onRefresh,
  onConnectMailbox,
  onSaveDraft,
  onToast,
}: {
  club: string;
  mode: "demo" | "live";
  emails: DemoEmail[];
  allCount: number;
  urgentCount: number;
  readyCount: number;
  loadingInbox: boolean;
  inboxError: string;
  activeFilter: InboxFilter;
  setActiveFilter: (filter: InboxFilter) => void;
  query: string;
  setQuery: (query: string) => void;
  selectedEmail?: DemoEmail;
  selectedDraft: string;
  setSelectedId: (id: string) => void;
  updateDraft: (emailId: string, value: string) => void;
  onMarkReady: (email: DemoEmail) => void;
  readyIds: string[];
  onRefresh: () => void;
  onConnectMailbox: () => void;
  onSaveDraft: (email: DemoEmail) => void;
  onToast: (message: string) => void;
}) {
  const needsReview = allCount - readyCount;

  return (
    <div className="page-content inbox-page">
      <div className="page-heading inbox-heading">
        <div>
          <div className="page-kicker"><span className="kicker-dot" /> CLUB COMMUNICATIONS</div>
          <h1>Inbox <span className="title-count">{allCount}</span></h1>
          <p>Every conversation, thoughtfully sorted for your club.</p>
        </div>
        <div className="heading-actions">
          <button className="button button-secondary" onClick={onRefresh} disabled={loadingInbox}><ArrowDown size={16} />{loadingInbox ? "Syncing..." : "Sync inbox"}</button>
          <button className="button button-primary" onClick={onConnectMailbox}><Plus size={16} /> Connect mailbox</button>
        </div>
      </div>

      {inboxError && <div className="inbox-error" role="alert"><ShieldAlert size={16} /><span>{inboxError}</span></div>}
      <div className="privacy-banner">
        <div className="privacy-icon"><Shield size={16} /></div>
        <div><strong>Your club’s inbox stays yours.</strong><span>Only {club} volunteers should access these messages. AI drafts are never sent automatically.</span></div>
        {mode === "demo" && <span className="demo-label">SAMPLE DATA</span>}
      </div>

      <div className="stat-row">
        <div className="stat-card">
          <div className="stat-icon inbox-stat"><Inbox size={18} /></div>
          <div className="stat-content"><span>All messages</span><strong>{allCount}</strong></div>
          <span className="stat-foot">in this inbox</span>
        </div>
        <div className="stat-card">
          <div className="stat-icon review-stat"><Clock3 size={18} /></div>
          <div className="stat-content"><span>Needs review</span><strong>{needsReview}</strong></div>
          <span className="stat-foot">waiting on a volunteer</span>
        </div>
        <div className="stat-card">
          <div className="stat-icon urgent-stat"><Flag size={18} /></div>
          <div className="stat-content"><span>Needs attention</span><strong>{urgentCount}</strong></div>
          <span className="stat-foot">priority messages</span>
        </div>
        <div className="stat-card">
          <div className="stat-icon done-stat"><Check size={18} /></div>
          <div className="stat-content"><span>Approved drafts</span><strong>{readyCount}</strong></div>
          <span className="stat-foot">not sent</span>
        </div>
      </div>

      <section className="inbox-panel">
        <div className="inbox-toolbar">
          <div className="inbox-tabs" role="tablist" aria-label="Filter inbox">
            {filterOptions.map((filter) => (
              <button key={filter} role="tab" aria-selected={activeFilter === filter} className={`inbox-tab ${activeFilter === filter ? "tab-active" : ""}`} onClick={() => setActiveFilter(filter)}>
                {filter}
                {filter === "Urgent" && <span className="urgent-tab-dot" />}
              </button>
            ))}
          </div>
          <div className="toolbar-right">
            <label className="search-field" htmlFor="inbox-search"><Search size={16} /><input id="inbox-search" aria-label="Search emails" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search emails..." /><kbd>⌘ K</kbd></label>
            <button className="icon-button filter-button" aria-label="Filter" onClick={() => setActiveFilter("Urgent")}><Filter size={17} /></button>
            <button className="icon-button" aria-label="More inbox options" onClick={() => onToast("Inbox options are available in the connected version.")}><MoreHorizontal size={19} /></button>
          </div>
        </div>
        <div className="inbox-columns">
          <div className="message-list" aria-label="Email messages">
            <div className="list-heading"><span>{activeFilter.toUpperCase()}</span><button onClick={() => setActiveFilter("All messages")}>Newest first <ChevronDown size={13} /></button></div>
            {emails.length ? emails.map((email) => (
              <button key={email.id} onClick={() => setSelectedId(email.id)} className={`message-row ${selectedEmail?.id === email.id ? "message-selected" : ""}`}>
                <div className={`sender-avatar ${getAvatarColor(email.from)}`}>{initials(email.from)}</div>
                <div className="message-row-main">
                  <div className="message-row-top"><strong>{email.from}</strong><time>{email.time}</time></div>
                  <div className="message-subject">{email.subject}</div>
                  <div className="message-preview">{email.summary}</div>
                  <div className="message-tags">
                    <span className={`category-tag ${email.urgency === "High" ? "tag-alert" : ""}`}>{email.urgency === "High" && <span className="tag-dot" />}{email.category}</span>
                    {readyIds.includes(email.id) ? <span className="ready-tag"><Check size={11} /> Approved</span> : email.unread && <span className="unread-dot" aria-label="Unread" />}
                  </div>
                </div>
              </button>
            )) : (
              <div className="empty-list">{loadingInbox ? <Clock3 size={22} /> : <Search size={22} />}<strong>{loadingInbox ? "Loading inbox..." : mode === "live" ? "No messages in this inbox" : "No messages found"}</strong><span>{loadingInbox ? "Fetching your club messages." : "Try another search or filter."}</span></div>
            )}
            <div className="list-footer">Showing {emails.length} of {allCount} messages</div>
          </div>
          {selectedEmail ? (
            <EmailDetail
              email={selectedEmail}
              draft={selectedDraft}
              onDraftChange={(value) => updateDraft(selectedEmail.id, value)}
              isReady={readyIds.includes(selectedEmail.id)}
              onMarkReady={() => onMarkReady(selectedEmail)}
              onSaveDraft={() => onSaveDraft(selectedEmail)}
              mode={mode}
              onToast={onToast}
            />
          ) : (
            <div className="detail-empty"><Mail size={30} /><strong>Select a message</strong><span>Choose an email to review its details.</span></div>
          )}
        </div>
      </section>
      <div className="inbox-footnote"><Sparkles size={14} /><span>{mode === "demo" ? "Sample suggestions demonstrate the review flow. Connect an AI model before using real email." : "AI triage is only a suggestion; verify its details before acting."}</span><span className="footnote-spacer" /><span>{mode === "demo" ? "Sample data · no live sync" : "Read-only Gmail · replies are never sent"}</span></div>
    </div>
  );
}

function EmailDetail({
  email,
  draft,
  onDraftChange,
  isReady,
  onMarkReady,
  onSaveDraft,
  mode,
  onToast,
}: {
  email: DemoEmail;
  draft: string;
  onDraftChange: (value: string) => void;
  isReady: boolean;
  onMarkReady: () => void;
  onSaveDraft: () => void;
  mode: "demo" | "live";
  onToast: (message: string) => void;
}) {
  return (
    <div className="email-detail">
      <div className="detail-toolbar">
        <div className="detail-toolbar-left">
          <button className="icon-button" aria-label="Previous email" onClick={() => onToast("You’re viewing the selected message.")}><ChevronLeft size={17} /></button>
          <button className="icon-button" aria-label="Next email" onClick={() => onToast("You’re viewing the selected message.")}><ChevronRight size={17} /></button>
          <span className="toolbar-divider" />
          <button className="icon-button" aria-label="Archive email" onClick={() => onToast("Archive is disabled in this demo.")}><Archive size={16} /></button>
        </div>
        <div className="detail-toolbar-right"><span>{formatTime(email.date, email.time)}</span><button className="icon-button" aria-label="More message actions" onClick={() => onToast("Message actions are disabled in this demo.")}><MoreHorizontal size={18} /></button></div>
      </div>
      <div className="email-detail-scroll">
        <div className="detail-subject-row">
          <h2>{email.subject}</h2>
          <button className="detail-flag" aria-label={`Priority ${email.urgency}`}><Flag size={16} fill={email.urgency === "High" ? "currentColor" : "none"} /></button>
        </div>
        <div className="detail-tags">
          <span className="category-tag">{email.category}</span>
          <span className={`urgency-tag ${email.urgency === "High" ? "urgency-high" : ""}`}>{email.urgency === "High" && <span className="urgency-dot" />}{email.urgency === "High" ? "Priority" : email.urgency}</span>
        </div>
        <div className="sender-details">
          <div className={`sender-avatar detail-avatar ${getAvatarColor(email.from)}`}>{initials(email.from)}</div>
          <div className="sender-info"><strong>{email.from}</strong><span>{email.email}</span></div>
          <button className="icon-button sender-more" aria-label="More sender actions" onClick={() => onToast("Sender actions are disabled in this demo.")}><MoreHorizontal size={18} /></button>
        </div>
        <div className="email-body">{email.body}</div>
        {email.warning && <div className="security-warning"><ShieldAlert size={16} /><span>{email.warning}</span></div>}
        {email.privacy && <div className="privacy-note"><Shield size={15} /><span>{email.privacy}</span></div>}
        <div className="detail-divider" />
        <section className="ai-summary">
          <div className="section-title-row"><div className="ai-icon"><Sparkles size={15} /></div><h3>{mode === "demo" ? "Triage summary" : "AI triage"}</h3><span className="ai-badge">{mode === "demo" ? "SAMPLE" : "SUGGESTED"}</span></div>
          <p>{email.summary}</p>
          <div className="extracted-grid">
            {email.details.map((detail) => <div key={detail.label}><span>{detail.label}</span><strong>{detail.value}</strong></div>)}
          </div>
        </section>
        <div className="detail-divider" />
        <section className="reply-section">
          <div className="section-title-row"><div className="reply-icon"><Mail size={15} /></div><h3>Suggested reply</h3><button className="rewrite-button" onClick={() => onToast("AI rewrite is not implemented yet. Edit the draft directly.")}><Sparkles size={13} /> Rewrite</button></div>
          <div className="reply-editor-wrap">
            <textarea aria-label="Edit suggested reply" value={draft} onChange={(event) => onDraftChange(event.target.value)} />
            <div className="reply-editor-footer"><span><Sparkles size={12} />{mode === "demo" ? "Sample draft · Edit before use" : "AI draft · Edit before use"}</span><button className="icon-button" aria-label="Attach file" onClick={() => onToast("Attachments are not available yet.")}><Paperclip size={15} /></button></div>
          </div>
          {isReady && <div className="ready-notice"><Check size={15} /><span>Approved by a volunteer. This email has <strong>not</strong> been sent.</span></div>}
          <div className="reply-actions">
            <button className="button button-primary reply-approve" onClick={onMarkReady} disabled={isReady}><Check size={15} />{isReady ? "Approved" : "Approve draft"}</button>
            <button className="button button-secondary" onClick={onSaveDraft}>Save draft</button>
          </div>
          <p className="no-send-note"><Shield size={12} /> Nothing is ever sent automatically.</p>
        </section>
      </div>
    </div>
  );
}

function OverviewPage({
  club,
  emails,
  urgentCount,
  readyCount,
  onNavigate,
  onSelectEmail,
}: {
  club: string;
  emails: DemoEmail[];
  urgentCount: number;
  readyCount: number;
  onNavigate: (section: Section) => void;
  onSelectEmail: (id: string) => void;
}) {
  const topUrgent = emails.filter((email) => email.urgency === "High");
  return (
    <div className="page-content overview-page">
      <div className="page-heading">
        <div><div className="page-kicker"><span className="kicker-dot" /> YOUR CLUB, AT A GLANCE</div><h1>Good morning, Jamie <span className="wave">✳</span></h1><p>Here’s what’s happening at {club} this week.</p></div>
        <button className="button button-secondary" onClick={() => onNavigate("Settings")}><CalendarDays size={16} /> This week <ChevronDown size={14} /></button>
      </div>
      <div className="overview-welcome">
        <div className="welcome-copy"><span className="welcome-eyebrow">TUESDAY, 1 DECEMBER</span><h2>A little less admin.<br />A lot more club.</h2><p>Your club runs on people who show up. We’ll help you keep things moving.</p><button className="button button-light" onClick={() => onNavigate("Inbox")}>Go to your inbox <ArrowUpRight size={15} /></button></div>
        <div className="welcome-art" aria-hidden="true"><div className="art-sun" /><div className="art-card art-card-one"><span>THIS WEEK</span><strong>12</strong><small>messages handled</small><div className="art-bars"><i /><i /><i /><i /><i /><i /><i /></div></div><div className="art-card art-card-two"><span className="art-check"><Check size={13} /></span><div><strong>Teamwork</strong><small>looks good on you</small></div></div><span className="art-star star-one">✳</span><span className="art-star star-two">✦</span><div className="art-ground" /></div>
      </div>
      <div className="overview-section-head"><div><h2>Club pulse</h2><p>A few things that could use a look.</p></div><button className="text-link" onClick={() => onNavigate("Inbox")}>View inbox <ArrowUpRight size={14} /></button></div>
      <div className="pulse-grid">
        <button className="pulse-card" onClick={() => onNavigate("Inbox")}><div className="pulse-card-top"><span className="pulse-icon pulse-purple"><Inbox size={17} /></span><span className="pulse-trend">THIS WEEK <ArrowUpRight size={12} /></span></div><strong>{emails.length}</strong><span>Messages in the inbox</span><div className="pulse-progress"><i style={{ width: "72%" }} /></div><small>All conversations, one place</small></button>
        <button className="pulse-card" onClick={() => onNavigate("Inbox")}><div className="pulse-card-top"><span className="pulse-icon pulse-orange"><Flag size={17} /></span><span className="pulse-trend alert-trend">ACTION NEEDED</span></div><strong>{urgentCount}</strong><span>Need a volunteer’s attention</span><div className="pulse-inline-note"><Clock3 size={13} /> A quick look goes a long way</div></button>
        <button className="pulse-card" onClick={() => onNavigate("Inbox")}><div className="pulse-card-top"><span className="pulse-icon pulse-green"><Check size={17} /></span><span className="pulse-trend">NOT SENT</span></div><strong>{readyCount}</strong><span>Replies ready for review</span><div className="pulse-inline-note"><Shield size={13} /> You’re always in control</div></button>
      </div>
      <div className="overview-section-head urgent-head"><div><h2>Worth a look</h2><p>AI-sorted items that may need timely follow-up.</p></div><button className="text-link" onClick={() => onNavigate("Inbox")}>See all <ArrowUpRight size={14} /></button></div>
      <div className="urgent-list">
        {topUrgent.map((email) => <button key={email.id} className="urgent-list-row" onClick={() => onSelectEmail(email.id)}><span className="urgent-list-icon"><AlertTriangle size={17} /></span><span className="urgent-list-copy"><strong>{email.subject}</strong><small>{email.from} · {email.summary}</small></span><span className="urgent-chip">Priority</span><ChevronRight size={16} /></button>)}
        {!topUrgent.length && <div className="all-clear"><Check size={16} /> Nothing urgent in the inbox right now.</div>}
      </div>
      <div className="overview-demo-note"><Sparkles size={14} /><span>This overview uses demo data. Connect your club services in Settings to use your own data.</span></div>
    </div>
  );
}

function PlaceholderPage({ section, club, onToast }: { section: Section; club: string; onToast: (message: string) => void }) {
  const copy: Record<Exclude<Section, "Inbox" | "Overview">, { title: string; description: string; icon: LucideIcon; stats: { value: string; label: string }[] }> = {
    Members: { title: "Your people make the club.", description: "A home for the members who bring {club} to life.", icon: Users, stats: [{ value: "486", label: "Active members" }, { value: "23", label: "New this season" }, { value: "7", label: "Member updates" }] },
    "Teams & schedule": { title: "The season, all together.", description: "Teams, training sessions and match days in one place.", icon: CalendarDays, stats: [{ value: "18", label: "Teams" }, { value: "24", label: "This week" }, { value: "3", label: "Needs a volunteer" }] },
    Volunteers: { title: "Every helping hand matters.", description: "Make it easier for good people to get involved.", icon: Zap, stats: [{ value: "32", label: "Active volunteers" }, { value: "5", label: "Open shifts" }, { value: "2", label: "New offers" }] },
    "Membership fees": { title: "The practical side, made simpler.", description: "Keep track of fees and handle payment questions with care.", icon: WalletCards, stats: [{ value: "€ 42k", label: "Collected" }, { value: "14", label: "Open invoices" }, { value: "3", label: "Payment questions" }] },
    Settings: { title: "Make Clubdesk yours.", description: "Manage your club details, team access and connected services.", icon: Settings, stats: [{ value: "2", label: "Team members" }, { value: "0", label: "Mailboxes connected" }, { value: "Demo", label: "Workspace mode" }] },
  };
  const config = copy[section as Exclude<Section, "Inbox" | "Overview">];
  const Icon = config.icon;
  const isSettings = section === "Settings";
  return (
    <div className="page-content placeholder-page">
      <div className="page-heading"><div><div className="page-kicker"><span className="kicker-dot" /> {club.toUpperCase()}</div><h1>{section}</h1><p>{config.description.replace("{club}", club)}</p></div><button className="button button-primary" onClick={() => onToast(`${section} is a clickable preview with sample data.`)}><Plus size={16} /> {isSettings ? "Manage settings" : `Add ${section === "Teams & schedule" ? "event" : section.slice(0, -1).toLowerCase()}`}</button></div>
      <div className="placeholder-banner"><span className="placeholder-icon"><Icon size={20} /></span><div><strong>{config.title}</strong><span>This section is a preview with sample information. Inbox review is the working part of this demo.</span></div><span className="demo-label">PREVIEW</span></div>
      <div className="placeholder-stats">{config.stats.map(({ value, label }) => <div className="placeholder-stat" key={label}><span>{label}</span><strong>{value}</strong><small><span className="stat-spark">↗</span> Updated this week</small></div>)}</div>
      <section className="placeholder-table">
        <div className="placeholder-table-head"><div><h2>{isSettings ? "Workspace setup" : `Recent ${section.toLowerCase()}`}</h2><p>{isSettings ? "Connect the tools your volunteers already use." : "A quick view of what’s happening around the club."}</p></div><button className="button button-secondary" onClick={() => onToast("This preview uses sample data.")}>View all <ArrowUpRight size={14} /></button></div>
        {isSettings ? <div className="integration-row"><span className="integration-icon mail-integration"><Mail size={17} /></span><div className="integration-copy"><strong>Club inbox</strong><span>Connect a club-owned mailbox for real email sync.</span></div><span className="integration-status"><i /> Not connected</span><button className="button button-secondary" onClick={() => onToast("Mailbox OAuth setup is not configured in this demo.")}>Connect</button></div> : <div className="preview-table-rows"><div className="preview-table-header"><span>NAME / ITEM</span><span>STATUS</span><span>UPDATED</span></div>{(section === "Volunteers" ? ["Saturday canteen shift", "Junior match-day help", "Website refresh"] : section === "Membership fees" ? ["Spring season fee", "Payment plan request", "New member invoice"] : section === "Teams & schedule" ? ["Junior training · Pitch 2", "First team match", "Volunteer briefing"] : ["Alex Morgan · U12", "Sam Taylor · First team", "Jordan Lee · Member"]).map((item, index) => <div className="preview-table-row" key={item}><span><i className={`table-dot dot-${index}`} />{item}</span><span><b className={index === 0 ? "status-active" : "status-neutral"}>{index === 0 ? "On track" : index === 1 ? "In progress" : "Needs a look"}</b></span><span>{index === 0 ? "Today" : `${index + 1} days ago`}</span></div>)}</div>}
      </section>
      <div className="placeholder-bottom-note"><Shield size={14} /> Club data should only be visible to authorized members of {club}.</div>
    </div>
  );
}
