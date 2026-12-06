mod application;
mod commands;
mod domain;
mod error;
mod infrastructure;

#[tauri::command]
fn get_backend_status() -> String {
    "Backend is running".to_string()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_log::Builder::new().build())
        .register_uri_scheme_protocol("zlija", |_ctx, request| {
            commands::asset_commands::serve_asset(&request)
        })
        .invoke_handler(tauri::generate_handler![
            get_backend_status,
            commands::app_config_commands::load_app_config,
            commands::app_config_commands::set_theme,
            commands::asset_commands::import_image,
            commands::asset_commands::save_pasted_image,
            commands::asset_commands::set_project_banner,
            commands::workspace_commands::create_workspace,
            commands::workspace_commands::open_workspace,
            commands::project_commands::create_project,
            commands::project_commands::list_projects,
            commands::project_commands::open_project,
            commands::project_commands::set_note_pinned,
            commands::project_commands::backup_project,
            commands::note_commands::create_note,
            commands::note_commands::list_notes,
            commands::note_commands::open_note,
            commands::note_commands::save_note,
            commands::note_commands::update_note_details,
            commands::note_commands::trash_note,
            commands::note_commands::list_trash,
            commands::note_commands::restore_note,
            commands::note_commands::delete_note_forever,
            commands::note_commands::list_note_history,
            commands::note_commands::open_note_version,
            commands::note_commands::restore_note_version
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
