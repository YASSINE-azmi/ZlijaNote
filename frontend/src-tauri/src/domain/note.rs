//! Domain model for a note: a self-contained `.html` file inside a Project's `notes/` folder.

use std::path::{Path, PathBuf};
use time::OffsetDateTime;
use uuid::Uuid;

use crate::error::AppError;

pub const NOTE_SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NoteTitle(String);

impl NoteTitle {
    pub fn new(title: impl Into<String>) -> Result<Self, AppError> {
        let raw = title.into();
        let trimmed = raw.trim();

        if trimmed.is_empty() {
            return Err(AppError::NoteTitleIsEmpty);
        }

        Ok(Self(trimmed.to_string()))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }

    /// File-name stem for a new note: letters and digits of any language, lowercased,
    /// with every other run of characters turned into a single `-`.
    pub fn slug(&self) -> String {
        let mut slug = String::new();
        for c in self.0.chars() {
            if c.is_alphanumeric() {
                slug.extend(c.to_lowercase());
            } else if !slug.is_empty() && !slug.ends_with('-') {
                slug.push('-');
            }
        }

        let slug = slug.trim_end_matches('-');
        if slug.is_empty() {
            "note".to_string()
        } else {
            slug.to_string()
        }
    }
}

/// Tags as stored: trimmed, without commas (the separator in `zlijanote:tags`), no empty
/// ones, no duplicates (case-insensitive), in the order given.
pub fn clean_tags(tags: &[String]) -> Vec<String> {
    let mut clean: Vec<String> = Vec::new();
    for tag in tags.iter().flat_map(|t| t.split(',')).map(str::trim) {
        if !tag.is_empty() && !clean.iter().any(|c| c.to_lowercase() == tag.to_lowercase()) {
            clean.push(tag.to_string());
        }
    }
    clean
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NoteMetadata {
    pub schema_version: u32,
    pub note_id: Uuid,
    pub title: NoteTitle,
    pub description: String,
    pub tags: Vec<String>,
    pub created_at: OffsetDateTime,
    pub updated_at: OffsetDateTime,
}

impl NoteMetadata {
    pub fn new(title: NoteTitle, description: String, now: OffsetDateTime) -> Self {
        Self {
            schema_version: NOTE_SCHEMA_VERSION,
            note_id: Uuid::new_v4(),
            title,
            description,
            tags: Vec::new(),
            created_at: now,
            updated_at: now,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Note {
    metadata: NoteMetadata,
    path: PathBuf,
}

impl Note {
    pub fn new(metadata: NoteMetadata, path: PathBuf) -> Self {
        Self { metadata, path }
    }

    pub fn metadata(&self) -> &NoteMetadata {
        &self.metadata
    }

    pub fn path(&self) -> &Path {
        &self.path
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_note_title_is_trimmed_and_required() {
        assert_eq!(NoteTitle::new("  Rust  ").unwrap().as_str(), "Rust");
        assert!(matches!(
            NoteTitle::new("   "),
            Err(AppError::NoteTitleIsEmpty)
        ));
    }

    #[test]
    fn test_clean_tags() {
        let tags = [" rust ", "", "Rust", "web, css", "تعلم"].map(String::from);
        assert_eq!(clean_tags(&tags), ["rust", "web", "css", "تعلم"]);
    }

    #[test]
    fn test_slug_rules() {
        let slug = |t: &str| NoteTitle::new(t).unwrap().slug();

        assert_eq!(slug("Rust Ownership"), "rust-ownership");
        assert_eq!(slug("  C++ / Traits: part 2!  "), "c-traits-part-2");
        assert_eq!(slug("ملاحظات Rust"), "ملاحظات-rust");
        assert_eq!(slug("!!!"), "note");
        assert_eq!(slug("../etc/passwd"), "etc-passwd");
    }
}
