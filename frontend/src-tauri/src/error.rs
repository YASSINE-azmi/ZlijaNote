use thiserror::Error;

#[derive(Debug, Error)]
pub enum AppError {
    // Workspace Errors
    #[error("Workspace name cannot be empty")]
    WorkspaceNameIsEmpty,

    #[error("Workspace name contains unsafe characters")]
    WorkspaceNameIsUnsafe,

    #[error("Workspace not found")]
    WorkspaceNotFound,

    #[error("Workspace cannot be opened")]
    WorkspaceCannotBeOpened,

    #[error("Workspace parent location not found")]
    WorkspaceParentNotFound,

    #[error("Workspace parent location cannot be opened")]
    WorkspaceParentCannotBeOpened,

    #[error("Workspace already exists")]
    WorkspaceAlreadyExists,

    // Project Errors
    #[error("Project name cannot be empty")]
    ProjectNameIsEmpty,

    #[error("Project name contains unsafe characters")]
    ProjectNameIsUnsafe,

    #[error("Project already exists")]
    ProjectAlreadyExists,

    #[error("Project not found")]
    ProjectNotFound,

    #[error("Project cannot be opened")]
    ProjectCannotBeOpened,

    #[error("Project metadata cannot be read")]
    ProjectMetadataCannotBeRead,

    #[error("Project metadata cannot be written")]
    ProjectMetadataCannotBeWritten,

    #[error("Project metadata is invalid")]
    ProjectMetadataIsInvalid,

    #[error("Unsupported project schema")]
    UnsupportedProjectSchema,

    // Note Errors
    #[error("Note title cannot be empty")]
    NoteTitleIsEmpty,

    #[error("Note not found")]
    NoteNotFound,

    #[error("Note path is not inside a project's notes folder")]
    NotePathIsInvalid,

    #[error("Note metadata is missing or invalid (title, zlijanote:id, dates)")]
    NoteMetadataIsInvalid,

    #[error("Unsupported note schema")]
    UnsupportedNoteSchema,

    #[error("Note has no <style> in its <head> or no <body>")]
    NoteStructureIsInvalid,

    /// One problem per line, each naming its line, e.g. "HTML line 3: <b> isn't supported: use <strong> for bold text".
    #[error("{0}")]
    NoteContentIsInvalid(String),

    #[error("This version is not in the note's history")]
    NoteVersionNotFound,

    // Backup Errors
    #[error("Choose a .zip file outside the project folder")]
    BackupPathIsInvalid,

    // Asset Errors
    #[error("Only images can be added (png, jpg, jpeg, gif, webp, svg)")]
    AssetTypeNotSupported,

    #[error("Image not found in the project's assets folder")]
    AssetNotFound,

    // System Errors
    #[error("I/O error: {0}")]
    IoError(#[from] std::io::Error),

    #[error("JSON error: {0}")]
    JsonError(#[from] serde_json::Error),

    #[error("Cannot read app configuration")]
    AppConfigCannotBeRead,

    #[error("Cannot write app configuration")]
    AppConfigCannotBeWritten,

    #[error("Invalid app configuration format")]
    AppConfigIsInvalid,

    #[error("Unsupported app configuration schema version")]
    UnsupportedAppConfigSchema,
}
