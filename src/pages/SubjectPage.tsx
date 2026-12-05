import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  FileText,
  History,
  LayoutGrid,
  Search,
  Star,
  WifiOff,
  X,
} from 'lucide-react';

import {
  branches,
  materialCategories,
  normalizeBranch,
  semesters,
  type Branch,
  type MaterialCategory,
  type Semester,
} from '@/data/notes';
import {
  fetchPublishedStudyMaterials,
  materialTypeLabels,
  openStudyMaterialPdfInNewTab,
  studyMaterialChapters,
  type StudyMaterialChapter,
  type StudyMaterialRecord,
} from '@/data/study-materials';
import { getFriendlyErrorMessage } from '@/lib/error-handler';

const chapterFilters: Array<StudyMaterialChapter | null> = [null, ...studyMaterialChapters];

function CategoryIcon({ category }: { category: MaterialCategory }) {
  switch (category) {
    case 'All Materials':
      return <LayoutGrid size={15} />;
    case 'Notes':
      return <FileText size={15} />;
    case 'Previous Year Questions':
      return <History size={15} />;
    case 'Important Questions':
      return <Star size={15} />;
    case 'Study Material':
      return <BookOpen size={15} />;
  }
}

export function SubjectPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const subjectName = searchParams.get('name')?.trim() ?? '';
  const rawBranch = normalizeBranch(searchParams.get('branch')?.trim() ?? '');
  const branch = (branches as readonly string[]).includes(rawBranch) ? (rawBranch as Branch) : null;
  const rawSemester = searchParams.get('semester')?.trim() ?? '';
  const semester = (semesters as readonly string[]).includes(rawSemester)
    ? (rawSemester as Semester)
    : null;
  const rawCategory = searchParams.get('category')?.trim() ?? '';
  const initialCategory: MaterialCategory = (materialCategories as readonly string[]).includes(
    rawCategory,
  )
    ? (rawCategory as MaterialCategory)
    : 'All Materials';

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<MaterialCategory>(initialCategory);
  const [chapterFilter, setChapterFilter] = useState<StudyMaterialChapter | null>(null);
  const [materials, setMaterials] = useState<Omit<StudyMaterialRecord, 'status'>[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);

  const load = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setMaterials(await fetchPublishedStudyMaterials());
    } catch (error) {
      setLoadError(
        getFriendlyErrorMessage(error, 'loading', 'Could not load published study materials'),
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const subjectMaterials = useMemo(() => {
    const query = search.trim().toLowerCase();
    return materials.filter((mat) => {
      const matchesSubject = mat.subject === subjectName;
      const visibleAssignments = mat.visibility.filter(
        (a) => (!branch || a.branch === branch) && (!semester || a.semester === semester),
      );
      if (visibleAssignments.length === 0) return false;

      const matchesCategory =
        category === 'All Materials' || materialTypeLabels[mat.material_type] === category;
      const matchesChapter =
        chapterFilter === null || visibleAssignments.some((a) => a.chapter_no === chapterFilter);
      const matchesSearch = !query || mat.title.toLowerCase().includes(query);

      return matchesSubject && matchesCategory && matchesChapter && matchesSearch;
    });
  }, [branch, category, chapterFilter, materials, search, semester, subjectName]);

  const missingParams = !subjectName || !branch || !semester;

  const handleOpenPdf = async (mat: Omit<StudyMaterialRecord, 'status'>) => {
    if (openingId) return;
    setOpeningId(mat.id);
    setOpenError(null);
    try {
      await openStudyMaterialPdfInNewTab(mat.file_path);
    } catch (error) {
      setOpenError(getFriendlyErrorMessage(error, 'loading', 'Could not open this PDF document'));
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <div>
      <div className="snez-page-header">
        <button
          type="button"
          className="snez-back-btn"
          aria-label="Go back"
          onClick={() => navigate(-1)}>
          <ArrowLeft size={19} />
        </button>
        <div style={{ flex: 1 }}>
          <h1 className="snez-page-title">{subjectName || 'Subject'}</h1>
          <p className="snez-page-subtitle">
            {branch && semester ? `${branch} · Semester ${semester}` : 'Academic resources'}
          </p>
        </div>
      </div>

      {missingParams ? (
        <div className="snez-empty-box">
          <div className="snez-empty-icon">
            <BookOpen size={22} />
          </div>
          <h3 className="snez-empty-title">Subject details missing</h3>
          <p className="snez-empty-desc">
            Select a subject from Notes to browse its chapters and PDFs.
          </p>
          <button
            type="button"
            className="snez-btn-primary"
            style={{ marginTop: 18 }}
            onClick={() => navigate('/notes')}>
            Go to Notes
          </button>
        </div>
      ) : (
        <>
          <div className="snez-searchbar">
            <Search size={18} color="var(--muted)" />
            <input
              type="text"
              aria-label="Search files in subject"
              placeholder={`Search in ${subjectName}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="snez-clear-btn"
                aria-label="Clear search"
                onClick={() => setSearch('')}>
                <X size={17} />
              </button>
            )}
          </div>

          <section className="snez-section" style={{ marginTop: 20 }}>
            <div className="snez-chips-row">
              {chapterFilters.map((ch) => {
                const active = chapterFilter === ch;
                return (
                  <button
                    key={ch ?? 'all'}
                    type="button"
                    className={`snez-chip ${active ? 'active' : ''}`}
                    onClick={() => setChapterFilter(ch)}>
                    {ch === null ? 'All Chapters' : `Chapter ${ch}`}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="snez-section" style={{ marginTop: 14 }}>
            <div className="snez-chips-row">
              {materialCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`snez-chip ${category === cat ? 'active' : ''}`}
                  onClick={() => setCategory(cat)}>
                  <CategoryIcon category={cat} />
                  <span>{cat}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="snez-section">
            {isLoading ? (
              <div className="snez-empty-box">
                <div className="snez-empty-icon">
                  <span className="snez-spinner" />
                </div>
                <h3 className="snez-empty-title">Loading materials...</h3>
              </div>
            ) : loadError ? (
              <div className="snez-empty-box">
                <div className="snez-empty-icon">
                  <WifiOff size={22} />
                </div>
                <h3 className="snez-empty-title">Could not load materials</h3>
                <p className="snez-empty-desc">{loadError}</p>
                <button
                  type="button"
                  className="snez-btn-primary"
                  style={{ marginTop: 18 }}
                  onClick={() => void load()}>
                  Try again
                </button>
              </div>
            ) : subjectMaterials.length > 0 ? (
              <>
                {openError && (
                  <div className="snez-error-msg" style={{ marginBottom: 14 }}>
                    {openError}
                  </div>
                )}
                <div className="snez-materials-list">
                {subjectMaterials.map((mat) => {
                  const assignment = mat.visibility.find(
                    (a) => a.branch === branch && a.semester === semester,
                  );
                  const chapterText = assignment?.chapter_no
                    ? `Chapter ${assignment.chapter_no}`
                    : 'General';
                  const uploadDate = new Date(mat.created_at);
                  const dateLabel = Number.isNaN(uploadDate.getTime())
                    ? 'Date unavailable'
                    : `Uploaded ${uploadDate.toLocaleDateString()}`;
                  const isOpening = openingId === mat.id;

                  return (
                    <button
                      key={mat.id}
                      type="button"
                      disabled={openingId !== null}
                      className="snez-material-row"
                      onClick={() => void handleOpenPdf(mat)}>
                      <div className="snez-pdf-badge">
                        <FileText size={20} />
                        <span>PDF</span>
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 800,
                            color: 'var(--ink)',
                            lineHeight: 1.35,
                          }}>
                          {mat.title}
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            color: 'var(--muted)',
                            marginTop: 4,
                          }}>
                          {materialTypeLabels[mat.material_type]} · {chapterText}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            color: 'var(--muted)',
                            marginTop: 4,
                          }}>
                          {dateLabel}
                        </div>
                      </div>
                      {isOpening ? (
                        <span className="snez-spinner" style={{ width: 18, height: 18 }} />
                      ) : (
                        <ExternalLink size={17} color="var(--accent)" />
                      )}
                    </button>
                  );
                })}
                </div>
              </>
            ) : (
              <div className="snez-empty-box">
                <div className="snez-empty-icon">
                  <FileText size={22} />
                </div>
                <h3 className="snez-empty-title">No materials match</h3>
                <p className="snez-empty-desc">
                  Try clearing your search, chapter, or category filter.
                </p>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
