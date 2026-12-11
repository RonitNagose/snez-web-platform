import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Eye,
  FileText,
  FolderKanban,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Store,
  Trash2,
  UploadCloud,
  UserPlus,
  X,
} from 'lucide-react';

import {
  assignCanteenToOwnerAsAdmin,
  createCanteenAsAdmin,
  createCanteenOwnerAsAdmin,
  fetchAllCanteensAdmin,
  fetchCanteenOwnersAdmin,
  setCanteenOwnerActiveAsAdmin,
  updateCanteenDetails,
  uploadCanteenImage,
  type CampusCanteen,
  type CanteenOwnerRecord,
} from '@/data/food';

import {
  deleteFeedbackAsAdmin,
  feedbackStatuses,
  fetchFeedback,
  updateFeedbackAsAdmin,
  type FeedbackRecord,
  type FeedbackStatus,
} from '@/data/feedback';
import { branches, semesters } from '@/data/notes';
import { type NotificationCategory, type NotificationRecord } from '@/data/notifications';
import {
  deleteStudyMaterial,
  fetchAdminStudyMaterialSubjects,
  fetchAdminStudyMaterials,
  materialTypeLabels,
  openStudyMaterialPdfInNewTab,
  STUDY_MATERIALS_BUCKET,
  studyMaterialChapters,
  type StudyMaterialChapter,
  type StudyMaterialRecord,
  type StudyMaterialSubjectRecord,
  type StudyMaterialType,
  type StudyMaterialVisibilityAssignment,
} from '@/data/study-materials';
import { useAdminCheck } from '@/hooks/use-admin-check';
import { useAuth } from '@/hooks/use-auth';
import { getFriendlyErrorMessage } from '@/lib/error-handler';
import { supabase } from '@/lib/supabase';

type AdminSection = 'overview' | 'materials' | 'upload' | 'notifications' | 'feedback' | 'canteens';

