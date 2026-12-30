"""Value catalogs of the job-search plan (spec 015). Pure, no DB; shared by models, schemas and rules."""
from typing import Literal, get_args

GoalMetric = Literal[
    "vacancies_reviewed", "applications", "contacts_identified", "messages_sent", "new_conversations",
    "recruiters_approached", "companies_researched", "interviews", "hours",
]
GoalScope = Literal["week", "period"]
ApplicationChannel = Literal["cold", "relational", "recruiter", "inbound"]
ApplicationOrigin = Literal["manual", "rebuilt"]
Direction = Literal["out", "in"]
MessageState = Literal["draft", "approved", "sent", "discarded"]
MessageKind = Literal["first", "followup", "reply", "comment"]
ApplicationMessageKind = Literal["submission", "auto_ack", "human_reply", "rejection"]
InterviewState = Literal["scheduled", "done", "cancelled", "rescheduled"]

GOAL_METRICS = get_args(GoalMetric)
GOAL_SCOPES = get_args(GoalScope)

DEFAULT_MIN_FIT = 60


def sql_in(column: str, values) -> str:
    return f"{column} IN (" + ", ".join(f"'{v}'" for v in values) + ")"
