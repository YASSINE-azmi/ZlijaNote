//! NoteService coordinates Note domain rules and NoteRepository operations.
//! It does not access filesystem or Tauri APIs directly.

use std::path::Path;
use time::OffsetDateTime;

use crate::domain::note::{Note, NoteMetadata, NoteTitle};
use crate::domain::project::Project;
use crate::error::AppError;
use crate::infrastructure::note_repository::NoteRepository;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CreateNoteInput {
    pub title: String,
    pub description: String,
}

pub struct NoteService;

impl NoteService {
    pub fn create_note(
        project: &Project,
        input: CreateNoteInput,
        now: OffsetDateTime,
    ) -> Result<Note, AppError> {
        let title = NoteTitle::new(input.title)?;
        let description = input.description.trim().to_string();

        NoteRepository::create_note(project, NoteMetadata::new(title, description, now))
    }

    pub fn list_notes(project: &Project) -> Result<Vec<Note>, AppError> {
        NoteRepository::list_notes(project)
    }

    pub fn open_note(note_path: &Path) -> Result<(Note, String, String), AppError> {
        NoteRepository::open_note(note_path)
    }

    pub fn save_note(
        note_path: &Path,
        html: &str,
        css: &str,
        now: OffsetDateTime,
    ) -> Result<Note, AppError> {
        NoteRepository::save_note(note_path, html, css, now)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::project::{ProjectMetadata, ProjectName};
    use crate::domain::workspace::WorkspaceName;
    use crate::infrastructure::project_repository::ProjectRepository;
    use crate::infrastructure::workspace_repository::WorkspaceRepository;
    use tempfile::tempdir;
    use time::macros::datetime;

    #[test]
    fn test_create_note_trims_input_and_rejects_empty_title() {
        let temp = tempdir().unwrap();
        let now = datetime!(2026-12-05 10:00:00 UTC);
        let name = WorkspaceName::new("WS").unwrap();
        let workspace = WorkspaceRepository::create_workspace(temp.path(), name).unwrap();
        let name = ProjectName::new("Rust").unwrap();
        let metadata = ProjectMetadata::new(name, String::new(), now);
        let project = ProjectRepository::create_project(&workspace, metadata).unwrap();

        let input = CreateNoteInput {
            title: "  Traits  ".to_string(),
            description: "  bounds  ".to_string(),
        };
        let note = NoteService::create_note(&project, input, now).unwrap();

        assert_eq!(note.metadata().title.as_str(), "Traits");
        assert_eq!(note.metadata().description, "bounds");

        let empty = CreateNoteInput {
            title: "   ".to_string(),
            description: String::new(),
        };
        assert!(matches!(
            NoteService::create_note(&project, empty, now),
            Err(AppError::NoteTitleIsEmpty)
        ));
        assert_eq!(NoteService::list_notes(&project).unwrap().len(), 1);
    }
}
