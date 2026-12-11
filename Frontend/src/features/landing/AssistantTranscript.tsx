import { tr } from "@/i18n";
/**
 * AssistantTranscript
 * A sample conversation with the Ledgerly assistant, limited to what its
 * tools really do: list tasks, summarise a project, find colleagues, and
 * create tasks and meetings. Sample data, labelled as such.
 */
export function AssistantTranscript() {
  return (
    <div className="at" aria-label={tr("Sample assistant conversation")}>
      <div className="at-msg at-user">
        {tr("What's on my plate this week, and how is the website relaunch going?")}
      </div>
      <div className="at-msg at-bot">
        <p>{tr("You have three open tasks this week:")}</p>
        <ul className="at-records">
          <li><span className="at-code">TSK-0142</span> {tr("Q3 proposal for Minh Phat · due Fri")}</li>
          <li><span className="at-code">TSK-0150</span> {tr("Copy review with client · due Wed")}</li>
          <li><span className="at-code">TSK-0157</span> {tr("Analytics events · due Thu")}</li>
        </ul>
        <p>{tr("Website relaunch: 14 of 22 tasks done, 1 overdue (migrate blog posts, Son H.).")}</p>
      </div>
      <div className="at-msg at-user">{tr("Book 30 minutes with Thu Lan on Thursday at 2 pm to review the copy.")}</div>
      <div className="at-msg at-bot">
        <div className="at-action">
          <span className="at-action-tag">{tr("Created")}</span>
          <span><b>{tr("Meeting")}</b> {tr("Copy review · Thu 14:00–14:30 · you, Thu Lan")}</span>
        </div>
        <p>{tr("It's on both calendars now.")}</p>
      </div>
      <p className="at-note">{tr("Sample conversation")}</p>
    </div>
  );
}