export function AdminPage() {
  const navigate = useNavigate();
  const { isAdmin, isLoading: roleLoading, error: roleError, retry } = useAdminCheck();
  const [section, setSection] = useState<AdminSection>('overview');
  const [notice, setNotice] = useState('');

  if (roleLoading) {
    return (
      <div className="snez-empty-box" style={{ marginTop: 40 }}>
        <div className="snez-empty-icon">
          <span className="snez-spinner" />
        </div>
        <h2 className="snez-empty-title">Verifying administrator access…</h2>
        <p className="snez-empty-desc">Checking your Supabase profile role.</p>
      </div>
    );
  }

  if (roleError) {
    return (
      <div className="snez-empty-box" style={{ marginTop: 40 }}>
        <div className="snez-empty-icon">
          <ShieldAlert size={24} />
        </div>
        <h2 className="snez-empty-title">Could not verify access</h2>
        <p className="snez-empty-desc">{roleError}</p>
        <button type="button" className="snez-btn-primary" style={{ marginTop: 18 }} onClick={retry}>
          Try again
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="snez-empty-box" style={{ marginTop: 40 }}>
        <div className="snez-empty-icon">
          <ShieldAlert size={24} />
        </div>
        <h2 className="snez-empty-title">Admin access required</h2>
        <p className="snez-empty-desc">
          This account does not have the SNEZ administrator role.
        </p>
        <button
          type="button"
          className="snez-btn-primary"
          style={{ marginTop: 18 }}
          onClick={() => navigate('/')}>
          Back to Home
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="snez-page-header" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button
            type="button"
            className="snez-back-btn"
            aria-label="Go back"
            onClick={() => navigate('/')}>
            <ArrowLeft size={19} />
          </button>
          <div>
            <h1 className="snez-page-title">Admin Dashboard</h1>
            <p className="snez-page-subtitle">Manage your campus academic resources.</p>
          </div>
        </div>
      </div>

      <div className="snez-chips-row" style={{ marginBottom: 20 }}>
        {(
          [
            ['overview', 'Overview', <FolderKanban key="o" size={15} />],
            ['materials', 'Manage Materials', <FileText key="m" size={15} />],
            ['upload', 'Upload PDFs', <UploadCloud key="u" size={15} />],
            ['notifications', 'Notifications', <Bell key="n" size={15} />],
            ['feedback', 'Feedback', <MessageSquare key="f" size={15} />],
            ['canteens', 'Canteens & Owners', <Store key="c" size={15} />],
          ] as const
        ).map(([key, label, icon]) => (
          <button
            key={key}
            type="button"
            className={`snez-chip ${section === key ? 'active' : ''}`}
            onClick={() => setSection(key)}>
            {icon}
            <span>{label}</span>
          </button>
        ))}
      </div>

      {notice && (
        <div
          className="snez-success-msg"
          style={{
            marginBottom: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            style={{ border: 0, background: 'transparent', color: 'inherit' }}>
            <X size={16} />
          </button>
        </div>
      )}

      {section === 'overview' && <AdminOverview go={setSection} />}
      {section === 'materials' && <AdminMaterials onNotice={setNotice} goUpload={() => setSection('upload')} />}
      {section === 'upload' && (
        <AdminUpload
          onNotice={(msg) => {
            setNotice(msg);
            if (msg.startsWith('Uploaded')) setSection('materials');
          }}
        />
      )}
      {section === 'notifications' && <AdminNotifications onNotice={setNotice} />}
      {section === 'feedback' && <AdminFeedback onNotice={setNotice} />}
      {section === 'canteens' && <AdminCanteens onNotice={setNotice} />}
    </div>
  );
}

function AdminOverview({ go }: { go: (s: AdminSection) => void }) {
  const [materials, setMaterials] = useState<StudyMaterialRecord[]>([]);
  const [draftNotifs, setDraftNotifs] = useState(0);
  const [feedbackCount, setFeedbackCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const [mats, notifsRes, fbRes] = await Promise.all([
          fetchAdminStudyMaterials(),
          supabase
            .from('notifications')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'draft'),
          supabase.rpc('get_feedback_board'),
        ]);
        setMaterials(mats);
        setDraftNotifs(notifsRes.count ?? 0);
        setFeedbackCount(Array.isArray(fbRes.data) ? fbRes.data.length : 0);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const publishedCount = materials.filter((m) => m.status === 'published').length;
  const draftCount = materials.length - publishedCount;

  return (
    <div>
      <div className="snez-admin-banner">
        <div>
          <span
            style={{
              display: 'inline-block',
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: '0.1em',
              background: 'rgba(255,255,255,0.18)',
              padding: '4px 10px',
              borderRadius: 999,
            }}>
            ADMINISTRATOR
          </span>
          <h2 style={{ margin: '10px 0 4px', fontSize: 24, fontWeight: 800 }}>
            Welcome back, Admin ✦
          </h2>
          <p style={{ margin: 0, fontSize: 13, opacity: 0.85 }}>
            {draftCount} draft material{draftCount === 1 ? '' : 's'} pending review.
          </p>
        </div>
        <button
          type="button"
          onClick={() => go('upload')}
          style={{
            minHeight: 46,
            borderRadius: 14,
            border: 0,
            background: '#ffffff',
            color: '#202139',
            fontWeight: 800,
            fontSize: 13.5,
            padding: '0 18px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
          }}>
          <Plus size={18} />
          Upload New Material
        </button>
      </div>

      <div className="snez-admin-stats">
        {[
          { label: 'Total Materials', value: loading ? '—' : materials.length, target: 'materials' as const },
          { label: 'Published', value: loading ? '—' : publishedCount, target: 'materials' as const },
          { label: 'Drafts', value: loading ? '—' : draftCount, target: 'materials' as const },
          {
            label: 'Feedback / Draft Alerts',
            value: loading ? '—' : `${feedbackCount} / ${draftNotifs}`,
            target: 'feedback' as const,
          },
        ].map((stat) => (
          <button
            key={stat.label}
            type="button"
            className="snez-stat-card"
            onClick={() => go(stat.target)}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)' }}>
              {stat.label}
            </span>
            <strong style={{ fontSize: 28, fontWeight: 900, color: 'var(--ink)' }}>
              {stat.value}
            </strong>
          </button>
        ))}
      </div>

      <div className="snez-section-head">
        <h3 className="snez-section-title">Recent uploads</h3>
        <button
          type="button"
          onClick={() => go('materials')}
          style={{
            border: 0,
            background: 'transparent',
            color: 'var(--accent)',
            fontWeight: 800,
            fontSize: 13,
          }}>
          View All →
        </button>
      </div>

      <div className="snez-materials-list">
        {materials.slice(0, 6).map((mat) => (
          <div key={mat.id} className="snez-material-row">
            <div className="snez-pdf-badge">
              <FileText size={19} />
              <span>PDF</span>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--ink)' }}>{mat.title}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                {mat.subject} · {materialTypeLabels[mat.material_type]}
              </div>
            </div>
            <span
              style={{
                borderRadius: 999,
                padding: '4px 10px',
                fontSize: 11,
                fontWeight: 800,
                background: mat.status === 'published' ? 'var(--green-light)' : 'var(--amber-light)',
                color: mat.status === 'published' ? 'var(--green)' : 'var(--amber)',
              }}>
              {mat.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminMaterials({
  onNotice,
  goUpload,
}: {
  onNotice: (m: string) => void;
  goUpload: () => void;
}) {
  const [rows, setRows] = useState<StudyMaterialRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [editing, setEditing] = useState<StudyMaterialRecord | null>(null);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await fetchAdminStudyMaterials());
    } catch (err) {
      onNotice(getFriendlyErrorMessage(err, 'loading', 'Could not load materials'));
    } finally {
      setLoading(false);
    }
  }, [onNotice]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (filter === 'all' || r.status === filter) &&
        (!q ||
          `${r.title} ${r.subject} ${materialTypeLabels[r.material_type]} ${r.visibility
            .map((v) => `${v.branch} ${v.semester}`)
            .join(' ')}`
            .toLowerCase()
            .includes(q)),
    );
  }, [filter, rows, search]);

  const handleDelete = async (row: StudyMaterialRecord) => {
    if (!window.confirm(`Delete "${row.title}" and its PDF?`)) return;
    setBusyId(row.id);
    try {
      const result = await deleteStudyMaterial(row.id, row.file_path);
      setRows((curr) => curr.filter((m) => m.id !== row.id));
      onNotice(
        result.storageCleanupFailed
          ? `Material removed, but storage cleanup reported: ${result.storageCleanupFailed}`
          : 'Material deleted.',
      );
    } catch (err) {
      onNotice(getFriendlyErrorMessage(err, 'delete'));
    } finally {
      setBusyId('');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
        <div className="snez-searchbar" style={{ flex: 1, minWidth: 220 }}>
          <Search size={18} color="var(--muted)" />
          <input
            type="text"
            placeholder="Search by title, subject, branch..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button type="button" className="snez-btn-primary" onClick={goUpload}>
          <Plus size={17} /> Upload PDF
        </button>
        <button type="button" className="snez-icon-btn" onClick={() => void load()} aria-label="Refresh">
          <RefreshCw size={17} />
        </button>
      </div>

      <div className="snez-chips-row" style={{ marginBottom: 18 }}>
        {(['all', 'published', 'draft'] as const).map((status) => (
          <button
            key={status}
            type="button"
            className={`snez-chip ${filter === status ? 'active' : ''}`}
            onClick={() => setFilter(status)}>
            <span>{status === 'all' ? 'All' : status === 'published' ? 'Published' : 'Draft'}</span>
            <span>
              (
              {status === 'all'
                ? rows.length
                : rows.filter((r) => r.status === status).length}
              )
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="snez-empty-box">
          <span className="snez-spinner" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="snez-empty-box">
          <h3 className="snez-empty-title">No matching materials</h3>
          <p className="snez-empty-desc">Try another search or filter, or upload a PDF.</p>
        </div>
      ) : (
        <div className="snez-materials-list">
          {filtered.map((row) => (
            <div key={row.id} className="snez-card" style={{ padding: 16 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div className="snez-pdf-badge">
                  <FileText size={19} />
                  <span>PDF</span>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--ink)' }}>
                    {row.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700, marginTop: 3 }}>
                    {row.subject}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4 }}>
                    {row.visibility.length} assignment{row.visibility.length === 1 ? '' : 's'} ·{' '}
                    {materialTypeLabels[row.material_type]} ·{' '}
                    {new Date(row.created_at).toLocaleDateString()}
                  </div>
                </div>
                <span
                  style={{
                    borderRadius: 999,
                    padding: '4px 10px',
                    fontSize: 11,
                    fontWeight: 800,
                    background: row.status === 'published' ? 'var(--green-light)' : 'var(--amber-light)',
                    color: row.status === 'published' ? 'var(--green)' : 'var(--amber)',
                  }}>
                  {row.status}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                <button
                  type="button"
                  className="snez-chip"
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() =>
                    void openStudyMaterialPdfInNewTab(row.file_path).catch((err) =>
                      onNotice(getFriendlyErrorMessage(err, 'loading', 'Could not open PDF preview')),
                    )
                  }>
                  <Eye size={14} /> Preview
                </button>
                <button
                  type="button"
                  className="snez-chip"
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => setEditing(row)}>
                  <Pencil size={14} /> Edit
                </button>
                <button
                  type="button"
                  disabled={busyId === row.id}
                  className="snez-chip"
                  style={{
                    flex: 1,
                    justifyContent: 'center',
                    color: 'var(--red)',
                  }}
                  onClick={() => void handleDelete(row)}>
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <EditVisibilityModal
          material={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            setRows((curr) => curr.map((item) => (item.id === updated.id ? updated : item)));
            setEditing(null);
            onNotice('Material updated.');
          }}
          onError={(msg) => onNotice(msg)}
        />
      )}
    </div>
  );
}

function EditVisibilityModal({
  material,
  onClose,
  onSaved,
  onError,
}: {
  material: StudyMaterialRecord;
  onClose: () => void;
  onSaved: (m: StudyMaterialRecord) => void;
  onError: (msg: string) => void;
}) {
  const [title, setTitle] = useState(material.title);
  const [subject, setSubject] = useState(material.subject);
  const [status, setStatus] = useState(material.status);
  const [visibility, setVisibility] = useState<StudyMaterialVisibilityAssignment[]>(material.visibility);
  const [branch, setBranch] = useState(branches[0]);
  const [semester, setSemester] = useState('1');
  const [chapter, setChapter] = useState<StudyMaterialChapter>(1);
  const [busy, setBusy] = useState(false);

  const addAssignment = () => {
    if (
      !visibility.some(
        (v) => v.branch === branch && v.semester === semester && v.chapter_no === chapter,
      )
    ) {
      setVisibility([...visibility, { branch, semester, chapter_no: chapter }]);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!visibility.length) return;
    setBusy(true);
    try {
      const first = visibility[0];
      const { error } = await supabase
        .from('study_materials')
        .update({
          title: title.trim(),
          subject: subject.trim(),
          status,
          visibility,
          branch: first.branch,
          semester: first.semester,
          chapter_no: first.chapter_no,
        })
        .eq('id', material.id);
      if (error) throw error;
      onSaved({
        ...material,
        title: title.trim(),
        subject: subject.trim(),
        status,
        visibility,
        branch: first.branch,
        semester: first.semester,
        chapter_no: first.chapter_no,
      });
    } catch (err) {
      onError(getFriendlyErrorMessage(err, 'save'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="snez-modal-overlay" role="dialog" aria-modal="true">
      <form className="snez-modal-card" style={{ maxWidth: 560, maxHeight: '90vh', overflowY: 'auto' }} onSubmit={(e) => void save(e)}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>Edit material &amp; visibility</h2>
          <button type="button" className="snez-icon-btn" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <div className="snez-form-stack">
          <div className="snez-field">
            <label>Title</label>
            <input className="snez-input" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="snez-field">
            <label>Subject</label>
            <input className="snez-input" required value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className="snez-field">
            <label>Status</label>
            <select
              className="snez-input"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          <div className="snez-field">
            <label>Visibility assignments</label>
            <div style={{ display: 'grid', gap: 6 }}>
              {visibility.map((v, idx) => (
                <div
                  key={`${v.branch}-${v.semester}-${v.chapter_no}-${idx}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: 10,
                    background: 'var(--bg)',
                    fontSize: 12,
                  }}>
                  <span>
                    {v.branch} · Sem {v.semester} · Ch {v.chapter_no ?? '—'}
                  </span>
                  <button
                    type="button"
                    disabled={visibility.length === 1}
                    onClick={() => setVisibility(visibility.filter((_, i) => i !== idx))}
                    style={{ border: 0, background: 'transparent', color: 'var(--red)', fontWeight: 700 }}>
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              <select
                className="snez-input"
                style={{ flex: 2, minWidth: 140 }}
                value={branch}
                onChange={(e) => setBranch(e.target.value as (typeof branches)[number])}>
                {branches.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
              <select
                className="snez-input"
                style={{ flex: 1, minWidth: 80 }}
                value={semester}
                onChange={(e) => setSemester(e.target.value)}>
                {semesters.map((s) => (
                  <option key={s} value={s}>
                    Sem {s}
                  </option>
                ))}
              </select>
              <select
                className="snez-input"
                style={{ flex: 1, minWidth: 75 }}
                value={chapter}
                onChange={(e) => setChapter(Number(e.target.value) as StudyMaterialChapter)}>
                {studyMaterialChapters.map((c) => (
                  <option key={c} value={c}>
                    Ch {c}
                  </option>
                ))}
              </select>
              <button type="button" className="snez-btn-secondary" onClick={addAssignment}>
                Add
              </button>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 22 }}>
          <button type="button" className="snez-btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className="snez-btn-primary">
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

type QueuedPdf = { key: string; file: File; title: string; chapter: StudyMaterialChapter };

function AdminUpload({ onNotice }: { onNotice: (m: string) => void }) {
  const { session } = useAuth();
  const [files, setFiles] = useState<QueuedPdf[]>([]);
  const [branchesSelected, setBranchesSelected] = useState<string[]>(['Computer Science']);
  const [semestersSelected, setSemestersSelected] = useState<string[]>(['1']);
  const [subject, setSubject] = useState('');
  const [newSubjectMode, setNewSubjectMode] = useState(false);
  const [subjectRows, setSubjectRows] = useState<StudyMaterialSubjectRecord[]>([]);
  const [category, setCategory] = useState<StudyMaterialType>('notes');
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetchAdminStudyMaterialSubjects()
      .then(setSubjectRows)
      .catch(() => {
        // Ignore subject prefetch failure
      });
  }, []);

  const availableSubjects = useMemo(() => {
    const sets = branchesSelected.flatMap((b) =>
      semestersSelected.map(
        (s) =>
          new Set(
            subjectRows
              .filter((r) => r.visibility.some((v) => v.branch === b && v.semester === s))
              .map((r) => r.subject),
          ),
      ),
    );
    if (!sets.length) return [];
    return Array.from(sets[0] ?? [])
      .filter((item) => sets.every((set) => set.has(item)))
      .sort((a, b) => a.localeCompare(b));
  }, [branchesSelected, semestersSelected, subjectRows]);

  const addFiles = (list: FileList | null) => {
    const incoming = Array.from(list ?? []).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
    );
    if (incoming.some((f) => f.size > 100 * 1024 * 1024)) {
      onNotice('Each PDF must be 100 MB or smaller.');
      return;
    }
    setFiles((curr) => [
      ...curr,
      ...incoming.map((file) => ({
        key: `${file.name}-${file.size}-${crypto.randomUUID()}`,
        file,
        title: file.name.replace(/\.pdf$/i, ''),
        chapter: 1 as StudyMaterialChapter,
      })),
    ]);
  };

  const toggleBranch = (b: string) => {
    setBranchesSelected((curr) => (curr.includes(b) ? curr.filter((x) => x !== b) : [...curr, b]));
    setSubject('');
  };

  const toggleSemester = (s: string) => {
    setSemestersSelected((curr) => (curr.includes(s) ? curr.filter((x) => x !== s) : [...curr, s]));
    setSubject('');
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const userId = session?.user.id;
    if (!userId || busy) return;
    if (!files.length || !branchesSelected.length || !semestersSelected.length || !subject.trim()) {
      onNotice('Select PDFs, a subject, at least one branch, and one semester.');
      return;
    }

    setBusy(true);
    const uploadedPaths: string[] = [];
    try {
      for (const item of files) {
        const safeName =
          item.file.name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '') || 'material.pdf';
        const path = `${userId}/${Date.now().toString(36)}-${crypto.randomUUID()}-${safeName}`;
        const { data, error } = await supabase.storage
          .from(STUDY_MATERIALS_BUCKET)
          .upload(path, item.file, { cacheControl: '3600', contentType: 'application/pdf', upsert: false });
        if (error) throw error;
        uploadedPaths.push(data.path);
      }

      const rowsToInsert = files.map((item, idx) => {
        const visibility = branchesSelected.flatMap((b) =>
          semestersSelected.map((s) => ({ branch: b, semester: s, chapter_no: item.chapter })),
        );
        return {
          title: item.title.trim(),
          description: null,
          branch: visibility[0].branch,
          semester: visibility[0].semester,
          subject: subject.trim(),
          chapter_no: item.chapter,
          visibility,
          material_type: category,
          status,
          file_path: uploadedPaths[idx],
          uploaded_by: userId,
        };
      });

      const { error: insertError } = await supabase.from('study_materials').insert(rowsToInsert);
      if (insertError) throw insertError;

      setFiles([]);
      onNotice(`Uploaded ${uploadedPaths.length} PDF${uploadedPaths.length === 1 ? '' : 's'} successfully.`);
    } catch (err) {
      for (const p of uploadedPaths.reverse()) {
        await supabase.storage.from(STUDY_MATERIALS_BUCKET).remove([p]);
      }
      onNotice(getFriendlyErrorMessage(err, 'upload', 'Could not upload PDFs'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="snez-card" style={{ padding: 22 }} onSubmit={(e) => void submit(e)}>
      <h2 style={{ margin: '0 0 6px', fontSize: 19, fontWeight: 800 }}>Upload study PDFs</h2>
      <p style={{ margin: '0 0 18px', fontSize: 12.5, color: 'var(--muted)' }}>
        Add one or more PDFs and assign each file to its chapter, branch, and semester.
      </p>

      <label
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          border: '2px dashed var(--accent-border)',
          borderRadius: 18,
          background: 'var(--accent-light)',
          padding: '28px 16px',
          cursor: 'pointer',
          textAlign: 'center',
        }}>
        <input
          type="file"
          accept="application/pdf,.pdf"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => {
            addFiles(e.target.files);
            e.currentTarget.value = '';
          }}
        />
        <UploadCloud size={28} color="var(--accent)" />
        <strong style={{ fontSize: 14, color: 'var(--ink)' }}>Tap or drop PDF files here</strong>
        <span style={{ fontSize: 12, color: 'var(--muted)' }}>PDF only · Up to 100 MB per file</span>
      </label>

      {files.length > 0 && (
        <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
          {files.map((item) => (
            <div
              key={item.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: 10,
                borderRadius: 14,
                border: '1px solid var(--line)',
                background: 'var(--bg)',
              }}>
              <span className="snez-pdf-badge" style={{ width: 42, height: 42 }}>
                PDF
              </span>
              <input
                className="snez-input"
                style={{ minHeight: 38, flex: 1 }}
                value={item.title}
                onChange={(e) =>
                  setFiles((curr) =>
                    curr.map((r) => (r.key === item.key ? { ...r, title: e.target.value } : r)),
                  )
                }
              />
              <select
                className="snez-input"
                style={{ minHeight: 38, width: 92 }}
                value={item.chapter}
                onChange={(e) =>
                  setFiles((curr) =>
                    curr.map((r) =>
                      r.key === item.key
                        ? { ...r, chapter: Number(e.target.value) as StudyMaterialChapter }
                        : r,
                    ),
                  )
                }>
                {studyMaterialChapters.map((ch) => (
                  <option key={ch} value={ch}>
                    Ch {ch}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="snez-icon-btn"
                onClick={() => setFiles((curr) => curr.filter((r) => r.key !== item.key))}>
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="snez-form-stack" style={{ marginTop: 20 }}>
        <div className="snez-field">
          <label>Branches</label>
          <div className="snez-chips-row" style={{ flexWrap: 'wrap' }}>
            {branches.map((b) => (
              <button
                key={b}
                type="button"
                className={`snez-chip ${branchesSelected.includes(b) ? 'active' : ''}`}
                onClick={() => toggleBranch(b)}>
                {b}
              </button>
            ))}
          </div>
        </div>

        <div className="snez-field">
          <label>Semesters</label>
          <div className="snez-chips-row" style={{ flexWrap: 'wrap' }}>
            {semesters.map((s) => (
              <button
                key={s}
                type="button"
                className={`snez-chip ${semestersSelected.includes(s) ? 'active' : ''}`}
                onClick={() => toggleSemester(s)}>
                Sem {s}
              </button>
            ))}
          </div>
        </div>

        <div className="snez-field">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label>Subject</label>
            <button
              type="button"
              onClick={() => {
                setNewSubjectMode((v) => !v);
                setSubject('');
              }}
              style={{ border: 0, background: 'transparent', color: 'var(--accent)', fontSize: 12, fontWeight: 800 }}>
              {newSubjectMode ? 'Choose existing' : '+ Add New Subject'}
            </button>
          </div>
          {newSubjectMode ? (
            <input
              className="snez-input"
              placeholder="e.g. Compiler Design"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          ) : (
            <select className="snez-input" value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">Select a saved subject</option>
              {availableSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <div className="snez-field">
            <label>Material Type</label>
            <select
              className="snez-input"
              value={category}
              onChange={(e) => setCategory(e.target.value as StudyMaterialType)}>
              {Object.entries(materialTypeLabels).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="snez-field">
            <label>Publishing</label>
            <select
              className="snez-input"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}>
              <option value="published">Publish Now</option>
              <option value="draft">Save as Draft</option>
            </select>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={busy || !files.length}
        className="snez-btn-primary"
        style={{ width: '100%', marginTop: 22 }}>
        {busy ? <span className="snez-spinner" /> : `Upload ${files.length || ''} PDF${files.length === 1 ? '' : 's'}`}
      </button>
    </form>
  );
}

function AdminNotifications({ onNotice }: { onNotice: (m: string) => void }) {
  const [rows, setRows] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<NotificationCategory>('general');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('notifications')
      .select('id,title,message,category,created_by,status,created_at,updated_at,sent_at')
      .order('created_at', { ascending: false });
    if (error) onNotice(getFriendlyErrorMessage(error, 'loading'));
    else setRows((data ?? []) as NotificationRecord[]);
    setLoading(false);
  }, [onNotice]);

  useEffect(() => {
    void load();
  }, [load]);

  const createDraft = async (sendNow: boolean) => {
    if (!title.trim() || !message.trim()) {
      onNotice('Enter both a title and a message.');
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase
        .from('notifications')
        .insert({ title: title.trim(), message: message.trim(), category, status: 'draft' })
        .select('id')
        .single();
      if (error) throw error;

      if (sendNow && data?.id) {
        const { data: assigned, error: assignErr } = await supabase.functions.invoke(
          'assign-all-profile-recipients',
          { body: { notificationId: data.id } },
        );
        if (assignErr) throw assignErr;
        await supabase
          .from('notifications')
          .update({ status: 'sent' })
          .eq('id', data.id)
          .eq('status', 'draft');
        await supabase.functions.invoke('send-notification-push', {
          body: { notificationId: data.id },
        });
        onNotice(`Sent to ${assigned?.recipientCount ?? 0} profiles.`);
      } else {
        onNotice('Draft saved.');
      }
      setTitle('');
      setMessage('');
      await load();
    } catch (err) {
      onNotice(getFriendlyErrorMessage(err, 'save'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="snez-card" style={{ padding: 20 }}>
        <h2 style={{ margin: '0 0 14px', fontSize: 18, fontWeight: 800 }}>Create announcement</h2>
        <div className="snez-form-stack">
          <input
            className="snez-input"
            placeholder="Headline"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            className="snez-input"
            rows={4}
            style={{ paddingTop: 12, minHeight: 96 }}
            placeholder="Write your announcement..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <select
            className="snez-input"
            value={category}
            onChange={(e) => setCategory(e.target.value as NotificationCategory)}>
            <option value="general">General</option>
            <option value="event">Event</option>
            <option value="academic">Academic</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={busy}
            className="snez-btn-secondary"
            onClick={() => void createDraft(false)}>
            Save Draft
          </button>
          <button
            type="button"
            disabled={busy}
            className="snez-btn-primary"
            onClick={() => {
              if (window.confirm('Send this announcement to all SNEZ profiles?')) {
                void createDraft(true);
              }
            }}>
            <Send size={15} /> Save &amp; Send to All
          </button>
        </div>
      </div>

      <div className="snez-card" style={{ padding: 20 }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 800 }}>
          Delivery history ({rows.length})
        </h3>
        {loading ? (
          <span className="snez-spinner" />
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {rows.map((r) => (
              <div
                key={r.id}
                style={{
                  padding: 13,
                  borderRadius: 13,
                  border: '1px solid var(--line)',
                  background: 'var(--bg)',
                }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                  <span style={{ fontWeight: 800, color: 'var(--accent)', textTransform: 'uppercase' }}>
                    {r.status} · {r.category}
                  </span>
                  <span style={{ color: 'var(--muted)' }}>
                    {new Date(r.created_at).toLocaleDateString()}
                  </span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, marginTop: 6 }}>{r.title}</div>
                <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 4 }}>{r.message}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function AdminFeedback({ onNotice }: { onNotice: (m: string) => void }) {
  const [rows, setRows] = useState<FeedbackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [responses, setResponses] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await fetchFeedback());
    } catch (err) {
      onNotice(getFriendlyErrorMessage(err, 'loading'));
    } finally {
      setLoading(false);
    }
  }, [onNotice]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (row: FeedbackRecord, nextStatus: FeedbackStatus) => {
    try {
      const adminResponse = responses[row.id] ?? row.admin_response ?? '';
      await updateFeedbackAsAdmin({ id: row.id, status: nextStatus, adminResponse });
      setRows((curr) =>
        curr.map((item) =>
          item.id === row.id ? { ...item, status: nextStatus, admin_response: adminResponse } : item,
        ),
      );
      onNotice('Suggestion updated.');
    } catch (err) {
      onNotice(getFriendlyErrorMessage(err, 'save'));
    }
  };

  const remove = async (row: FeedbackRecord) => {
    if (!window.confirm(`Delete "${row.title}"?`)) return;
    try {
      await deleteFeedbackAsAdmin(row.id);
      setRows((curr) => curr.filter((item) => item.id !== row.id));
      onNotice('Suggestion deleted.');
    } catch (err) {
      onNotice(getFriendlyErrorMessage(err, 'delete'));
    }
  };

  if (loading) {
    return (
      <div className="snez-empty-box">
        <span className="snez-spinner" />
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {rows.map((row) => (
        <article key={row.id} className="snez-card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent)' }}>
              {row.category.replaceAll('_', ' ')}
            </span>
            <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--amber)' }}>
              ▲ {row.vote_count}
            </span>
          </div>
          <h3 style={{ margin: '8px 0 4px', fontSize: 16, fontWeight: 800 }}>{row.title}</h3>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>{row.description}</p>

          <div className="snez-form-stack" style={{ marginTop: 14 }}>
            <select
              className="snez-input"
              value={row.status}
              onChange={(e) => void save(row, e.target.value as FeedbackStatus)}>
              {feedbackStatuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <textarea
              className="snez-input"
              rows={2}
              style={{ paddingTop: 10 }}
              placeholder="Optional response to student"
              value={responses[row.id] ?? row.admin_response ?? ''}
              onChange={(e) => setResponses((prev) => ({ ...prev, [row.id]: e.target.value }))}
            />
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            <button
              type="button"
              className="snez-btn-primary"
              style={{ minHeight: 38, fontSize: 12 }}
              onClick={() => void save(row, row.status)}>
              <CheckCircle2 size={14} /> Save response
            </button>
            <button
              type="button"
              className="snez-chip"
              style={{ color: 'var(--red)' }}
              onClick={() => void remove(row)}>
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

function AdminCanteens({ onNotice }: { onNotice: (m: string) => void }) {
  const [canteens, setCanteens] = useState<CampusCanteen[]>([]);
  const [owners, setOwners] = useState<CanteenOwnerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Create Canteen form
  const [canteenName, setCanteenName] = useState('');
  const [canteenDesc, setCanteenDesc] = useState('');
  const [canteenPrep, setCanteenPrep] = useState('15–20 min');
  const [canteenImageUrl, setCanteenImageUrl] = useState('');
  const [canteenImageFile, setCanteenImageFile] = useState<File | null>(null);
  const [creatingCanteen, setCreatingCanteen] = useState(false);

  // Create Owner form
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [ownerCanteenId, setOwnerCanteenId] = useState('');
  const [creatingOwner, setCreatingOwner] = useState(false);
  const [busyOwnerId, setBusyOwnerId] = useState('');
  const [busyCanteenId, setBusyCanteenId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [canteenList, ownerList] = await Promise.all([
        fetchAllCanteensAdmin(),
        fetchCanteenOwnersAdmin(),
      ]);
      setCanteens(canteenList);
      setOwners(ownerList);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err, 'loading', 'Could not load canteens & owners.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateCanteen = async (e: FormEvent) => {
    e.preventDefault();
    if (creatingCanteen) return;
    setErrorMsg('');
    if (canteenName.trim().length < 2) {
      setErrorMsg('Enter a canteen name (at least 2 characters).');
      return;
    }

    setCreatingCanteen(true);
    try {
      let created = await createCanteenAsAdmin({
        name: canteenName,
        description: canteenDesc,
        imageUrl: canteenImageUrl,
        preparationTime: canteenPrep,
        isOpen: true,
      });

      if (canteenImageFile) {
        const uploadedUrl = await uploadCanteenImage(created.id, canteenImageFile);
        created = await updateCanteenDetails(created.id, { imageUrl: uploadedUrl });
      }

      setCanteens((curr) => [...curr, created]);
      setCanteenName('');
      setCanteenDesc('');
      setCanteenPrep('15–20 min');
      setCanteenImageUrl('');
      setCanteenImageFile(null);
      onNotice(`Canteen "${created.name}" created.`);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err, 'save', 'Could not create canteen.'));
    } finally {
      setCreatingCanteen(false);
    }
  };

  const handleCreateOwner = async (e: FormEvent) => {
    e.preventDefault();
    if (creatingOwner) return;
    setErrorMsg('');

    if (ownerName.trim().length < 2) {
      setErrorMsg('Enter the owner full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail.trim())) {
      setErrorMsg('Enter a valid owner email address.');
      return;
    }
    if (ownerPassword.length < 8) {
      setErrorMsg('Owner password must be at least 8 characters.');
      return;
    }

    setCreatingOwner(true);
    try {
      const created = await createCanteenOwnerAsAdmin({
        fullName: ownerName.trim(),
        email: ownerEmail.trim().toLowerCase(),
        password: ownerPassword,
        canteenId: ownerCanteenId || null,
      });
      await load();
      setOwnerName('');
      setOwnerEmail('');
      setOwnerPassword('');
      setOwnerCanteenId('');
      onNotice(`Created owner account for ${created.fullName} (${created.email}).`);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err, 'save', 'Could not create owner account.'));
    } finally {
      setCreatingOwner(false);
    }
  };

  const handleAssignCanteen = async (ownerUserId: string, nextCanteenId: string) => {
    setBusyOwnerId(ownerUserId);
    setErrorMsg('');
    try {
      await assignCanteenToOwnerAsAdmin(ownerUserId, nextCanteenId || null);
      await load();
      onNotice('Updated canteen owner assignment.');
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err, 'save', 'Could not assign canteen.'));
    } finally {
      setBusyOwnerId('');
    }
  };

  const handleToggleOwnerActive = async (owner: CanteenOwnerRecord) => {
    setBusyOwnerId(owner.userId);
    setErrorMsg('');
    try {
      const updated = await setCanteenOwnerActiveAsAdmin(owner.userId, !owner.isActive);
      setOwners((curr) => curr.map((o) => (o.userId === updated.userId ? updated : o)));
      onNotice(
        updated.isActive
          ? `Activated owner ${updated.fullName}.`
          : `Deactivated owner ${updated.fullName}.`,
      );
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err, 'save', 'Could not update owner status.'));
    } finally {
      setBusyOwnerId('');
    }
  };

  const handleToggleCanteenActive = async (canteen: CampusCanteen) => {
    setBusyCanteenId(canteen.id);
    setErrorMsg('');
    try {
      const updated = await updateCanteenDetails(canteen.id, { isActive: !canteen.isActive });
      setCanteens((curr) => curr.map((c) => (c.id === updated.id ? updated : c)));
      onNotice(
        updated.isActive
          ? `"${updated.name}" is now active on Campus Eats.`
          : `"${updated.name}" hidden from Campus Eats.`,
      );
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err, 'save', 'Could not update canteen status.'));
    } finally {
      setBusyCanteenId('');
    }
  };

  if (loading) {
    return (
      <div className="snez-empty-box">
        <span className="snez-spinner" />
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      {errorMsg && <div className="snez-error-msg">{errorMsg}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
        {/* Create Canteen */}
        <form className="snez-card" style={{ padding: 20 }} onSubmit={(e) => void handleCreateCanteen(e)}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Store size={18} color="var(--accent)" />
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Create Canteen</h3>
          </div>
          <div className="snez-form-stack" style={{ gap: 12 }}>
            <div className="snez-field">
              <label htmlFor="admin-canteen-name">Canteen Name</label>
              <input
                id="admin-canteen-name"
                type="text"
                className="snez-input"
                placeholder="e.g. North Block Cafe"
                value={canteenName}
                onChange={(e) => setCanteenName(e.target.value)}
              />
            </div>
            <div className="snez-field">
              <label htmlFor="admin-canteen-desc">Description</label>
              <input
                id="admin-canteen-desc"
                type="text"
                className="snez-input"
                placeholder="Hot snacks, sandwiches & coffee"
                value={canteenDesc}
                onChange={(e) => setCanteenDesc(e.target.value)}
              />
            </div>
            <div className="snez-field">
              <label htmlFor="admin-canteen-prep">Default Prep Time</label>
              <input
                id="admin-canteen-prep"
                type="text"
                className="snez-input"
                placeholder="15–20 min"
                value={canteenPrep}
                onChange={(e) => setCanteenPrep(e.target.value)}
              />
            </div>
            <div className="snez-field">
              <label htmlFor="admin-canteen-img-url">Banner Image URL (or upload below)</label>
              <input
                id="admin-canteen-img-url"
                type="url"
                className="snez-input"
                placeholder="https://..."
                value={canteenImageUrl}
                onChange={(e) => setCanteenImageUrl(e.target.value)}
              />
            </div>
            <div className="snez-field">
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setCanteenImageFile(e.target.files?.[0] ?? null)}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={creatingCanteen}
            className="snez-btn-primary"
            style={{ width: '100%', marginTop: 16 }}>
            {creatingCanteen ? <span className="snez-spinner" /> : 'Create Canteen'}
          </button>
        </form>

        {/* Create Owner Account */}
        <form className="snez-card" style={{ padding: 20 }} onSubmit={(e) => void handleCreateOwner(e)}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <UserPlus size={18} color="var(--accent)" />
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Create Canteen Owner</h3>
          </div>
          <div className="snez-form-stack" style={{ gap: 12 }}>
            <div className="snez-field">
              <label htmlFor="admin-owner-name">Owner Full Name</label>
              <input
                id="admin-owner-name"
                type="text"
                className="snez-input"
                placeholder="e.g. Rajesh Verma"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
              />
            </div>
            <div className="snez-field">
              <label htmlFor="admin-owner-email">Owner Login Email</label>
              <input
                id="admin-owner-email"
                type="email"
                className="snez-input"
                placeholder="owner@college.edu"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
              />
            </div>
            <div className="snez-field">
              <label htmlFor="admin-owner-pass">Temporary Password (8+ chars)</label>
              <input
                id="admin-owner-pass"
                type="password"
                className="snez-input"
                placeholder="Min 8 characters"
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
              />
            </div>
            <div className="snez-field">
              <label htmlFor="admin-owner-canteen">Assign to Canteen</label>
              <select
                id="admin-owner-canteen"
                className="snez-input"
                value={ownerCanteenId}
                onChange={(e) => setOwnerCanteenId(e.target.value)}>
                <option value="">Unassigned (assign later)</option>
                {canteens.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={creatingOwner}
            className="snez-btn-primary"
            style={{ width: '100%', marginTop: 16 }}>
            {creatingOwner ? <span className="snez-spinner" /> : 'Create Owner Account'}
          </button>
        </form>
      </div>

      {/* Existing Owners */}
      <div>
        <div className="snez-section-head">
          <h3 className="snez-section-title">Canteen Owners ({owners.length})</h3>
          <button type="button" className="snez-icon-btn" onClick={() => void load()} aria-label="Refresh">
            <RefreshCw size={16} />
          </button>
        </div>

        {owners.length === 0 ? (
          <div className="snez-empty-box">
            <p className="snez-empty-desc">No canteen owners created yet.</p>
          </div>
        ) : (
          <div className="snez-materials-list">
            {owners.map((owner) => (
              <div key={owner.userId} className="snez-card" style={{ padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--ink)' }}>
                      {owner.fullName}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{owner.email}</div>
                  </div>
                  <span
                    style={{
                      borderRadius: 999,
                      padding: '4px 10px',
                      fontSize: 11,
                      fontWeight: 800,
                      background: owner.isActive ? 'var(--green-light)' : 'var(--red-light)',
                      color: owner.isActive ? 'var(--green)' : 'var(--red)',
                    }}>
                    {owner.isActive ? 'Active' : 'Deactivated'}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                  <select
                    className="snez-input"
                    style={{ flex: 1, minHeight: 40, minWidth: 160 }}
                    disabled={busyOwnerId === owner.userId}
                    value={owner.canteenId ?? ''}
                    onChange={(e) => void handleAssignCanteen(owner.userId, e.target.value)}>
                    <option value="">Unassigned</option>
                    {canteens.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={busyOwnerId === owner.userId}
                    className="snez-chip"
                    style={{ color: owner.isActive ? 'var(--red)' : 'var(--green)' }}
                    onClick={() => void handleToggleOwnerActive(owner)}>
                    {owner.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Existing Canteens */}
      <div>
        <div className="snez-section-head">
          <h3 className="snez-section-title">All Canteens ({canteens.length})</h3>
        </div>
        <div className="snez-materials-list">
          {canteens.map((c) => {
            const assignedOwner = owners.find((o) => o.canteenId === c.id || o.userId === c.ownerId);
            return (
              <div key={c.id} className="snez-card" style={{ padding: 15 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  {c.imageUrl ? (
                    <img
                      src={c.imageUrl}
                      alt={c.name}
                      style={{ width: 52, height: 52, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 12,
                        background: 'var(--accent-light)',
                        color: 'var(--accent)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}>
                      <Store size={22} />
                    </div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--ink)' }}>{c.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                      {c.isOpen ? 'Open' : 'Closed'} · {c.preparationTime} ·{' '}
                      {assignedOwner ? `Owner: ${assignedOwner.fullName}` : 'No owner assigned'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyCanteenId === c.id}
                    className="snez-chip"
                    style={{ color: c.isActive ? 'var(--red)' : 'var(--green)' }}
                    onClick={() => void handleToggleCanteenActive(c)}>
                    {c.isActive ? 'Disable' : 'Enable'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
