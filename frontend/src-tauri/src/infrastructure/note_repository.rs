//! Filesystem operations for notes inside a Project's `notes/` folder (RFC-0004).

use std::fs::{self, OpenOptions};
use std::io::{ErrorKind, Write};
use std::path::{Component, Path, PathBuf};

use time::OffsetDateTime;

use crate::domain::note::{Note, NoteMetadata, NoteTitle};
use crate::domain::note_content;
use crate::domain::project::Project;
use crate::error::AppError;
use crate::infrastructure::note_html;
use crate::infrastructure::project_repository::{
    ProjectRepository, HISTORY_DIRECTORY, NOTES_DIRECTORY,
};

/// Previous versions kept per note in `history/<note-id>/`.
pub const HISTORY_LIMIT: usize = 30;

pub struct NoteRepository;

impl NoteRepository {
    pub fn create_note(project: &Project, metadata: NoteMetadata) -> Result<Note, AppError> {
        let notes_dir = project.path().join(NOTES_DIRECTORY);
        fs::create_dir_all(&notes_dir)?;

        let content = note_html::render_new_note(&metadata)?;
        let slug = metadata.title.slug();

        for n in 1.. {
            let file_name = match n {
                1 => format!("{slug}.html"),
                _ => format!("{slug}-{n}.html"),
            };
            let path = notes_dir.join(file_name);

            // create_new never overwrites: an existing file means "try the next name".
            match OpenOptions::new().write(true).create_new(true).open(&path) {
                Ok(mut file) => {
                    file.write_all(content.as_bytes())?;
                    return Ok(Note::new(metadata, path));
                }
                Err(e) if e.kind() == ErrorKind::AlreadyExists => continue,
                Err(e) => return Err(e.into()),
            }
        }

        unreachable!("the file-name loop only ends by returning")
    }

    pub fn list_notes(project: &Project) -> Result<Vec<Note>, AppError> {
        let notes_dir = project.path().join(NOTES_DIRECTORY);
        if !notes_dir.is_dir() {
            return Ok(Vec::new());
        }

        let mut notes = Vec::new();
        for entry in fs::read_dir(&notes_dir)?.flatten() {
            let path = entry.path();
            let Ok(content) = fs::read_to_string(&path) else {
                continue;
            };
            if let (true, Ok(metadata)) = (is_html(&path), note_html::parse_metadata(&content)) {
                notes.push(Note::new(metadata, path));
            }
        }

        notes.sort_by_key(|note| std::cmp::Reverse(note.metadata().updated_at));
        Ok(notes)
    }

    /// Returns the note with the two parts Code mode edits: the `<body>` HTML and the CSS.
    pub fn open_note(note_path: &Path) -> Result<(Note, String, String), AppError> {
        Self::validate_note_path(note_path)?;
        let content = fs::read_to_string(note_path)?;
        let metadata = note_html::parse_metadata(&content)?;
        let (html, css) = note_html::split_parts(&content)?;

        Ok((Note::new(metadata, note_path.to_path_buf()), html, css))
    }

    pub fn save_note(
        note_path: &Path,
        html: &str,
        css: &str,
        now: OffsetDateTime,
    ) -> Result<Note, AppError> {
        Self::rewrite(note_path, now, |current| {
            // Validate the new text before touching anything on disk.
            let mut problems = note_content::html_problems(html);
            problems.extend(note_content::css_problems(css));
            if !problems.is_empty() {
                return Err(AppError::NoteContentIsInvalid(problems.join("\n")));
            }
            note_html::replace_parts(current, html, css)
        })
    }

    /// Changes the title, description, and tags in `<head>` (RFC-0008); the rest of the file
    /// and its name stay as they are.
    pub fn update_details(
        note_path: &Path,
        title: &NoteTitle,
        description: &str,
        tags: &[String],
        now: OffsetDateTime,
    ) -> Result<Note, AppError> {
        Self::rewrite(note_path, now, |current| {
            note_html::set_details(current, title, description, tags)
        })
    }

