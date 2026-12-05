//! Reads and writes the ZlijaNote metadata stored in a note's `<head>` (RFC-0004).
//!
//! shortcut: a focused reader for `<title>` and `<meta name content>` only, not a full
//! HTML parser (e.g. a `<meta>` inside a comment is still read); replace with a real
//! parser when milestone 6 adds the HTML whitelist.

use std::collections::HashMap;
use std::ops::Range;

use time::format_description::well_known::Rfc3339;
use time::OffsetDateTime;
use uuid::Uuid;

use crate::domain::note::{NoteMetadata, NoteTitle, NOTE_SCHEMA_VERSION};
use crate::error::AppError;

const META_SCHEMA: &str = "zlijanote:schema";
const META_ID: &str = "zlijanote:id";
const META_CREATED: &str = "zlijanote:created";
const META_UPDATED: &str = "zlijanote:updated";
const META_TAGS: &str = "zlijanote:tags";
const META_DESCRIPTION: &str = "description";

/// The skeleton of a new, blank note.
pub fn render_new_note(metadata: &NoteMetadata) -> Result<String, AppError> {
    Ok(format!(
        r#"<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<meta name="{META_DESCRIPTION}" content="{description}">
<meta name="{META_SCHEMA}" content="{schema}">
<meta name="{META_ID}" content="{id}">
<meta name="{META_CREATED}" content="{created}">
<meta name="{META_UPDATED}" content="{updated}">
<meta name="{META_TAGS}" content="{tags}">
<style>
</style>
</head>
<body>
</body>
</html>
"#,
        title = escape(metadata.title.as_str()),
        description = escape(&metadata.description),
        schema = metadata.schema_version,
        id = metadata.note_id,
        created = format_time(metadata.created_at)?,
        updated = format_time(metadata.updated_at)?,
        tags = escape(&metadata.tags.join(", ")),
    ))
}

/// Reads the note metadata from an HTML document.
pub fn parse_metadata(content: &str) -> Result<NoteMetadata, AppError> {
    let head = head_range(content);
    let metas: HashMap<String, String> = meta_tags(content, head.clone())
        .into_iter()
        .map(|meta| (meta.name, unescape(&content[meta.content])))
        .collect();

    let schema_version: u32 = metas
        .get(META_SCHEMA)
        .and_then(|v| v.trim().parse().ok())
        .ok_or(AppError::NoteMetadataIsInvalid)?;
    if schema_version != NOTE_SCHEMA_VERSION {
        return Err(AppError::UnsupportedNoteSchema);
    }

    let note_id = metas
        .get(META_ID)
        .and_then(|v| Uuid::parse_str(v.trim()).ok())
        .ok_or(AppError::NoteMetadataIsInvalid)?;

    let title = title_text(content, head)
        .ok_or(AppError::NoteMetadataIsInvalid)
        .and_then(|t| NoteTitle::new(t).map_err(|_| AppError::NoteMetadataIsInvalid))?;

    let time_of = |name: &str| {
        metas
            .get(name)
            .and_then(|v| OffsetDateTime::parse(v.trim(), &Rfc3339).ok())
            .ok_or(AppError::NoteMetadataIsInvalid)
    };

    let tags = metas
        .get(META_TAGS)
        .map(|v| {
            v.split(',')
                .map(str::trim)
                .filter(|t| !t.is_empty())
                .map(String::from)
                .collect()
        })
        .unwrap_or_default();

    Ok(NoteMetadata {
        schema_version,
        note_id,
        title,
        description: metas.get(META_DESCRIPTION).cloned().unwrap_or_default(),
        tags,
        created_at: time_of(META_CREATED)?,
        updated_at: time_of(META_UPDATED)?,
    })
}

/// Returns `content` with only the `zlijanote:updated` value replaced; nothing else changes.
pub fn set_updated(content: &str, updated_at: OffsetDateTime) -> Result<String, AppError> {
    let meta = meta_tags(content, head_range(content))
        .into_iter()
        .find(|meta| meta.name == META_UPDATED)
        .ok_or(AppError::NoteMetadataIsInvalid)?;

    let mut result = content.to_string();
    result.replace_range(meta.content, &format_time(updated_at)?);
    Ok(result)
}

fn format_time(time: OffsetDateTime) -> Result<String, AppError> {
    time.format(&Rfc3339)
        .map_err(|_| AppError::NoteMetadataIsInvalid)
}

fn escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

fn unescape(text: &str) -> String {
    text.replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&apos;", "'")
        .replace("&amp;", "&")
}

/// Byte range of the `<head>` element, or of the whole document if there is none.
fn head_range(content: &str) -> Range<usize> {
    let lower = content.to_ascii_lowercase();
    let start = lower.find("<head").unwrap_or(0);
    let end = lower[start..]
        .find("</head")
        .map(|i| start + i)
        .unwrap_or(content.len());
    start..end
}

fn title_text(content: &str, head: Range<usize>) -> Option<String> {
    let lower = content.to_ascii_lowercase();
    let open = head.start + lower[head.clone()].find("<title")?;
    let text_start = open + lower[open..].find('>')? + 1;
    let text_end = text_start + lower[text_start..].find("</title")?;
    Some(unescape(content[text_start..text_end].trim()))
}

struct MetaTag {
    /// Lowercased `name` attribute.
    name: String,
    /// Byte range of the raw `content` attribute value, without quotes.
    content: Range<usize>,
}

