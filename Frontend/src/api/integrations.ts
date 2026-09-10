import { apiFetch } from "./client";

export interface GoogleDriveSyncResult {
  success: boolean;
  message: string;
  synced_companies: number;
  synced_departments: number;
  synced_projects: number;
  synced_tasks: number;
  errors: string[];
}

export interface GoogleDriveConfigStatus {
  company_id: string;
  is_connected: boolean;
  connected_email: string | null;
  root_folder_id: string | null;
  root_folder_url: string | null;
  updated_at: string | null;
  verified?: boolean;
  verify_error?: string | null;
  resync?: GoogleDriveSyncResult | null;
}

export async function getGoogleDriveConfig(companyId: string): Promise<GoogleDriveConfigStatus> {
  return apiFetch(`/integrations/google-drive/config/?company_id=${companyId}`);
}

export interface UpdateGoogleDriveConfigInput {
  company_id: string;
  root_folder_id?: string;
  root_folder_url?: string;
  reset_existing_links?: boolean;
}

export async function updateGoogleDriveConfig(
  data: UpdateGoogleDriveConfigInput
): Promise<GoogleDriveConfigStatus> {
  return apiFetch("/integrations/google-drive/config/", {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function startGoogleDriveOAuth(companyId: string): Promise<{ auth_url: string }> {
  return apiFetch("/integrations/google-drive/oauth/start/", {
    method: "POST",
    body: JSON.stringify({ company_id: companyId }),
  });
}

export interface CompanyIntegrationSettings {
  company_id: string;
  google_calendar_id: string;
  is_calendar_connected: boolean;
  zalo_oa_id: string;
  has_zalo_token: boolean;
  is_zalo_connected: boolean;
  gsheet_id: string;
  gsheet_gid: string;
  is_gsheet_connected: boolean;
  mail_from: string;
  mail_display_name: string;
  mail_portal_base_url: string;
  is_mail_connected: boolean;
}

export function getCompanyIntegrationSettings(companyId: string): Promise<CompanyIntegrationSettings> {
  return apiFetch(`/settings/integrations/?company_id=${companyId}`);
}

export function updateCompanyIntegrationSettings(
  companyId: string,
  data: Partial<{
    google_calendar_id: string;
    zalo_oa_id: string;
    zalo_oa_token: string;
    gsheet_id: string;
    gsheet_gid: string;
    mail_from: string;
    mail_display_name: string;
    mail_portal_base_url: string;
  }>
): Promise<CompanyIntegrationSettings> {
  return apiFetch(`/settings/integrations/`, {
    method: "PATCH",
    body: JSON.stringify({ company_id: companyId, ...data }),
  });
}
