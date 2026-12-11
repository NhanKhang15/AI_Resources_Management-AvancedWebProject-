import { tr } from "@/i18n";
import { Button } from "../../../components/ui/Button";

/**
 * DriveConnectBanner
 * Banner nhắc kết nối Google Drive để đồng bộ folder/file dự án.
 * CSS gốc tham chiếu: .drive-bar, .drive-ico
 */
export interface DriveConnectBannerProps {
  onConnect?: () => void;
}

export function DriveConnectBanner({ onConnect }: DriveConnectBannerProps) {
  return (
    <div className="drive-bar">
      <span className="drive-ico">☁️</span>
      <span>
        <b>Google Drive</b> {tr("isn't connected. Connect it to sync project folders and files with the company Drive.")}
      </span>
      <Button variant="primary" size="sm" onClick={onConnect}>
        {tr("Connect Google Drive")}
      </Button>
    </div>
  );
}
