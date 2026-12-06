//! "Backup Project": the whole Project folder as one ZIP file (RFC-0009 §3.4).

use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Path, PathBuf};

use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipWriter};

use crate::domain::project::Project;
use crate::error::AppError;

pub struct BackupRepository;

impl BackupRepository {
    /// Writes every file of the Project (notes, assets, history, trash, metadata) into
    /// `destination`, under a top folder named after the Project. Returns the number of
    /// files. The ZIP is written next to the destination first and renamed at the end, so a
    /// failed backup never leaves a half-written file under the chosen name.
    pub fn backup_project(project: &Project, destination: &Path) -> Result<usize, AppError> {
        let is_zip = destination
            .extension()
            .is_some_and(|e| e.eq_ignore_ascii_case("zip"));
        if !is_zip {
            return Err(AppError::BackupPathIsInvalid);
        }
        // A ZIP inside the Project would end up inside its own next backup.
        let project_dir = fs::canonicalize(project.path())?;
        let parent = destination.parent().ok_or(AppError::BackupPathIsInvalid)?;
        if fs::canonicalize(parent)?.starts_with(&project_dir) {
            return Err(AppError::BackupPathIsInvalid);
        }

        let mut temp_name = destination.as_os_str().to_owned();
        temp_name.push(".tmp");
        let temp_path = PathBuf::from(temp_name);

        let written = write_zip(project, &temp_path).and_then(|count| {
            fs::rename(&temp_path, destination)?;
            Ok(count)
        });
        if written.is_err() {
            let _ = fs::remove_file(&temp_path);
        }
        written
    }
}

fn write_zip(project: &Project, temp_path: &Path) -> Result<usize, AppError> {
    let mut zip = ZipWriter::new(File::create(temp_path)?);
    let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
    let top = project.metadata().name.as_str().to_string();

    let mut files = Vec::new();
    collect_files(project.path(), &mut files)?;
    files.sort();

    for path in &files {
        let relative = path.strip_prefix(project.path()).unwrap_or(path);
        let name = relative
            .components()
            .map(|c| c.as_os_str().to_string_lossy())
            .collect::<Vec<_>>()
            .join("/");
        zip.start_file(format!("{top}/{name}"), options)
            .map_err(io::Error::other)?;
        io::copy(&mut File::open(path)?, &mut zip)?;
    }

    zip.finish().map_err(io::Error::other)?.flush()?;
    Ok(files.len())
}

/// Every file under `dir`, skipping the app's own half-written `*.tmp` files.
fn collect_files(dir: &Path, files: &mut Vec<PathBuf>) -> io::Result<()> {
    for entry in fs::read_dir(dir)? {
        let path = entry?.path();
        if path.is_dir() {
            collect_files(&path, files)?;
        } else if path.extension() != Some("tmp".as_ref()) {
            files.push(path);
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::project::{ProjectMetadata, ProjectName};
    use crate::domain::workspace::WorkspaceName;
    use crate::infrastructure::project_repository::ProjectRepository;
    use crate::infrastructure::workspace_repository::WorkspaceRepository;
    use std::io::Read;
    use tempfile::tempdir;
    use time::OffsetDateTime;
    use zip::ZipArchive;

    #[test]
    fn test_backup_contains_every_project_file() {
        let temp = tempdir().unwrap();
        let name = WorkspaceName::new("WS").unwrap();
        let workspace = WorkspaceRepository::create_workspace(temp.path(), name).unwrap();
        let name = ProjectName::new("Rust").unwrap();
        let metadata = ProjectMetadata::new(name, String::new(), OffsetDateTime::now_utc());
        let project = ProjectRepository::create_project(&workspace, metadata).unwrap();
        fs::write(project.path().join("notes/a.html"), "<p>a</p>").unwrap();
        fs::write(project.path().join("assets/logo.png"), b"png").unwrap();
        fs::write(project.path().join("notes/a.html.tmp"), "half").unwrap();
        let destination = temp.path().join("Rust-backup.zip");

        let count = BackupRepository::backup_project(&project, &destination).unwrap();

        let mut zip = ZipArchive::new(File::open(&destination).unwrap()).unwrap();
        let mut names: Vec<String> = zip.file_names().map(String::from).collect();
        names.sort();
        assert_eq!(
            names,
            [
                "Rust/assets/logo.png",
                "Rust/notes/a.html",
                "Rust/project.zlija.json"
            ]
        );
        assert_eq!(count, 3);
        let mut note = String::new();
        zip.by_name("Rust/notes/a.html")
            .unwrap()
            .read_to_string(&mut note)
            .unwrap();
        assert_eq!(note, "<p>a</p>");
        assert!(!temp.path().join("Rust-backup.zip.tmp").exists());
    }

    #[test]
    fn test_backup_refuses_bad_destinations() {
        let temp = tempdir().unwrap();
        let name = WorkspaceName::new("WS").unwrap();
        let workspace = WorkspaceRepository::create_workspace(temp.path(), name).unwrap();
        let name = ProjectName::new("Rust").unwrap();
        let metadata = ProjectMetadata::new(name, String::new(), OffsetDateTime::now_utc());
        let project = ProjectRepository::create_project(&workspace, metadata).unwrap();

        for bad in [
            temp.path().join("backup.txt"),
            project.path().join("backup.zip"),
            project.path().join("assets").join("backup.zip"),
        ] {
            assert!(matches!(
                BackupRepository::backup_project(&project, &bad),
                Err(AppError::BackupPathIsInvalid)
            ));
            assert!(!bad.exists());
        }
    }
}
