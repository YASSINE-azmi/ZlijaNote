use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use time::OffsetDateTime;
use uuid::Uuid;

use crate::application::note_service::NoteService;
use crate::application::project_service::{CreateProjectInput, ProjectService};
use crate::domain::project::Project;
use crate::infrastructure::workspace_repository::WorkspaceRepository;

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CreateProjectRequest {
    pub workspace_path: String,
    pub name: String,
    pub description: String,
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ListProjectsRequest {
    pub workspace_path: String,
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OpenProjectRequest {
    pub project_path: String,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ProjectResponse {
    pub id: Uuid,
    pub name: String,
    pub description: String,
    pub banner_path: Option<PathBuf>,
    pub pinned_notes: Vec<Uuid>,
    /// Filled by `list_projects` only, for the project cards (RFC-0010).
    pub note_count: usize,
    /// When a note was last saved; filled by `list_projects` only.
    #[serde(with = "time::serde::rfc3339::option")]
    pub last_edited_at: Option<OffsetDateTime>,
    pub path: String,
    #[serde(with = "time::serde::rfc3339")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    pub updated_at: OffsetDateTime,
}

impl From<Project> for ProjectResponse {
    fn from(project: Project) -> Self {
        let path = project.path().to_string_lossy().into_owned();
        let metadata = project.metadata().clone();
        Self {
            id: metadata.project_id,
            name: metadata.name.as_str().to_string(),
            description: metadata.description,
            banner_path: metadata.banner_path,
            pinned_notes: metadata.pinned_notes,
            note_count: 0,
            last_edited_at: None,
            path,
            created_at: metadata.created_at,
            updated_at: metadata.updated_at,
        }
    }
}

#[tauri::command]
pub fn create_project(request: CreateProjectRequest) -> Result<ProjectResponse, String> {
    let workspace = WorkspaceRepository::open_workspace(Path::new(&request.workspace_path))
        .map_err(|e| format!("Failed to open workspace: {}", e))?;

    let input = CreateProjectInput {
        name: request.name,
        description: request.description,
    };

    let project = ProjectService::create_project(&workspace, input, OffsetDateTime::now_utc())
        .map_err(|e| format!("Failed to create project: {}", e))?;

    Ok(project.into())
}

#[tauri::command]
pub fn list_projects(request: ListProjectsRequest) -> Result<Vec<ProjectResponse>, String> {
    let workspace = WorkspaceRepository::open_workspace(Path::new(&request.workspace_path))
        .map_err(|e| format!("Failed to open workspace: {}", e))?;

    let projects = ProjectService::list_projects(&workspace)
        .map_err(|e| format!("Failed to list projects: {}", e))?;

    Ok(projects
        .into_iter()
        .map(|project| {
            // Notes are listed newest first; a project whose notes cannot be read shows 0.
            let notes = NoteService::list_notes(&project).unwrap_or_default();
            let last_edited_at = notes.first().map(|note| note.metadata().updated_at);
            ProjectResponse {
                note_count: notes.len(),
                last_edited_at,
                ..project.into()
            }
        })
        .collect())
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SetNotePinnedRequest {
    pub project_path: String,
    pub note_id: Uuid,
    pub pinned: bool,
}

#[tauri::command]
pub fn set_note_pinned(request: SetNotePinnedRequest) -> Result<ProjectResponse, String> {
    let project = ProjectService::open_project(Path::new(&request.project_path))
        .map_err(|e| format!("Failed to open project: {}", e))?;
    let now = OffsetDateTime::now_utc();
    let project = ProjectService::set_note_pinned(&project, request.note_id, request.pinned, now)
        .map_err(|e| format!("Failed to pin note: {}", e))?;

    Ok(project.into())
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BackupProjectRequest {
    pub project_path: String,
    /// A `.zip` path the user chose in the save dialog.
    pub destination_path: String,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BackupResponse {
    pub path: String,
    pub files: usize,
}

#[tauri::command]
pub fn backup_project(request: BackupProjectRequest) -> Result<BackupResponse, String> {
    let project = ProjectService::open_project(Path::new(&request.project_path))
        .map_err(|e| format!("Failed to open project: {}", e))?;
    let destination = Path::new(&request.destination_path);
    let files = ProjectService::backup_project(&project, destination)
        .map_err(|e| format!("Failed to back up project: {}", e))?;
    Ok(BackupResponse {
        path: request.destination_path,
        files,
    })
}

#[tauri::command]
pub fn open_project(request: OpenProjectRequest) -> Result<ProjectResponse, String> {
    let project = ProjectService::open_project(Path::new(&request.project_path))
        .map_err(|e| format!("Failed to open project: {}", e))?;

    Ok(project.into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn test_project_requests_deserialize_from_camel_case_json() {
        let create: CreateProjectRequest = serde_json::from_str(
            r#"{"workspacePath": "/ws", "name": "Rust Learning", "description": "d"}"#,
        )
        .unwrap();
        assert_eq!(create.workspace_path, "/ws");
        assert_eq!(create.name, "Rust Learning");

        let list: ListProjectsRequest =
            serde_json::from_str(r#"{"workspacePath": "/home/user/ws"}"#).unwrap();
        assert_eq!(list.workspace_path, "/home/user/ws");

        let open: OpenProjectRequest =
            serde_json::from_str(r#"{"projectPath": "/ws/Rust Learning"}"#).unwrap();
        assert_eq!(open.project_path, "/ws/Rust Learning");
    }

    #[test]
    fn test_create_list_open_round_trip_and_camel_case_response() {
        let temp = tempdir().unwrap();
        let workspace_path = temp.path().to_string_lossy().into_owned();

        let created = create_project(CreateProjectRequest {
            workspace_path: workspace_path.clone(),
            name: "Rust Learning".to_string(),
            description: "Notes".to_string(),
        })
        .unwrap();

        let opened = open_project(OpenProjectRequest {
            project_path: created.path.clone(),
        })
        .unwrap();
        let listed = list_projects(ListProjectsRequest {
            workspace_path: workspace_path.clone(),
        })
        .unwrap();
        assert_eq!(listed, vec![opened]);
        assert_eq!((listed[0].note_count, listed[0].last_edited_at), (0, None));

        let project = ProjectService::open_project(Path::new(&created.path)).unwrap();
        let input = crate::application::note_service::CreateNoteInput {
            title: "First".to_string(),
            description: String::new(),
        };
        let note = NoteService::create_note(&project, input, OffsetDateTime::now_utc()).unwrap();
        let listed = list_projects(ListProjectsRequest { workspace_path }).unwrap();
        assert_eq!(listed[0].note_count, 1);
        assert_eq!(listed[0].last_edited_at, Some(note.metadata().updated_at));

        let json = serde_json::to_value(&created).unwrap();
        assert_eq!(json["name"], "Rust Learning");
        assert_eq!(json["bannerPath"], serde_json::Value::Null);
        assert!(json["createdAt"].as_str().unwrap().ends_with('Z'));
        assert!(json.get("id").unwrap().is_string());
    }
}
