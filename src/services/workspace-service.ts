import { invoke } from "@tauri-apps/api/core";

import type {
  AddDawTemplateInput,
  CreateWorkspaceInput,
  DawInstallation,
  DawTemplate,
  ProjectDetail,
} from "../types/projects";

export function listDawInstallations(): Promise<DawInstallation[]> {
  return invoke<DawInstallation[]>("list_daw_installations");
}

export function listDawTemplates(): Promise<DawTemplate[]> {
  return invoke<DawTemplate[]>("list_daw_templates");
}

export function addDawTemplate(input: AddDawTemplateInput): Promise<DawTemplate> {
  return invoke<DawTemplate>("add_daw_template", { input });
}

export function setDefaultDawTemplate(id: number): Promise<void> {
  return invoke("set_default_daw_template", { id });
}

export function removeDawTemplate(id: number): Promise<void> {
  return invoke("remove_daw_template", { id });
}

export function selectWorkspaceParent(): Promise<string | null> {
  return invoke<string | null>("select_workspace_parent");
}

export function selectWorkspaceTemplate(extension: string): Promise<string | null> {
  return invoke<string | null>("select_workspace_template", { extension });
}

export function createWorkspace(input: CreateWorkspaceInput): Promise<ProjectDetail> {
  return invoke<ProjectDetail>("create_workspace", { input });
}
