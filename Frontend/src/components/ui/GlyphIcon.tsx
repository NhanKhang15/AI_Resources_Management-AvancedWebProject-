import { Icon, type IconName } from "./Icon";

/**
 * GlyphIcon
 * Renders legacy emoji icon keys with the app's own SVG icon set, so tiles
 * and avatars use one consistent stroke instead of platform emoji.
 */
const GLYPH_TO_ICON: Record<string, IconName> = {
  "⏰": "clock",
  "📌": "calendar",
  "📅": "calendar",
  "🗓️": "calendar",
  "🗂️": "projects",
  "📁": "projects",
  "📂": "projects",
  "🖐️": "tasks",
  "✋": "tasks",
  "✅": "tasks",
  "☑️": "tasks",
  "👥": "people",
  "🌱": "recruitment",
  "📞": "clients",
  "🤝": "clients",
  "📈": "performance",
  "📉": "performance",
  "💰": "payroll",
  "💵": "payroll",
  "➖": "time",
  "🔧": "settings",
  "🏢": "dashboard",
  "🤖": "assistant",
  "🙂": "user",
};

export function GlyphIcon({ glyph, size = 20 }: { glyph: string; size?: number }) {
  const name = GLYPH_TO_ICON[glyph];
  if (!name) return <>{glyph}</>;
  return <Icon name={name} size={size} />;
}