    /// Builds the new file from the current one, keeps a history copy, sets
    /// `zlijanote:updated`, and replaces the file atomically. Nothing is written if `change`
    /// fails.
    fn rewrite(
        note_path: &Path,
        now: OffsetDateTime,
        change: impl FnOnce(&str) -> Result<String, AppError>,
    ) -> Result<Note, AppError> {
        let project_dir = Self::validate_note_path(note_path)?;
        let current = fs::read_to_string(note_path)?;
        let current_id = note_html::parse_metadata(&current)?.note_id;
        let content = change(&current)?;

        let history_dir = project_dir
            .join(HISTORY_DIRECTORY)
            .join(current_id.to_string());
        keep_history_copy(&history_dir, &current, now)?;

        let new_content = note_html::set_updated(&content, now)?;
        let mut temp_name = note_path.as_os_str().to_owned();
        temp_name.push(".tmp");
        let temp_path = PathBuf::from(temp_name);

        fs::write(&temp_path, &new_content)?;
        if let Err(e) = fs::rename(&temp_path, note_path) {
            let _ = fs::remove_file(&temp_path);
            return Err(e.into());
        }

        let metadata = note_html::parse_metadata(&new_content)?;
        Ok(Note::new(metadata, note_path.to_path_buf()))
    }

    /// Accepts only an existing `.html` file directly inside the `notes/` folder of a valid
    /// Project and returns that Project's folder. The frontend sends paths as strings, so
    /// this is the trust boundary.
    fn validate_note_path(note_path: &Path) -> Result<PathBuf, AppError> {
        if !note_path.exists() {
            return Err(AppError::NoteNotFound);
        }

        let has_parent_dir = note_path.components().any(|c| c == Component::ParentDir);
        let notes_dir = note_path.parent().ok_or(AppError::NotePathIsInvalid)?;
        let in_notes_dir = notes_dir.file_name().is_some_and(|n| n == NOTES_DIRECTORY);
        let project_dir = notes_dir.parent().ok_or(AppError::NotePathIsInvalid)?;
        let project_ok = ProjectRepository::open_project(project_dir).is_ok();

        if has_parent_dir || !note_path.is_file() || !is_html(note_path) {
            return Err(AppError::NotePathIsInvalid);
        }
        if !in_notes_dir || !project_ok {
            return Err(AppError::NotePathIsInvalid);
        }

        Ok(project_dir.to_path_buf())
    }
}

fn keep_history_copy(
    history_dir: &Path,
    current: &str,
    now: OffsetDateTime,
) -> Result<(), AppError> {
    fs::create_dir_all(history_dir)?;
    fs::write(history_dir.join(history_file_name(now)), current)?;

    // Names are fixed-width timestamps, so sorting them sorts oldest first.
    let mut copies: Vec<PathBuf> = fs::read_dir(history_dir)?
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| is_html(path))
        .collect();
    copies.sort();

    let excess = copies.len().saturating_sub(HISTORY_LIMIT);
    for old in &copies[..excess] {
        let _ = fs::remove_file(old);
    }

    Ok(())
}

fn history_file_name(now: OffsetDateTime) -> String {
    let now = now.to_offset(time::UtcOffset::UTC);
    format!(
        "{:04}{:02}{:02}T{:02}{:02}{:02}.{:09}Z.html",
        now.year(),
        u8::from(now.month()),
        now.day(),
        now.hour(),
        now.minute(),
        now.second(),
        now.nanosecond()
    )
}

