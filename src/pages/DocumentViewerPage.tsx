import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileWarning,
  Maximize2,
  Minimize2,
  RefreshCw,
} from 'lucide-react';

import {
  fetchStudyMaterialById,
  getStudyMaterialFileUrl,
} from '@/data/study-materials';
import { getFriendlyErrorMessage } from '@/lib/error-handler';

export function DocumentViewerPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const routeTitle = searchParams.get('title')?.trim() || 'Document Viewer';

  const [title, setTitle] = useState(routeTitle);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  const loadDocument = useCallback(
    async (forceRefresh = false) => {
      if (!id) {
        setError('This document link is missing an id.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const material = await fetchStudyMaterialById(id);
        if (!material) {
          setError('This material could not be found or is no longer available.');
          setLoading(false);
          return;
        }
        setTitle(material.title);
        const signed = await getStudyMaterialFileUrl(material.file_path, { forceRefresh });
        setSignedUrl(signed.url);
      } catch (err) {
        setError(getFriendlyErrorMessage(err, 'loading', 'Could not open this PDF document'));
      } finally {
        setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    void loadDocument(false);
  }, [loadDocument]);

  return (
    <div
      style={
        fullscreen
          ? {
              position: 'fixed',
              inset: 0,
              zIndex: 70,
              background: 'var(--bg)',
              display: 'flex',
              flexDirection: 'column',
              padding: 16,
            }
          : { display: 'flex', flexDirection: 'column', gap: 16 }
      }>
      <div
        className="snez-page-header"
        style={{ marginBottom: 4, flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
          <button
            type="button"
            className="snez-back-btn"
            aria-label="Go back"
            onClick={() => (fullscreen ? setFullscreen(false) : navigate(-1))}>
            <ArrowLeft size={19} />
          </button>
          <div style={{ minWidth: 0 }}>
            <h1
              className="snez-page-title"
              style={{
                fontSize: 'clamp(17px, 2.5vw, 22px)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}>
              {title}
            </h1>
            <p className="snez-page-subtitle">Secure PDF Reader</p>
          </div>
        </div>

        {signedUrl && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="snez-icon-btn"
              title="Refresh link"
              aria-label="Refresh link"
              onClick={() => void loadDocument(true)}>
              <RefreshCw size={17} />
            </button>
            <a
              href={signedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="snez-icon-btn"
              title="Open in new tab"
              aria-label="Open in new tab">
              <ExternalLink size={17} />
            </a>
            <a
              href={signedUrl}
              download={`${title}.pdf`}
              className="snez-icon-btn"
              title="Download PDF"
              aria-label="Download PDF">
              <Download size={17} />
            </a>
            <button
              type="button"
              className="snez-icon-btn"
              title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              onClick={() => setFullscreen((v) => !v)}>
              {fullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="snez-empty-box" style={{ minHeight: 360, justifyContent: 'center' }}>
          <div className="snez-empty-icon">
            <span className="snez-spinner" />
          </div>
          <h3 className="snez-empty-title">Preparing PDF...</h3>
          <p className="snez-empty-desc">Generating a secure link for your study material.</p>
        </div>
      ) : error || !signedUrl ? (
        <div className="snez-empty-box" style={{ minHeight: 360, justifyContent: 'center' }}>
          <div className="snez-empty-icon">
            <FileWarning size={24} />
          </div>
          <h3 className="snez-empty-title">Could not open document</h3>
          <p className="snez-empty-desc">{error ?? 'Document link unavailable.'}</p>
          <button
            type="button"
            className="snez-btn-primary"
            style={{ marginTop: 18 }}
            onClick={() => void loadDocument(true)}>
            Try again
          </button>
        </div>
      ) : (
        <div
          className="snez-card"
          style={{
            overflow: 'hidden',
            borderRadius: 20,
            flex: fullscreen ? 1 : undefined,
            height: fullscreen ? '100%' : 'clamp(520px, 76vh, 880px)',
            background: '#191a27',
          }}>
          <iframe
            title={title}
            src={signedUrl}
            style={{ width: '100%', height: '100%', border: 0 }}
          />
        </div>
      )}
    </div>
  );
}
