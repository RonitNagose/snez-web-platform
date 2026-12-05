import { supabase } from '@/lib/supabase';
import { normalizeBranch } from '@/data/notes';

export type StudyMaterialType =
  | 'notes'
  | 'pyq'
  | 'important_questions'
  | 'study_material';

export type StudyMaterialStatus = 'published' | 'draft';
export const studyMaterialChapters = [1, 2, 3, 4, 5] as const;
export type StudyMaterialChapter = (typeof studyMaterialChapters)[number];
export type StudyMaterialVisibilityAssignment = {
  branch: string;
  semester: string;
  chapter_no: StudyMaterialChapter | null;
};

export type StudyMaterialRecord = {
  id: string;
  title: string;
  description: string | null;
  branch: string;
  semester: string | number;
  subject: string;
  chapter_no: StudyMaterialChapter | null;
  visibility: StudyMaterialVisibilityAssignment[];
  material_type: StudyMaterialType;
  file_path: string;
  status: StudyMaterialStatus;
  created_at: string;
};

export type StudyMaterialSubjectRecord = Pick<
  StudyMaterialRecord,
  'branch' | 'semester' | 'subject' | 'chapter_no' | 'visibility'
>;

export const materialTypeLabels: Record<StudyMaterialType, string> = {
  notes: 'Notes',
  pyq: 'Previous Year Questions',
  important_questions: 'Important Questions',
  study_material: 'Study Material',
};

const publishedMaterialColumns =
  'id,title,description,branch,semester,subject,chapter_no,visibility,material_type,file_path,created_at';
export const STUDY_MATERIALS_BUCKET = 'study-materials';
const SIGNED_URL_EXPIRES_IN_SECONDS = 60 * 60;
const SIGNED_URL_EXPIRY_BUFFER_MS = 2 * 60 * 1000;

type SignedFileUrl = {
  url: string;
  expiresAt: number;
};

const signedUrlCache = new Map<string, SignedFileUrl>();

function normalizeMaterialBranch<T extends {
  branch: string;
  semester: string | number;
  chapter_no: StudyMaterialChapter | null;
  visibility?: StudyMaterialVisibilityAssignment[] | null;
}>(material: T): T & { visibility: StudyMaterialVisibilityAssignment[] } {
  const visibility =
    Array.isArray(material.visibility) && material.visibility.length > 0
      ? material.visibility.map((assignment) => ({
          ...assignment,
          branch: normalizeBranch(assignment.branch),
          semester: String(assignment.semester),
        }))
      : [
          {
            branch: normalizeBranch(material.branch),
            semester: String(material.semester),
            chapter_no: material.chapter_no,
          },
        ];
  return {
    ...material,
    branch: normalizeBranch(material.branch),
    visibility,
  };
}

export function isPdfFilePath(filePath: string) {
  const path = filePath.trim().split('?')[0]?.toLowerCase() ?? '';
  return path.endsWith('.pdf');
}

export function clearStudyMaterialFileUrlCache(filePath?: string) {
  if (filePath) {
    signedUrlCache.delete(filePath);
    return;
  }
  signedUrlCache.clear();
}

export async function fetchPublishedStudyMaterials() {
  const { data, error } = await supabase
    .from('study_materials')
    .select(publishedMaterialColumns)
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .returns<Omit<StudyMaterialRecord, 'status'>[]>();

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(normalizeMaterialBranch);
}

export async function fetchAdminStudyMaterials() {
  const { data, error } = await supabase
    .from('study_materials')
    .select(`${publishedMaterialColumns},status`)
    .order('created_at', { ascending: false })
    .returns<StudyMaterialRecord[]>();

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(normalizeMaterialBranch);
}

export async function fetchAdminStudyMaterialSubjects() {
  const { data, error } = await supabase
    .from('study_materials')
    .select('branch,semester,chapter_no,visibility,subject')
    .returns<StudyMaterialSubjectRecord[]>();

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(normalizeMaterialBranch);
}

export async function fetchStudyMaterialById(id: string): Promise<StudyMaterialRecord | null> {
  const materialId = id.trim();
  if (!materialId) {
    throw new Error('A document id is required.');
  }

  const { data, error } = await supabase
    .from('study_materials')
    .select(`${publishedMaterialColumns},status`)
    .eq('id', materialId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? normalizeMaterialBranch(data as StudyMaterialRecord) : null;
}

export async function getStudyMaterialFileUrl(
  filePath: string,
  options?: { forceRefresh?: boolean; expiresIn?: number },
): Promise<SignedFileUrl> {
  const path = filePath.trim();
  if (!path) {
    throw new Error('This material does not have a file to open.');
  }

  if (!isPdfFilePath(path)) {
    throw new Error('Only PDF files can be opened in the viewer.');
  }

  const expiresIn = options?.expiresIn ?? SIGNED_URL_EXPIRES_IN_SECONDS;
  const cached = signedUrlCache.get(path);
  if (
    !options?.forceRefresh &&
    cached &&
    cached.expiresAt - SIGNED_URL_EXPIRY_BUFFER_MS > Date.now()
  ) {
    return cached;
  }

  const { data, error } = await supabase.storage
    .from(STUDY_MATERIALS_BUCKET)
    .createSignedUrl(path, expiresIn);

  if (error) {
    throw new Error(error.message);
  }

  if (!data?.signedUrl) {
    throw new Error('Could not create a secure link to this file.');
  }

  const signedFile: SignedFileUrl = {
    url: data.signedUrl,
    expiresAt: Date.now() + expiresIn * 1000,
  };
  signedUrlCache.set(path, signedFile);
  return signedFile;
}

export async function openStudyMaterialPdfInNewTab(filePath: string): Promise<void> {
  // Open synchronously during the click gesture so Safari/mobile browsers do not block the tab.
  const pendingTab = window.open('', '_blank');
  if (pendingTab) {
    pendingTab.opener = null;
  }

  try {
    const { url } = await getStudyMaterialFileUrl(filePath);
    if (pendingTab && !pendingTab.closed) {
      pendingTab.location.replace(url);
      return;
    }

    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (!opened) {
      window.location.assign(url);
    }
  } catch (error) {
    if (pendingTab && !pendingTab.closed) {
      pendingTab.close();
    }
    throw error;
  }
}

export async function deleteStudyMaterial(id: string, filePath: string) {
  const materialId = id.trim();
  if (!materialId) {
    throw new Error('A document id is required.');
  }

  const { data, error } = await supabase
    .from('study_materials')
    .delete()
    .eq('id', materialId)
    .select('id')
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error(
      'This material could not be deleted. You may not have permission, or it was already removed.',
    );
  }

  const path = filePath.trim();
  if (!path) {
    return { storageCleanupFailed: null as string | null };
  }
  try {
    await removeStudyMaterialFile(path);
  } catch (err) {
    return {
      storageCleanupFailed: err instanceof Error ? err.message : 'Storage cleanup failed.',
    };
  }

  return { storageCleanupFailed: null as string | null };
}

export async function removeStudyMaterialFile(filePath: string) {
  const path = filePath.trim();
  if (!path) return;

  const { data: remainingReference, error: referenceError } = await supabase
    .from('study_materials')
    .select('id')
    .eq('file_path', path)
    .limit(1)
    .maybeSingle();
  if (referenceError) {
    throw new Error(referenceError.message);
  }
  if (remainingReference) {
    return;
  }

  clearStudyMaterialFileUrlCache(path);
  const { error } = await supabase.storage.from(STUDY_MATERIALS_BUCKET).remove([path]);
  if (error) {
    throw new Error(error.message);
  }
}