fn meta_tags(content: &str, head: Range<usize>) -> Vec<MetaTag> {
    let lower = content.to_ascii_lowercase();
    let mut tags = Vec::new();
    let mut pos = head.start;

    while let Some(i) = lower[pos..head.end].find("<meta") {
        let attrs_start = pos + i + "<meta".len();
        let Some(close) = lower[attrs_start..head.end].find('>') else {
            break;
        };
        let attrs_end = attrs_start + close;

        let attrs = attributes(content, attrs_start..attrs_end);
        let name = attrs
            .iter()
            .find(|(n, _)| n == "name")
            .map(|(_, v)| content[v.clone()].trim().to_ascii_lowercase());
        let value = attrs
            .iter()
            .find(|(n, _)| n == "content")
            .map(|(_, v)| v.clone());
        if let (Some(name), Some(content)) = (name, value) {
            tags.push(MetaTag { name, content });
        }

        pos = attrs_end + 1;
    }

    tags
}

/// Attributes inside a tag as (lowercased name, byte range of the unquoted value).
fn attributes(content: &str, range: Range<usize>) -> Vec<(String, Range<usize>)> {
    let bytes = content.as_bytes();
    let mut attrs = Vec::new();
    let mut i = range.start;

    let is_space = |b: u8| b.is_ascii_whitespace() || b == b'/';

    while i < range.end {
        while i < range.end && is_space(bytes[i]) {
            i += 1;
        }
        let name_start = i;
        while i < range.end && !is_space(bytes[i]) && bytes[i] != b'=' {
            i += 1;
        }
        if name_start == i {
            break;
        }
        let name = content[name_start..i].to_ascii_lowercase();

        while i < range.end && bytes[i].is_ascii_whitespace() {
            i += 1;
        }
        if i >= range.end || bytes[i] != b'=' {
            attrs.push((name, i..i));
            continue;
        }
        i += 1;
        while i < range.end && bytes[i].is_ascii_whitespace() {
            i += 1;
        }

        let value = if i < range.end && (bytes[i] == b'"' || bytes[i] == b'\'') {
            let quote = bytes[i];
            let start = i + 1;
            let end = content[start..range.end]
                .bytes()
                .position(|b| b == quote)
                .map(|p| start + p)
                .unwrap_or(range.end);
            i = (end + 1).min(range.end);
            start..end
        } else {
            let start = i;
            while i < range.end && !bytes[i].is_ascii_whitespace() {
                i += 1;
            }
            start..i
        };

        attrs.push((name, value));
    }

    attrs
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::macros::datetime;

    fn sample() -> NoteMetadata {
        let mut metadata = NoteMetadata::new(
            NoteTitle::new("Rust <Ownership> & \"Borrowing\"").unwrap(),
            "Moves, borrows & lifetimes".to_string(),
            datetime!(2026-12-05 21:30:00 UTC),
        );
        metadata.tags = vec!["rust".into(), "notes".into()];
        metadata
    }

    #[test]
    fn test_render_then_parse_round_trip() {
        let metadata = sample();
        let html = render_new_note(&metadata).unwrap();

        let title = "<title>Rust &lt;Ownership&gt; &amp; &quot;Borrowing&quot;</title>";
        assert!(html.contains(title));
        assert!(html.contains(r#"content="2026-12-05T21:30:00Z""#));
        assert_eq!(parse_metadata(&html).unwrap(), metadata);
    }

    #[test]
    fn test_parse_tolerates_hand_edited_head() {
        let html = r#"<!doctype html><HTML><HEAD>
            <TITLE> My note </TITLE>
            <meta content='1' NAME='zlijanote:schema'/>
            <meta name=zlijanote:id content=550e8400-e29b-41d4-a716-446655440000>
            <meta name="zlijanote:created"   content="2026-01-01T00:00:00Z" >
            <meta name="zlijanote:updated" content="2026-01-02T00:00:00Z">
            </HEAD><body><meta name="description" content="not in head"></body></HTML>"#;

        let metadata = parse_metadata(html).unwrap();

        assert_eq!(metadata.title.as_str(), "My note");
        assert_eq!(metadata.description, "");
        assert!(metadata.tags.is_empty());
        assert_eq!(metadata.updated_at, datetime!(2026-01-02 00:00:00 UTC));
    }

    #[test]
    fn test_parse_rejects_missing_or_unsupported_metadata() {
        let html = render_new_note(&sample()).unwrap();
        let untitled = html.replace(&escape(sample().title.as_str()), "");

        assert!(matches!(
            parse_metadata("<html><head><title>x</title></head></html>"),
            Err(AppError::NoteMetadataIsInvalid)
        ));
        assert!(matches!(
            parse_metadata(&html.replace(r#"content="1""#, r#"content="2""#)),
            Err(AppError::UnsupportedNoteSchema)
        ));
        assert!(matches!(
            parse_metadata(&untitled),
            Err(AppError::NoteMetadataIsInvalid)
        ));
    }

    #[test]
    fn test_set_updated_changes_only_that_value() {
        let html = render_new_note(&sample()).unwrap().replace(
            "<body>\n</body>",
            "<body>\n<p class='x'>  keep   me </p>\n</body>",
        );

        let updated = set_updated(&html, datetime!(2027-01-01 08:00:00 UTC)).unwrap();

        assert_eq!(
            updated,
            html.replacen(
                r#"name="zlijanote:updated" content="2026-12-05T21:30:00Z""#,
                r#"name="zlijanote:updated" content="2027-01-01T08:00:00Z""#,
                1
            )
        );
        assert_eq!(
            parse_metadata(&updated).unwrap().updated_at,
            datetime!(2027-01-01 08:00:00 UTC)
        );
    }
}
