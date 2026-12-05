export type MaterialType =
  | 'Notes'
  | 'Previous Year Questions'
  | 'Important Questions'
  | 'Study Material';

export type Branch =
  | 'Computer Science'
  | 'Artificial Intelligence'
  | 'Information Technology'
  | 'Data Science'
  | 'Cyber'
  | 'Electronics and Telecommunication'
  | 'Electrical'
  | 'Mechanical'
  | 'Civil';

export type Semester = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8';

export type MaterialCategory = 'All Materials' | MaterialType;

export const branches: Branch[] = [
  'Computer Science',
  'Artificial Intelligence',
  'Information Technology',
  'Data Science',
  'Cyber',
  'Electronics and Telecommunication',
  'Electrical',
  'Mechanical',
  'Civil',
];

export function normalizeBranch(value: string): string {
  return value === 'Electronics' ? 'Electronics and Telecommunication' : value;
}

export const semesters: Semester[] = ['1', '2', '3', '4', '5', '6', '7', '8'];

export const materialCategories: MaterialCategory[] = [
  'All Materials',
  'Notes',
  'Previous Year Questions',
  'Important Questions',
  'Study Material',
];
