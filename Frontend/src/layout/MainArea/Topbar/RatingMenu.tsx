import { tr } from "@/i18n";
import { useEffect, useState, type RefObject } from "react";
import { useNavigate } from "react-router-dom";
import { Dropdown } from "../../../components/ui/Dropdown";
import { useAuth } from "../../../auth/AuthContext";
import { getMyRating, type MyRating } from "../../../api/scoring";
import { initialsFromName } from "../../../utils/color";

/**
 * RatingMenu
 * The top-bar rating card: real rating (likes/dislikes), level, points, rank,
 * progress to the next level, and the latest rewards and penalties.
 */
export interface RatingMenuProps {
  isOpen: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
}

const STAR = "M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z";

function Stars({ value }: { value: number }) {
  return (
    <span className="rm-stars" aria-label={tr("{{p0}} out of 5", { p0: value.toFixed(1) })}>
      {Array.from({ length: 5 }, (_, i) => {
        const fill = Math.max(0, Math.min(1, value - i)); // 0..1 of this star
        return (
          <svg key={i} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <defs>
              <clipPath id={`rm-star-${i}`}>
                <rect x="0" y="0" width={24 * fill} height="24" />
              </clipPath>
            </defs>
            <path d={STAR} className="rm-star-bg" />
            <path d={STAR} className="rm-star-fg" clipPath={`url(#rm-star-${i})`} />
          </svg>
        );
      })}
    </span>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function RatingMenu({ isOpen, onClose, anchorRef }: RatingMenuProps) {
  const { employee } = useAuth();
  const companyId = employee?.companies?.[0]?.id ?? null;
  const navigate = useNavigate();
  const [data, setData] = useState<MyRating | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!isOpen || !companyId) return;
    let alive = true;
    setError(false);
    getMyRating(companyId)
      .then((d) => alive && setData(d))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [isOpen, companyId]);

  const span = data && data.next_level_points != null ? Math.max(1, data.next_level_points - data.level_floor_points) : 1;
  const progress = data && data.next_level_points != null ? Math.min(100, ((data.points - data.level_floor_points) / span) * 100) : 100;

  return (
    <Dropdown isOpen={isOpen} onClose={onClose} anchorRef={anchorRef} className="rating-menu rm">
      <div onClick={(e) => e.stopPropagation()}>
        {!data && !error && <div className="rm-loading">{tr("Loading your rating…")}</div>}
        {error && <div className="rm-loading">{tr("Couldn't load your rating. Try again in a moment.")}</div>}
        {data && (
          <>
            <div className="rm-who">
              <span className="rm-ava">{initialsFromName(data.full_name)}</span>
              <span>
                <b>{data.full_name}</b>
                <small>{data.position_title || data.level_title || "—"}</small>
              </span>
            </div>

            <div className="rm-score">
              <Stars value={data.rating} />
              <div className="rm-figure">
                <b>{data.rating.toFixed(1)}</b>
                <span>/ 5</span>
              </div>
              <p className="rm-line">
                {tr("Level")}{" "}{data.level} · {data.points.toLocaleString("en-US")} {tr("points · Rank")}{" "}<b>#{data.rank}</b>/{data.rank_total}
              </p>
              <div className="rm-progress" aria-hidden="true">
                <i style={{ width: `${progress}%` }} />
              </div>
              <p className="rm-next">
                {data.next_level != null && data.next_level_points != null
                  ? tr("{{p0}}/{{p1}} points to Level {{p2}}", { p0: data.points.toLocaleString("en-US"), p1: data.next_level_points.toLocaleString("en-US"), p2: data.next_level })
                  : tr("Top level reached")}
              </p>
            </div>

            <div className="rm-tiles">
              <div className="rm-tile">
                <b className="is-good">{data.likes}</b>
                <small>{tr("Satisfied")}</small>
              </div>
              <div className="rm-tile">
                <b className="is-bad">{data.dislikes}</b>
                <small>{tr("Not satisfied")}</small>
              </div>
              <div className="rm-tile">
                <b>{data.satisfaction != null ? `${data.satisfaction}%` : "—"}</b>
                <small>{tr("Satisfaction")}</small>
              </div>
            </div>

            <div className="rm-tiles rm-tiles-pills">
              <span className="rm-pill is-good">{tr("Rewards +")}{data.reward_total}</span>
              <span className="rm-pill is-bad">{tr("Penalties −")}{data.penalty_total}</span>
              <span className="rm-pill">
                {tr("Net")}{" "}{data.net_adjustment >= 0 ? "+" : "−"}
                {Math.abs(data.net_adjustment)}
              </span>
            </div>

            <div className="rm-sec">{tr("Recent rewards / penalties")}</div>
            {data.recent.length === 0 ? (
              <p className="rm-empty">{tr("No rewards or penalties yet.")}</p>
            ) : (
              <ul className="rm-list">
                {data.recent.map((a) => (
                  <li key={a.id}>
                    <span className={`rm-dot ${a.kind === "reward" ? "is-good" : "is-bad"}`} aria-hidden="true" />
                    <span className="rm-reason">
                      <b>{a.reason}</b>
                      <small>
                        {formatDate(a.created_at)}
                        {a.created_by_name ? ` · ${a.created_by_name}` : ""}
                      </small>
                    </span>
                    <b className={a.kind === "reward" ? "is-good" : "is-bad"}>
                      {a.kind === "reward" ? "+" : "−"}
                      {a.points}
                    </b>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="rm-more"
              onClick={() => {
                onClose();
                navigate("/leaderboard");
              }}
            >
              {tr("Open leaderboard")}
            </button>
          </>
        )}
      </div>
    </Dropdown>
  );
}
