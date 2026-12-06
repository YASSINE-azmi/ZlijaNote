//! Images in a Project's shared `assets/` folder (RFC-0007).

use std::fs::{self, OpenOptions};
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};

use crate::domain::project::Project;
use crate::error::AppError;
use crate::infrastructure::project_repository::{ProjectRepository, ASSETS_DIRECTORY};

/// Image types a note can show with `<img>`. SVG is safe there: browsers never run
/// scripts inside an SVG loaded through `<img>`.
pub const IMAGE_EXTENSIONS: &[&str] = &["png", "jpg", "jpeg", "gif", "webp", "svg"];

pub struct AssetRepository;

impl AssetRepository {
    /// Copies an image into `assets/`, keeping its name (`diagram.png`, `diagram-2.png`, …),
    /// and returns the new file name.
    pub fn import_image(project: &Project, source: &Path) -> Result<String, AppError> {
        let extension = image_extension(source)?;
        let stem = source.file_stem().unwrap_or_default().to_string_lossy();
        let bytes = fs::read(source)?;
        Self::write_new(project, &stem, &extension, &bytes)
    }

    /// Saves image bytes (e.g. from the clipboard) as `<stem>.<extension>` in `assets/`.
    pub fn save_image(
        project: &Project,
        stem: &str,
        extension: &str,
        bytes: &[u8],
    ) -> Result<String, AppError> {
        let extension = image_extension(Path::new(&format!("x.{extension}")))?;
        Self::write_new(project, stem, &extension, bytes)
    }

    /// Path of `file_name` inside the `assets/` folder of the Project at `project_dir`.
    /// This is the trust boundary of the `zlija://` protocol: only a plain file name of an
    /// image in a valid Project's `assets/` folder is accepted.
    pub fn image_path(project_dir: &Path, file_name: &str) -> Result<PathBuf, AppError> {
        let is_plain_name = !file_name.is_empty()
            && !file_name.contains(['/', '\\', ':'])
            && file_name != "."
            && file_name != "..";
        if !is_plain_name {
            return Err(AppError::AssetNotFound);
        }
        image_extension(Path::new(file_name)).map_err(|_| AppError::AssetNotFound)?;
        ProjectRepository::open_project(project_dir).map_err(|_| AppError::AssetNotFound)?;

        let path = project_dir.join(ASSETS_DIRECTORY).join(file_name);
        if path.is_file() {
            Ok(path)
        } else {
            Err(AppError::AssetNotFound)
        }
    }

    fn write_new(
        project: &Project,
        stem: &str,
        extension: &str,
        bytes: &[u8],
    ) -> Result<String, AppError> {
        let dir = project.path().join(ASSETS_DIRECTORY);
        fs::create_dir_all(&dir)?;
        let stem = clean_stem(stem);

        for n in 1.. {
            let file_name = match n {
                1 => format!("{stem}.{extension}"),
                _ => format!("{stem}-{n}.{extension}"),
            };
            // create_new never overwrites an image another note already uses.
            match OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(dir.join(&file_name))
            {
                Ok(mut file) => {
                    file.write_all(bytes)?;
                    return Ok(file_name);
                }
                Err(e) if e.kind() == ErrorKind::AlreadyExists => continue,
                Err(e) => return Err(e.into()),
            }
        }

        unreachable!("the file-name loop only ends by returning")
    }
}

/// The lowercased extension, if it is a supported image type.
fn image_extension(path: &Path) -> Result<String, AppError> {
    let extension = path
        .extension()
        .map(|e| e.to_string_lossy().to_ascii_lowercase())
        .unwrap_or_default();
    if IMAGE_EXTENSIONS.contains(&extension.as_str()) {
        Ok(extension)
    } else {
        Err(AppError::AssetTypeNotSupported)
    }
}

/// Letters, digits, `-` and `_` only, so the name is safe in a URL and on every OS.
fn clean_stem(stem: &str) -> String {
    let mut clean = String::new();
    for c in stem.chars() {
        if c.is_alphanumeric() || c == '_' {
            clean.push(c);
        } else if !clean.is_empty() && !clean.ends_with('-') {
            clean.push('-');
        }
    }
    let clean = clean.trim_end_matches('-');
    if clean.is_empty() {
        "image".to_string()
    } else {
        clean.to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::project::{ProjectMetadata, ProjectName};
    use crate::domain::workspace::WorkspaceName;
    use crate::infrastructure::workspace_repository::WorkspaceRepository;
    use tempfile::{tempdir, TempDir};
    use time::OffsetDateTime;

    fn project() -> (TempDir, Project) {
        let temp = tempdir().unwrap();
        let name = WorkspaceName::new("WS").unwrap();
        let workspace = WorkspaceRepository::create_workspace(temp.path(), name).unwrap();
        let name = ProjectName::new("Rust").unwrap();
        let metadata = ProjectMetadata::new(name, String::new(), OffsetDateTime::now_utc());
        let project = ProjectRepository::create_project(&workspace, metadata).unwrap();
        (temp, project)
    }

    #[test]
    fn test_import_keeps_name_and_never_overwrites() {
        let (temp, project) = project();
        let source = temp.path().join("My Diagram.PNG");
        fs::write(&source, b"png").unwrap();

        let first = AssetRepository::import_image(&project, &source).unwrap();
        let second = AssetRepository::import_image(&project, &source).unwrap();

        assert_eq!(
            (first.as_str(), second.as_str()),
            ("My-Diagram.png", "My-Diagram-2.png")
        );
        let saved = project.path().join(ASSETS_DIRECTORY).join(&first);
        assert_eq!(fs::read(saved).unwrap(), b"png");
    }

    #[test]
    fn test_only_images_are_accepted() {
        let (temp, project) = project();
        let source = temp.path().join("notes.html");
        fs::write(&source, "<script></script>").unwrap();

        assert!(matches!(
            AssetRepository::import_image(&project, &source),
            Err(AppError::AssetTypeNotSupported)
        ));
        assert!(matches!(
            AssetRepository::save_image(&project, "pasted", "exe", b"x"),
            Err(AppError::AssetTypeNotSupported)
        ));
        let name = AssetRepository::save_image(&project, "", "png", b"x").unwrap();
        assert_eq!(name, "image.png");
    }

    #[test]
    fn test_image_path_only_serves_plain_names_inside_assets() {
        let (temp, project) = project();
        let name = AssetRepository::save_image(&project, "pasted", "png", b"x").unwrap();
        fs::write(project.path().join("project.png"), b"x").unwrap();

        assert!(AssetRepository::image_path(project.path(), &name).is_ok());
        for bad in [
            "../project.png",
            "..\\project.png",
            "missing.png",
            "project.zlija.json",
            "",
        ] {
            assert!(
                matches!(
                    AssetRepository::image_path(project.path(), bad),
                    Err(AppError::AssetNotFound)
                ),
                "{bad}"
            );
        }
        // A folder that is not a Project serves nothing.
        assert!(AssetRepository::image_path(temp.path(), &name).is_err());
    }
}
