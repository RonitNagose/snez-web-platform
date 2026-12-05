import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  GraduationCap,
  History,
  LayoutGrid,
  Lightbulb,
  Search,
  Star,
  WifiOff,
  X,
} from 'lucide-react';

import {
  branches,
  materialCategories,
  semesters,
  type Branch,
  type MaterialCategory,
  type Semester,
} from '@/data/notes';
import {
  fetchPublishedStudyMaterials,
  materialTypeLabels,
  type StudyMaterialRecord,
} from '@/data/study-materials';
import { getFriendlyErrorMessage } from '@/lib/error-handler';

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

export function NotesPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [branch, setBranch] = useState<Branch>('Computer Science');
  const [semester, setSemester] = useState<Semester>('1');
  const [category, setCategory] = useState<MaterialCategory>('All Materials');
  const [materials, setMaterials] = useState<Omit<StudyMaterialRecord, 'status'>[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [branchOpen, setBranchOpen] = useState(false);
  const [semesterOpen, setSemesterOpen] = useState(false);

  const load = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setMaterials(await fetchPublishedStudyMaterials());
    } catch (error) {
      setLoadError(getFriendlyErrorMessage(error, 'loading', 'Could not load published study materials'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filteredSubjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    const counts = new Map<string, number>();

    materials
      .filter((mat) => {
        const matchesSelection = mat.visibility.some(
          (a) => a.branch === branch && a.semester === semester,
        );
        const matchesCategory =
          category === 'All Materials' || materialTypeLabels[mat.material_type] === category;
        return matchesSelection && matchesCategory;
      })
      .forEach((mat) => {
        counts.set(mat.subject, (counts.get(mat.subject) ?? 0) + 1);
      });

    return Array.from(counts, ([name, resourceCount]) => ({ name, resourceCount }))
      .filter((s) => !query || s.name.toLowerCase().includes(query))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [branch, category, materials, search, semester]);

  const openSubject = (subjectName: string) => {
    const params = new URLSearchParams({
      name: subjectName,
      branch,
      semester,
      category,
    });
    navigate(`/subject?${params.toString()}`);
  };

  return (
    <div>
      <div className="snez-page-header">
        <button
          type="button"
          className="snez-back-btn"
          aria-label="Go back"
          onClick={() => navigate('/')}>
          <ArrowLeft size={19} />
        </button>
        <div style={{ flex: 1 }}>
          <h1 className="snez-page-title">Notes</h1>
          <p className="snez-page-subtitle">Your complete academic library.</p>
        </div>
      </div>

      <div className="snez-searchbar">
        <Search size={18} color="var(--muted)" />
        <input
          type="text"
          aria-label="Search notes, subjects and materials"
          placeholder="Search notes, subjects..."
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

      <section className="snez-section">
        <h2 className="snez-section-title">Academic Selection</h2>
        <div className="snez-selectors-grid">
          <div className="snez-select-card">
            <button
              type="button"
              className="snez-select-pill"
              onClick={() => {
                setBranchOpen((v) => !v);
                setSemesterOpen(false);
              }}>
              <GraduationCap size={18} color="var(--accent)" />
              <div className="snez-select-meta">
                <span className="snez-select-label">Branch</span>
                <span className="snez-select-value">{branch}</span>
              </div>
              <ChevronDown size={17} color="var(--muted)" />
            </button>
            {branchOpen && (
              <div className="snez-dropdown-menu">
                {branches.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`snez-dropdown-item ${branch === item ? 'active' : ''}`}
                    onClick={() => {
                      setBranch(item);
                      setBranchOpen(false);
                    }}>
                    <span>{item}</span>
                    {branch === item && <Check size={15} />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="snez-select-card">
            <button
              type="button"
              className="snez-select-pill"
              onClick={() => {
                setSemesterOpen((v) => !v);
                setBranchOpen(false);
              }}>
              <Calendar size={18} color="var(--accent)" />
              <div className="snez-select-meta">
                <span className="snez-select-label">Semester</span>
                <span className="snez-select-value">Sem {semester}</span>
              </div>
              <ChevronDown size={17} color="var(--muted)" />
            </button>
            {semesterOpen && (
              <div className="snez-dropdown-menu">
                {semesters.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`snez-dropdown-item ${semester === item ? 'active' : ''}`}
                    onClick={() => {
                      setSemester(item);
                      setSemesterOpen(false);
                    }}>
                    <span>Semester {item}</span>
                    {semester === item && <Check size={15} />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="snez-section">
        <div className="snez-section-head">
          <h2 className="snez-section-title">Browse by type</h2>
        </div>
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
            <h3 className="snez-empty-title">Loading published materials...</h3>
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
        ) : (
          <>
            <div className="snez-section-head">
              <div>
                <h2 className="snez-section-title">Subjects</h2>
                <p className="snez-section-sub">
                  {filteredSubjects.length > 0
                    ? `${filteredSubjects.length} subjects in ${branch} – Sem ${semester}`
                    : 'No subjects found for this selection'}
                </p>
              </div>
              <BookOpen size={20} color="var(--accent)" />
            </div>

            {filteredSubjects.length > 0 ? (
              <div className="snez-subjects-grid">
                {filteredSubjects.map((sub) => (
                  <button
                    key={sub.name}
                    type="button"
                    className="snez-subject-card"
                    onClick={() => openSubject(sub.name)}>
                    <div className="snez-subject-top">
                      <span className="snez-subject-icon">
                        <BookOpen size={21} />
                      </span>
                      <span className="snez-subject-count">
                        <FileText size={12} />
                        {sub.resourceCount}
                      </span>
                    </div>
                    <div>
                      <h3 className="snez-subject-name">{sub.name}</h3>
                      <p className="snez-subject-sub">Published study materials</p>
                    </div>
                    <div className="snez-subject-footer">
                      <span>Explore subject</span>
                      <ChevronRight size={16} />
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="snez-empty-box">
                <div className="snez-empty-icon">
                  <BookOpen size={22} />
                </div>
                <h3 className="snez-empty-title">No subjects for this selection</h3>
                <p className="snez-empty-desc">
                  Choose another branch or semester to see published materials.
                </p>
              </div>
            )}
          </>
        )}
      </section>

      <div className="snez-closing-note">
        <span className="snez-closing-mark">
          <Lightbulb size={14} />
        </span>
        <span>Study smart. Your library is always with you.</span>
      </div>
    </div>
  );
}
