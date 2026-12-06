import type { ProjectResponse } from "./components/ProjectList";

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

/** What `trash_note` returns: the project (pins may change) and the note's place in trash/. */
export interface TrashedNote {
  project: ProjectResponse;
  trashPath: string;
}
