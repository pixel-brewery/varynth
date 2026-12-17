/** Bounded project listing criteria. */
export interface IProjectFilter {
  filter: 'active' | 'archived' | 'all';
  q?: string;
  limit: number;
}
