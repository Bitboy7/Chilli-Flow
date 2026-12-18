use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

use crate::{
    models::{
        AddDawTemplateInput, CreateWorkspaceInput, DawInstallation, DawTemplate, ProjectDetail,
    },
    scanner::normalize_extension,
    services::WorkspaceService,
    state::AppState,
};

#[tauri::command]
pub async fn list_daw_installations() -> Result<Vec<DawInstallation>, String> {
    tauri::async_runtime::spawn_blocking(WorkspaceService::installations)
        .await
        .map_err(|error| format!("No se pudo detectar los DAWs instalados: {error}"))
}

#[tauri::command]
pub fn list_daw_templates(state: State<'_, AppState>) -> Result<Vec<DawTemplate>, String> {
    WorkspaceService::templates(&state).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn add_daw_template(
    state: State<'_, AppState>,
    input: AddDawTemplateInput,
) -> Result<DawTemplate, String> {
    WorkspaceService::add_template(&state, input).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn set_default_daw_template(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    WorkspaceService::set_default_template(&state, id).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn remove_daw_template(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    WorkspaceService::remove_template(&state, id).map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn select_workspace_parent(app: AppHandle) -> Result<Option<String>, String> {
    let selected = tauri::async_runtime::spawn_blocking(move || {
        app.dialog().file().blocking_pick_folder()
    })
    .await
    .map_err(|error| format!("No se pudo abrir el selector: {error}"))?;
    selected
        .map(|path| path.into_path().map(|value| value.to_string_lossy().into_owned()))
        .transpose()
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn select_workspace_template(
    app: AppHandle,
    extension: String,
) -> Result<Option<String>, String> {
    let extension = normalize_extension(&extension)
        .ok_or_else(|| "La extensión del DAW no es válida".to_string())?;
    let filter = extension.trim_start_matches('.').to_string();
    let selected = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .add_filter("Plantilla del proyecto", &[filter.as_str()])
            .blocking_pick_file()
    })
    .await
    .map_err(|error| format!("No se pudo abrir el selector: {error}"))?;
    selected
        .map(|path| path.into_path().map(|value| value.to_string_lossy().into_owned()))
        .transpose()
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn create_workspace(
    state: State<'_, AppState>,
    input: CreateWorkspaceInput,
) -> Result<ProjectDetail, String> {
    WorkspaceService::create(&state, input).map_err(|error| error.to_string())
}
