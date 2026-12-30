"""Calendar of the job search: days and Monday-to-Sunday weeks in Mexico City (spec 015)."""
from datetime import date, datetime, time, timedelta
from typing import Optional, Tuple
from zoneinfo import ZoneInfo

TZ = ZoneInfo("America/Mexico_City")


def now() -> datetime:
    return datetime.now(TZ)


def today() -> date:
    return now().date()


def local_date(moment: datetime) -> date:
    """Day in Mexico City; a naive datetime is read as UTC, as the database driver stores it."""
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=ZoneInfo("UTC"))
    return moment.astimezone(TZ).date()


def monday_of(day: date) -> date:
    return day - timedelta(days=day.weekday())


def bounds(first: date, last: date) -> Tuple[datetime, datetime]:
    """Half-open instant range covering the local days `first`..`last`."""
    return (
        datetime.combine(first, time.min, TZ),
        datetime.combine(last + timedelta(days=1), time.min, TZ),
    )


def weeks_between(first: date, last: date) -> list:
    start, weeks = monday_of(first), []
    while start <= last:
        weeks.append(start)
        start += timedelta(days=7)
    return weeks


# A trailing week with fewer days than this inside the plan is part of the previous one.
MIN_DAYS_OF_A_WEEK = 4


def plan_weeks(first: date, last: date) -> list:
    """(monday, last day) of each week of a plan; nothing of the period is left out."""
    mondays = weeks_between(first, last)
    if len(mondays) > 1 and (last - mondays[-1]).days + 1 < MIN_DAYS_OF_A_WEEK:
        mondays.pop()
        return [(m, m + timedelta(days=6)) for m in mondays[:-1]] + [(mondays[-1], last)]
    return [(m, m + timedelta(days=6)) for m in mondays]


def minutes_between(start: Optional[time], end: Optional[time]) -> int:
    if start is None or end is None:
        return 0
    return (end.hour * 60 + end.minute) - (start.hour * 60 + start.minute)
