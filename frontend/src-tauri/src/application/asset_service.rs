//! AssetService coordinates images in a Project's `assets/` folder and the Project banner.
//! It does not access Tauri APIs directly.

use std::path::{Path, PathBuf};
use time::OffsetDateTime;

use crate::domain::project::Project;
use crate::error::AppError;
use crate::infrastructure::asset_repository::AssetRepository;
use crate::infrastructure::project_repository::ProjectRepository;

pub struct AssetService;

impl AssetService {
    pub fn import_image(project: &Project, source: &Path) -> Result<String, AppError> {
        AssetRepository::import_image(project, source)
    }

    pub fn save_pasted_image(
        project: &Project,
        extension: &str,
        bytes: &[u8],
    ) -> Result<String, AppError> {
        AssetRepository::save_image(project, "pasted", extension, bytes)
    }

    pub fn set_banner(
        project: &Project,
        source: &Path,
        now: OffsetDateTime,
    ) -> Result<Project, AppError> {
        let file_name = AssetRepository::import_image(project, source)?;
        ProjectRepository::set_banner(project, &file_name, now)
    }

    pub fn image_path(project_dir: &Path, file_name: &str) -> Result<PathBuf, AppError> {
        AssetRepository::image_path(project_dir, file_name)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::project::{ProjectMetadata, ProjectName};
    use crate::domain::workspace::WorkspaceName;
    use crate::infrastructure::workspace_repository::WorkspaceRepository;
    use std::fs;
    use tempfile::tempdir;

    #[test]
    fn test_set_banner_copies_image_and_records_it() {
        let temp = tempdir().unwrap();
        let name = WorkspaceName::new("WS").unwrap();
        let workspace = WorkspaceRepository::create_workspace(temp.path(), name).unwrap();
        let name = ProjectName::new("Rust").unwrap();
        let now = OffsetDateTime::now_utc();
        let metadata = ProjectMetadata::new(name, String::new(), now);
        let project = ProjectRepository::create_project(&workspace, metadata).unwrap();
        let source = temp.path().join("zellij.jpg");
        fs::write(&source, b"jpg").unwrap();

        let updated = AssetService::set_banner(&project, &source, now).unwrap();

        let banner = Path::new("assets").join("zellij.jpg");
        assert_eq!(
            updated.metadata().banner_path.as_deref(),
            Some(banner.as_path())
        );
        let reopened = ProjectRepository::open_project(project.path()).unwrap();
        assert_eq!(reopened.metadata(), updated.metadata());
        assert!(project.path().join(banner).is_file());
    }
}