fn is_html(path: &Path) -> bool {
    let ext = path.extension().unwrap_or_default();
    ext.eq_ignore_ascii_case("html")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::note::NoteTitle;
    use crate::domain::project::{ProjectMetadata, ProjectName};
    use crate::domain::workspace::WorkspaceName;
    use crate::infrastructure::workspace_repository::WorkspaceRepository;
    use tempfile::{tempdir, TempDir};
    use time::macros::datetime;
    use time::Duration;

    const T0: OffsetDateTime = datetime!(2026-12-05 10:00:00 UTC);

    fn project() -> (TempDir, Project) {
        let temp = tempdir().unwrap();
        let name = WorkspaceName::new("WS").unwrap();
        let workspace = WorkspaceRepository::create_workspace(temp.path(), name).unwrap();
        let name = ProjectName::new("Rust").unwrap();
        let metadata = ProjectMetadata::new(name, String::new(), T0);
        let project = ProjectRepository::create_project(&workspace, metadata).unwrap();
        (temp, project)
    }

    fn create(project: &Project, title: &str) -> Note {
        let title = NoteTitle::new(title).unwrap();
        let metadata = NoteMetadata::new(title, String::new(), T0);
        NoteRepository::create_note(project, metadata).unwrap()
    }

    fn history_count(project: &Project, note: &Note) -> usize {
        let id = note.metadata().note_id.to_string();
        let dir = project.path().join(HISTORY_DIRECTORY).join(id);
        fs::read_dir(dir).map(|d| d.count()).unwrap_or(0)
    }

    #[test]
    fn test_create_note_uses_slug_and_never_overwrites() {
        let (_temp, project) = project();

        let first = create(&project, "Rust Ownership");
        let second = create(&project, "rust ownership!");

        assert_eq!(first.path().file_name().unwrap(), "rust-ownership.html");
        assert_eq!(second.path().file_name().unwrap(), "rust-ownership-2.html");
        let (opened, _, _) = NoteRepository::open_note(first.path()).unwrap();
        assert_eq!(opened.metadata(), first.metadata());
    }

    #[test]
    fn test_list_notes_skips_foreign_files_and_sorts_by_updated() {
        let (_temp, project) = project();
        let older = create(&project, "Older");
        let newer = create(&project, "Newer");
        NoteRepository::save_note(newer.path(), "\n", "\n", T0 + Duration::hours(1)).unwrap();

        let notes_dir = project.path().join(NOTES_DIRECTORY);
        fs::write(notes_dir.join("plain.html"), "<html><body>hi</body></html>").unwrap();
        fs::write(notes_dir.join("readme.txt"), "not a note").unwrap();

        let titles: Vec<String> = NoteRepository::list_notes(&project)
            .unwrap()
            .iter()
            .map(|n| n.metadata().title.as_str().to_string())
            .collect();

        assert_eq!(titles, ["Newer", "Older"]);
        assert!(older.path().exists());
    }

    #[test]
    fn test_save_keeps_history_copy_and_only_changes_updated() {
        let (_temp, project) = project();
        let note = create(&project, "Note");
        let original = fs::read_to_string(note.path()).unwrap();
        let (html, css) = ("\n<p>  hello </p>\n", "p { color: red }");
        let later = T0 + Duration::minutes(5);

        let saved = NoteRepository::save_note(note.path(), html, css, later).unwrap();

        assert_eq!(saved.metadata().updated_at, later);
        let on_disk = fs::read_to_string(note.path()).unwrap();
        let edited = original
            .replace("<body>\n</body>", &format!("<body>{html}</body>"))
            .replace("<style>\n</style>", &format!("<style>{css}</style>"));
        let expected = edited.replace(
            r#""zlijanote:updated" content="2026-12-05T10:00:00Z""#,
            r#""zlijanote:updated" content="2026-12-05T10:05:00Z""#,
        );
        assert_eq!(on_disk, expected);
        assert_eq!(history_count(&project, &note), 1);
    }

    #[test]
    fn test_history_keeps_only_the_last_versions() {
        let (_temp, project) = project();
        let note = create(&project, "Note");
        for i in 1..=HISTORY_LIMIT as i64 + 2 {
            let at = T0 + Duration::seconds(i);
            NoteRepository::save_note(note.path(), "\n", "\n", at).unwrap();
        }

        assert_eq!(history_count(&project, &note), HISTORY_LIMIT);
    }

    #[test]
    fn test_save_refuses_invalid_html_or_css_and_keeps_the_file() {
        let (_temp, project) = project();
        let note = create(&project, "Note");
        let before = fs::read_to_string(note.path()).unwrap();

        let result = NoteRepository::save_note(note.path(), "<script></script>", "a {", T0);

        let Err(AppError::NoteContentIsInvalid(message)) = result else {
            panic!("expected invalid content, got {result:?}");
        };
        assert_eq!(
            message,
            "HTML line 1: <script> is not allowed\n\
             HTML line 1: </script> is not allowed\n\
             CSS line 1: \"{\" is never closed"
        );

        assert_eq!(fs::read_to_string(note.path()).unwrap(), before);
        assert_eq!(history_count(&project, &note), 0);
    }

    #[test]
    fn test_paths_outside_a_project_notes_folder_are_rejected() {
        let (temp, project) = project();
        let note = create(&project, "Note");
        let content = fs::read_to_string(note.path()).unwrap();

        let outside = temp.path().join("outside.html");
        fs::write(&outside, &content).unwrap();
        let project_file = project.path().join("project.zlija.json");

        assert!(matches!(
            NoteRepository::open_note(&outside),
            Err(AppError::NotePathIsInvalid)
        ));
        assert!(matches!(
            NoteRepository::save_note(&project_file, "", "", T0),
            Err(AppError::NotePathIsInvalid)
        ));
        assert!(matches!(
            NoteRepository::open_note(&project.path().join("notes/missing.html")),
            Err(AppError::NoteNotFound)
        ));
    }
}
