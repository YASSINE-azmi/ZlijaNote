use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use tauri::http::{header, Request, Response, StatusCode};
use time::OffsetDateTime;

use crate::application::asset_service::AssetService;
use crate::application::project_service::ProjectService;
use crate::commands::project_commands::ProjectResponse;

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ImportImageRequest {
    pub project_path: String,
    pub source_path: String,
}

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SavePastedImageRequest {
    pub project_path: String,
    /// File extension from the clipboard type, e.g. `png`.
    pub extension: String,
    // shortcut: bytes travel as a JSON number array (~4x the size); use a raw IPC body if
    // pasting large images feels slow.
    pub bytes: Vec<u8>,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ImageResponse {
    pub file_name: String,
    /// The `src` to write in a note, relative to the note's `notes/` folder.
    pub src: String,
}

impl From<String> for ImageResponse {
    fn from(file_name: String) -> Self {
        Self {
            src: format!("../assets/{file_name}"),
            file_name,
        }
    }
}

#[tauri::command]
pub fn import_image(request: ImportImageRequest) -> Result<ImageResponse, String> {
    let project = ProjectService::open_project(Path::new(&request.project_path))
        .map_err(|e| format!("Failed to open project: {}", e))?;
    let file_name = AssetService::import_image(&project, Path::new(&request.source_path))
        .map_err(|e| format!("Failed to add image: {}", e))?;
    Ok(file_name.into())
}

#[tauri::command]
pub fn save_pasted_image(request: SavePastedImageRequest) -> Result<ImageResponse, String> {
    let project = ProjectService::open_project(Path::new(&request.project_path))
        .map_err(|e| format!("Failed to open project: {}", e))?;
    let file_name = AssetService::save_pasted_image(&project, &request.extension, &request.bytes)
        .map_err(|e| format!("Failed to paste image: {}", e))?;
    Ok(file_name.into())
}

#[tauri::command]
pub fn set_project_banner(request: ImportImageRequest) -> Result<ProjectResponse, String> {
    let project = ProjectService::open_project(Path::new(&request.project_path))
        .map_err(|e| format!("Failed to open project: {}", e))?;
    let source = Path::new(&request.source_path);
    let project = AssetService::set_banner(&project, source, OffsetDateTime::now_utc())
        .map_err(|e| format!("Failed to set banner: {}", e))?;
    Ok(project.into())
}

/// Serves `zlija://localhost/<url-encoded project path>/assets/<file name>`, so notes keep
/// `../assets/x.png` and the canvas and Preview resolve it through a `<base>` (RFC-0007).
/// Anything else is a 404.
pub fn serve_asset(request: &Request<Vec<u8>>) -> Response<Vec<u8>> {
    let found = (|| {
        let mut parts = request.uri().path().trim_start_matches('/').split('/');
        let (project, folder, name) = (parts.next()?, parts.next()?, parts.next()?);
        if folder != "assets" || parts.next().is_some() {
            return None;
        }
        let decode = |s| percent_encoding::percent_decode_str(s).decode_utf8().ok();
        let path = AssetService::image_path(Path::new(&*decode(project)?), &decode(name)?).ok()?;
        Some((fs::read(&path).ok()?, mime_type(&path)))
    })();

    let response = match found {
        Some((bytes, mime)) => Response::builder()
            .header(header::CONTENT_TYPE, mime)
            .body(bytes),
        None => Response::builder()
            .status(StatusCode::NOT_FOUND)
            .body(Vec::new()),
    };
    response.unwrap_or_default()
}

fn mime_type(path: &Path) -> &'static str {
    let ext = path.extension().unwrap_or_default().to_string_lossy();
    match ext.to_ascii_lowercase().as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        _ => "application/octet-stream",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::project_service::CreateProjectInput;
    use crate::domain::workspace::WorkspaceName;
    use crate::infrastructure::workspace_repository::WorkspaceRepository;
    use tempfile::tempdir;

    fn get(uri: &str) -> Response<Vec<u8>> {
        serve_asset(&Request::get(uri).body(Vec::new()).unwrap())
    }

    #[test]
    fn test_pasted_image_is_served_and_nothing_else() {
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

        let image = save_pasted_image(SavePastedImageRequest {
            project_path: project_path.clone(),
            extension: "PNG".to_string(),
            bytes: b"png-bytes".to_vec(),
        })
        .unwrap();
        assert_eq!(image.src, "../assets/pasted.png");

        let encoded = percent_encoding::utf8_percent_encode(
            &project_path,
            percent_encoding::NON_ALPHANUMERIC,
        )
        .to_string();
        let ok = get(&format!("zlija://localhost/{encoded}/assets/pasted.png"));
        assert_eq!(ok.status(), StatusCode::OK);
        assert_eq!(ok.headers()[header::CONTENT_TYPE], "image/png");
        assert_eq!(ok.body(), b"png-bytes");

        for bad in [
            format!("zlija://localhost/{encoded}/assets/..%2Fproject.zlija.json"),
            format!("zlija://localhost/{encoded}/notes/pasted.png"),
            format!("zlija://localhost/{encoded}/assets/missing.png"),
            "zlija://localhost/".to_string(),
        ] {
            assert_eq!(get(&bad).status(), StatusCode::NOT_FOUND, "{bad}");
        }
    }
}
