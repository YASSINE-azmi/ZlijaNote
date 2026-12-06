//! NoteService coordinates Note domain rules and NoteRepository operations.
//! It does not access filesystem or Tauri APIs directly.

use std::path::Path;
use time::OffsetDateTime;

use crate::domain::note::{clean_tags, Note, NoteMetadata, NoteTitle};
use crate::domain::project::Project;
use crate::error::AppError;
use crate::infrastructure::note_repository::NoteRepository;
use crate::infrastructure::project_repository::ProjectRepository;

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

    /// Moves a note to the Trash and unpins it; returns the updated Project and the note at
    /// its new place in `trash/` (so it can be restored right away).
    pub fn trash_note(note_path: &Path, now: OffsetDateTime) -> Result<(Project, Note), AppError> {
        let note = NoteRepository::trash_note(note_path)?;
        let project_dir = note
            .path()
            .parent()
            .and_then(Path::parent)
            .ok_or(AppError::NotePathIsInvalid)?;
        let project = ProjectRepository::open_project(project_dir)?;
        let id = note.metadata().note_id;
        let project = if project.metadata().pinned_notes.contains(&id) {
            ProjectRepository::set_note_pinned(&project, id, false, now)?
        } else {
            project
        };
        Ok((project, note))
    }

    pub fn list_trash(project: &Project) -> Result<Vec<Note>, AppError> {
        NoteRepository::list_trash(project)
    }

    pub fn restore_note(trash_path: &Path) -> Result<Note, AppError> {
        NoteRepository::restore_note(trash_path)
    }

    pub fn delete_forever(trash_path: &Path) -> Result<(), AppError> {
        NoteRepository::delete_forever(trash_path)
    }

    pub fn list_history(note_path: &Path) -> Result<Vec<(String, OffsetDateTime)>, AppError> {
        NoteRepository::list_history(note_path)
    }

    pub fn open_version(note_path: &Path, file_name: &str) -> Result<(String, String), AppError> {
        NoteRepository::open_version(note_path, file_name)
    }

    pub fn restore_version(
        note_path: &Path,
        file_name: &str,
        now: OffsetDateTime,
    ) -> Result<Note, AppError> {
        NoteRepository::restore_version(note_path, file_name, now)
    }

    pub fn update_details(
        note_path: &Path,
        input: CreateNoteInput,
        tags: &[String],
        now: OffsetDateTime,
    ) -> Result<Note, AppError> {
        let title = NoteTitle::new(input.title)?;
        let description = input.description.trim();
        NoteRepository::update_details(note_path, &title, description, &clean_tags(tags), now)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::project::{ProjectMetadata, ProjectName};
    use crate::domain::workspace::WorkspaceName;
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

    #[test]
    fn test_update_details_cleans_input_and_keeps_the_body() {
        let temp = tempdir().unwrap();
        let now = datetime!(2026-12-05 10:00:00 UTC);
        let name = WorkspaceName::new("WS").unwrap();
        let workspace = WorkspaceRepository::create_workspace(temp.path(), name).unwrap();
        let name = ProjectName::new("Rust").unwrap();
        let metadata = ProjectMetadata::new(name, String::new(), now);
        let project = ProjectRepository::create_project(&workspace, metadata).unwrap();
        let input = CreateNoteInput {
            title: "Traits".to_string(),
            description: String::new(),
        };
        let note = NoteService::create_note(&project, input, now).unwrap();
        NoteService::save_note(note.path(), "<p>body</p>", "p{}", now).unwrap();

        let input = CreateNoteInput {
            title: "  Generics  ".to_string(),
            description: " bounds ".to_string(),
        };
        let tags = ["rust, web".to_string(), "Rust".to_string()];
        let later = datetime!(2026-12-05 11:00:00 UTC);
        let updated = NoteService::update_details(note.path(), input, &tags, later).unwrap();

        assert_eq!(updated.metadata().title.as_str(), "Generics");
        assert_eq!(updated.metadata().description, "bounds");
        assert_eq!(updated.metadata().tags, ["rust", "web"]);
        assert_eq!(updated.metadata().updated_at, later);
        let (_, html, css) = NoteService::open_note(note.path()).unwrap();
        assert_eq!((html.as_str(), css.as_str()), ("<p>body</p>", "p{}"));

        let before = std::fs::read_to_string(note.path()).unwrap();
        let empty = CreateNoteInput {
            title: " ".to_string(),
            description: String::new(),
        };
        assert!(matches!(
            NoteService::update_details(note.path(), empty, &[], later),
            Err(AppError::NoteTitleIsEmpty)
        ));
        assert_eq!(std::fs::read_to_string(note.path()).unwrap(), before);
    }

    #[test]
    fn test_trash_note_unpins_it() {
        let temp = tempdir().unwrap();
        let now = datetime!(2026-12-05 10:00:00 UTC);
        let name = WorkspaceName::new("WS").unwrap();
        let workspace = WorkspaceRepository::create_workspace(temp.path(), name).unwrap();
        let name = ProjectName::new("Rust").unwrap();
        let metadata = ProjectMetadata::new(name, String::new(), now);
        let project = ProjectRepository::create_project(&workspace, metadata).unwrap();
        let input = CreateNoteInput {
            title: "Pinned".to_string(),
            description: String::new(),
        };
        let note = NoteService::create_note(&project, input, now).unwrap();
        let id = note.metadata().note_id;
        ProjectRepository::set_note_pinned(&project, id, true, now).unwrap();

        let (project, trashed) = NoteService::trash_note(note.path(), now).unwrap();
        assert!(trashed.path().parent().unwrap().ends_with("trash"));

        assert!(project.metadata().pinned_notes.is_empty());
        assert_eq!(NoteService::list_trash(&project).unwrap().len(), 1);
    }
}
