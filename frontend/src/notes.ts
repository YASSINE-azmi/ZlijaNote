export interface NoteResponse {
  id: string;
  title: string;
  description: string;
  tags: string[];
  path: string;
  fileName: string;
  createdAt: string;
  updatedAt: string;
}
