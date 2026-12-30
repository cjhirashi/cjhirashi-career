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


def minutes_between(start: Optional[time], end: Optional[time]) -> int:
    if start is None or end is None:
        return 0
    return (end.hour * 60 + end.minute) - (start.hour * 60 + start.minute)
