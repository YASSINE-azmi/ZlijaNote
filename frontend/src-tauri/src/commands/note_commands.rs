use serde::{Deserialize, Serialize};
use std::path::Path;
use time::OffsetDateTime;
use uuid::Uuid;

use crate::application::note_service::{CreateNoteInput, NoteService};
use crate::application::project_service::ProjectService;
use crate::domain::note::Note;

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CreateNoteRequest {
    pub project_path: String,
    pub title: String,
    pub description: String,
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ListNotesRequest {
    pub project_path: String,
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OpenNoteRequest {
    pub note_path: String,
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SaveNoteRequest {
    pub note_path: String,
    pub html: String,
    pub css: String,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct NoteResponse {
    pub id: Uuid,
    pub title: String,
    pub description: String,
    pub tags: Vec<String>,
    pub path: String,
    pub file_name: String,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    pub updated_at: OffsetDateTime,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OpenNoteResponse {
    pub note: NoteResponse,
    pub html: String,
    pub css: String,
}

impl From<Note> for NoteResponse {
    fn from(note: Note) -> Self {
        let path = note.path();
        let file_name = path.file_name().unwrap_or_default();
        let metadata = note.metadata().clone();
        Self {
            id: metadata.note_id,
            title: metadata.title.as_str().to_string(),
            description: metadata.description,
            tags: metadata.tags,
            path: path.to_string_lossy().into_owned(),
            file_name: file_name.to_string_lossy().into_owned(),
            created_at: metadata.created_at,
            updated_at: metadata.updated_at,
        }
    }
}

#[tauri::command]
pub fn create_note(request: CreateNoteRequest) -> Result<NoteResponse, String> {
    let project = ProjectService::open_project(Path::new(&request.project_path))
        .map_err(|e| format!("Failed to open project: {}", e))?;

    let input = CreateNoteInput {
        title: request.title,
        description: request.description,
    };

    let note = NoteService::create_note(&project, input, OffsetDateTime::now_utc())
        .map_err(|e| format!("Failed to create note: {}", e))?;

    Ok(note.into())
}

#[tauri::command]
pub fn list_notes(request: ListNotesRequest) -> Result<Vec<NoteResponse>, String> {
    let project = ProjectService::open_project(Path::new(&request.project_path))
        .map_err(|e| format!("Failed to open project: {}", e))?;

    let notes =
        NoteService::list_notes(&project).map_err(|e| format!("Failed to list notes: {}", e))?;

    Ok(notes.into_iter().map(Into::into).collect())
}

#[tauri::command]
pub fn open_note(request: OpenNoteRequest) -> Result<OpenNoteResponse, String> {
    let (note, html, css) = NoteService::open_note(Path::new(&request.note_path))
        .map_err(|e| format!("Failed to open note: {}", e))?;

    Ok(OpenNoteResponse {
        note: note.into(),
        html,
        css,
    })
}

#[tauri::command]
pub fn save_note(request: SaveNoteRequest) -> Result<NoteResponse, String> {
    let path = Path::new(&request.note_path);
    let now = OffsetDateTime::now_utc();
    let note = NoteService::save_note(path, &request.html, &request.css, now)
        .map_err(|e| format!("Failed to save note: {}", e))?;

    Ok(note.into())
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct UpdateNoteDetailsRequest {
    pub note_path: String,
    pub title: String,
    pub description: String,
    pub tags: Vec<String>,
}

#[tauri::command]
pub fn update_note_details(request: UpdateNoteDetailsRequest) -> Result<NoteResponse, String> {
    let input = CreateNoteInput {
        title: request.title,
        description: request.description,
    };
    let path = Path::new(&request.note_path);
    let now = OffsetDateTime::now_utc();
    let note = NoteService::update_details(path, input, &request.tags, now)
        .map_err(|e| format!("Failed to update note details: {}", e))?;

    Ok(note.into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::project_service::CreateProjectInput;
    use crate::domain::workspace::WorkspaceName;
    use crate::infrastructure::workspace_repository::WorkspaceRepository;
    use tempfile::tempdir;

    #[test]
    fn test_note_requests_deserialize_from_camel_case_json() {
        let json = r#"{"projectPath": "/p", "title": "T", "description": ""}"#;
        let create: CreateNoteRequest = serde_json::from_str(json).unwrap();
        assert_eq!(create.project_path, "/p");

        let json = r#"{"notePath": "/p/notes/t.html", "html": "<p></p>", "css": "p {}"}"#;
        let save: SaveNoteRequest = serde_json::from_str(json).unwrap();
        assert_eq!(save.note_path, "/p/notes/t.html");
        assert_eq!((save.html.as_str(), save.css.as_str()), ("<p></p>", "p {}"));
    }

    #[test]
    fn test_create_list_open_save_round_trip() {
        let temp = tempdir().unwrap();
        let name = WorkspaceName::new("WS").unwrap();
        let workspace = WorkspaceRepository::create_workspace(temp.path(), name).unwrap();
        let input = CreateProjectInput {
            name: "Rust".to_string(),
            description: String::new(),
        };
        let now = OffsetDateTime::now_utc();
        let project = ProjectService::create_project(&workspace, input, now).unwrap();
        let project_path = project.path().to_string_lossy().into_owned();

        let created = create_note(CreateNoteRequest {
            project_path: project_path.clone(),
            title: "Rust Ownership".to_string(),
            description: "moves".to_string(),
        })
        .unwrap();
        assert_eq!(created.file_name, "rust-ownership.html");

        let listed = list_notes(ListNotesRequest { project_path }).unwrap();
        assert_eq!(listed, vec![created]);

        let note_path = listed[0].path.clone();
        let opened = open_note(OpenNoteRequest {
            note_path: note_path.clone(),
        })
        .unwrap();
        assert_eq!((opened.html.as_str(), opened.css.as_str()), ("\n", "\n"));
        save_note(SaveNoteRequest {
            note_path,
            html: "<h1>Hi</h1>".to_string(),
            css: String::new(),
        })
        .unwrap();

        let json = serde_json::to_value(&opened.note).unwrap();
        assert_eq!(json["fileName"], "rust-ownership.html");
        assert!(json["updatedAt"].as_str().unwrap().ends_with('Z'));
    }
}
