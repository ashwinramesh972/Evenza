"""Demo data so the app has something to look at: `flask seed-demo` (and `--reset` to remove it).

Users are registered through auth-service (so their passwords work for logging in); everything else goes straight
into Evenza's database. Every demo account uses an @demo.evenza.dev email — that's how --reset finds the data.
Run it inside the backend container:  docker compose exec backend flask --app wsgi seed-demo
"""

import json
import random
import secrets
import string
import urllib.error
import urllib.request
import uuid
from datetime import timedelta
from decimal import Decimal

from flask import current_app

from app.extensions import db
from app.modules.approvals.models import EventReviewCheck, HostFlag
from app.modules.approvals.service import approval_service
from app.modules.community.models import Comment, Post, PostLike
from app.modules.events.models import Event, EventStatus
from app.modules.notifications.models import Notification
from app.modules.participants.models import Participant, TicketStatus
from app.modules.profiles.models import Profile
from app.modules.reviews.models import Review
from app.shared import notify
from app.shared.models import utcnow

PASSWORD = "Evenza@2026"
DOMAIN = "demo.evenza.dev"

HOSTS = [
    ("maya", "Maya Nair", "Kochi",
     "I host small live-music nights around Fort Kochi. Good sound, good people, no VIP rope."),
    ("rahul", "Rahul Menon", "Trivandrum",
     "Engineer at a Technopark startup. I run the monthly founders' mixer and Python Kerala."),
    ("anjali", "Anjali Krishnan", "Kozhikode",
     "Home cook turned teacher. Malabar food, spice walks and the odd beach cleanup."),
    ("joseph", "Joseph Mathew", "Munnar",
     "Trek leader in the Idukki hills for nine years. Early starts, small groups."),
]
GUESTS = [
    ("neha", "Neha Joseph", "Kochi"), ("arjun", "Arjun Pillai", "Kochi"), ("sara", "Sara Thomas", "Thrissur"),
    ("vivek", "Vivek Das", "Trivandrum"), ("fathima", "Fathima Rasheed", "Kozhikode"),
    ("kiran", "Kiran Varghese", "Kottayam"),
    ("divya", "Divya Suresh", "Kochi"), ("aditya", "Aditya Nambiar", "Kannur"), ("meera", "Meera Iyer", "Trivandrum"),
    ("rohan", "Rohan George", "Alappuzha"),
]

# host, title, type, days from now, hours long, venue, city, capacity, price (None = free), state, description
EVENTS = [
    ("maya", "Fort Kochi Jazz Night", "concert", 3, 3, "Kashi Art Cafe", "Kochi", 40, 499, "live",
     "A jazz trio from Bangalore plays two sets in the courtyard. Doors open at 6:30, music at 7. Food counter open."),
    ("maya", "Sunday Acoustic Session", "concert", 9, 2, "Pepper House", "Kochi", 6, None, "full",
     "Six seats, two guitars, no microphones. Bring a song if you'd like to play one."),
    ("maya", "Backwater Jazz Cruise", "concert", -10, 3, "Marine Drive jetty", "Kochi", 20, 899, "done",
     "Sunset on the backwaters with a quartet on the upper deck. Boards at the Marine Drive jetty."),
    ("maya", "Open Mic at Kashi", "concert", 20, 3, "Kashi Art Cafe", "Kochi", 30, None, "draft",
     "Five-minute slots for poetry, music and comedy. Sign-up sheet at the door."),
    ("rahul", "Trivandrum Startup Mixer", "meetup", 5, 3, "Technopark Phase 3", "Trivandrum", 80, None, "live",
     "Monthly mixer for founders, engineers and people thinking about starting something. Short demos at 7."),
    ("rahul", "Python Kerala: Async Flask in Production", "workshop", 12, 3, "Kerala Startup Mission", "Trivandrum",
     30, None, "live", "Hands-on: background jobs with Celery, row locks, and what breaks under load. Bring a laptop."),
    ("rahul", "Founders' Breakfast", "meetup", 7, 2, "The Grand Hotel", "Trivandrum", 12, None, "private",
     "Invite only. Twelve founders, one long table, no slides."),
    ("rahul", "Product Teardown Night", "meetup", 4, 2, "Technopark Phase 1", "Trivandrum", 40, None, "cancelled",
     "We take a popular app apart screen by screen."),
    ("anjali", "Malabar Biryani Masterclass", "class", 6, 4, "Anjali's Kitchen Studio", "Kozhikode", 15, 1200, "live",
     "Dum biryani from scratch, the Thalassery way. You cook, you eat, you take the leftovers home."),
    ("anjali", "Kozhikode Beach Cleanup", "other", 2, 3, "Kozhikode Beach, near the lighthouse", "Kozhikode", 50, None,
     "live", "Gloves and bags provided. Tea and pazhampori after."),
    ("anjali", "Mappila Songs Evening", "concert", -20, 3, "Town Hall", "Kozhikode", 60, None, "done",
     "An evening of Mappila pattu with a local troupe."),
    ("anjali", "Spice Market Walk", "workshop", 4, 2, "Big Bazaar Road", "Kozhikode", 12, 300, "pending",
     "Two hours through the old spice market with tastings."),
    ("joseph", "Sunrise Trek to Kolukkumalai", "sports", 8, 6, "Suryanelli pickup point", "Munnar", 12, 650, "live",
     "Jeep at 4 a.m. to the highest tea estate in the world, then a short walk to the viewpoint for sunrise."),
    ("joseph", "Monsoon Photography Walk", "workshop", 15, 4, "Munnar town bus stand", "Munnar", 15, None, "live",
     "Waterfalls, mist and tea rows. Any camera works, phones included."),
    ("joseph", "Night Sky at Ramakkalmedu", "other", -5, 4, "Ramakkalmedu viewpoint", "Idukki", 20, None, "done",
     "Telescope, warm tea and the Milky Way if the clouds behave."),
    ("joseph", "Three-Day Meesapulimala Expedition", "sports", 18, 60, "Rhodo Valley base camp", "Munnar", 10, 7500,
     "pending", "Tents, meals, forest permits and two guides for the second-highest peak in the Western Ghats."),
]

REVIEWS = ["Best evening I've had in months.", "Great music, the boat got a bit crowded.", "", "Would go again.",
           "Sound was patchy at the back.", "Lovely host, everything on time.", "Worth the early start."]
POSTS = [
    ("neha", "Anyone going to the jazz night on Thursday? Looking for a ride from Edappally.", "Fort Kochi Jazz Night"),
    ("vivek", "First startup mixer for me. What do people usually bring, a deck or just business cards?",
     "Trivandrum Startup Mixer"),
    ("fathima", "The biryani class last month was so good I'm going again. Anjali's onions are a religion.", None),
    ("kiran", "Kolukkumalai sunrise trek — is it OK for someone who hasn't trekked before?",
     "Sunrise Trek to Kolukkumalai"),
    ("sara", "Photos from the Night Sky evening are up on my profile. Saturn was unreal.", None),
    ("divya", "Does anyone know a good place for coffee near Kashi before the show?", None),
]
# people who show the other sides of the app (no events, no tickets, banned)
ADMIN = ("admin", "Asha Admin")
NEWCOMERS = [  # key, name, city, role — signed up, haven't done anything yet (empty states)
    ("nikhil", "Nikhil Raj", "Kochi", "creator"),
    ("lakshmi", "Lakshmi Menon", "Palakkad", "joiner"),
]
BANNED = [  # key, name, city, ban reason, appeal message (None = no appeal)
    ("sameer", "Sameer Khan", "Kochi", "Abusive comments on two events",
     "I'm sorry about the comments on the jazz night thread. I was angry about a refund and took it out on people. "
     "It won't happen again."),
    ("deals", "Quick Deals Kerala", "Kochi", "Posting spam links in the community feed", None),
]

COMMENTS = ["I can give you a lift, message me", "Just yourself honestly", "Same here",
            "Totally doable, it's mostly the jeep", "Try Loafers Corner", "Count me in", "Saw them, beautiful"]


class AuthError(RuntimeError):
    pass


def _auth_base():
    # auth-service lives wherever its JWKS does (http://auth:5000 inside docker compose)
    return current_app.config["AUTH_JWKS_URL"].split("/.well-known")[0].rstrip("/")


def _post(path, body, token=None, method="POST"):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{_auth_base()}{path}", data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=15) as res:
            return res.status, json.loads(res.read())
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read() or b"{}")
    except OSError as err:
        raise AuthError(f"can't reach auth-service at {_auth_base()} ({err})") from err


def _admin_token():
    """Logs in as the demo admin (made with auth-service's create-admin). None if there isn't one."""
    status, body = _post("/login", {"email": f"{ADMIN[0]}@{DOMAIN}", "password": PASSWORD})
    if status != 200 or "admin" not in (body["data"]["user"].get("roles") or []):
        return None
    return body["data"]["access_token"]


def _find(email, admin):
    """A banned user can't log in, so the admin looks them up instead."""
    if not admin:
        return None
    status, body = _post(f"/users?search={email}", None, token=admin, method="GET")
    users = (body.get("data") or {}).get("users") or [] if status == 200 else []
    return next((u for u in users if u["email"] == email), None)


def _account(key, name, role, admin=None):
    """Registers the demo user, or logs in if they already exist. Returns (id, name, email, joined_at)."""
    email = f"{key}@{DOMAIN}"
    status, body = _post("/register", {"email": email, "full_name": name, "password": PASSWORD, "role": role})
    if status not in (200, 201):
        status, body = _post("/login", {"email": email, "password": PASSWORD})
    user = body["data"]["user"] if status in (200, 201) else _find(email, admin)
    if not user:
        raise AuthError(f"{email}: {body.get('message', status)}")
    return uuid.UUID(user["id"]), user["full_name"], email, user.get("created_at")


def _ban_and_appeal(people, admin, echo):
    if not admin:
        echo(f"  no admin yet, so nobody is banned. Create {ADMIN[0]}@{DOMAIN} (see the README) and run this again")
        return
    for key, _name, _city, reason, appeal in BANNED:
        _post(f"/users/{people[key][0]}/ban", {"reason": reason}, token=admin)  # already banned is fine
        if appeal:  # one open appeal at a time, so a second run changes nothing
            _post("/appeals", {"email": people[key][2], "password": PASSWORD, "message": appeal})
    echo(f"  {len(BANNED)} users banned, 1 appeal waiting for the admin")


def _code():
    return "".join(secrets.choice(string.ascii_uppercase + "23456789") for _ in range(6))


def reset(echo):
    """Removes everything the demo seed created in Evenza (the auth accounts stay — log in or re-seed with them)."""
    admin, ids = _admin_token(), []
    keys = [h[0] for h in HOSTS] + [g[0] for g in GUESTS] + [n[0] for n in NEWCOMERS] + [b[0] for b in BANNED]
    for key in keys:
        email = f"{key}@{DOMAIN}"
        status, body = _post("/login", {"email": email, "password": PASSWORD})
        user = body["data"]["user"] if status == 200 else _find(email, admin)
        if user:  # accounts that were never created have nothing to clean up
            ids.append(uuid.UUID(user["id"]))
    if not ids:
        return 0
    q = db.session.query
    events = [e.id for e in q(Event).filter(Event.creator_id.in_(ids)).all()]
    posts = [p.id for p in q(Post).filter(Post.user_id.in_(ids)).all()]
    gone = {"synchronize_session": False}
    q(PostLike).filter(PostLike.user_id.in_(ids) | PostLike.post_id.in_(posts)).delete(**gone)
    q(Comment).filter(Comment.user_id.in_(ids) | Comment.post_id.in_(posts)).delete(**gone)
    q(Post).filter(Post.id.in_(posts)).delete(**gone)
    q(Review).filter(Review.user_id.in_(ids) | Review.event_id.in_(events)).delete(**gone)
    q(Participant).filter(Participant.user_id.in_(ids) | Participant.event_id.in_(events)).delete(**gone)
    q(EventReviewCheck).filter(EventReviewCheck.event_id.in_(events)).delete(**gone)
    q(HostFlag).filter(HostFlag.creator_id.in_(ids)).delete(**gone)
    q(Event).filter(Event.id.in_(events)).delete(**gone)
    q(Notification).filter(Notification.user_id.in_(ids)).delete(**gone)
    q(Profile).filter(Profile.user_id.in_(ids)).delete(**gone)
    db.session.commit()
    return len(events)


def seed(echo):
    rnd = random.Random(2026)  # same data every time
    now = utcnow()

    admin = _admin_token()
    people = {}
    for key, name, city, bio in HOSTS:
        people[key] = (*_account(key, name, "creator", admin), city, bio)
    for key, name, city in GUESTS:
        people[key] = (*_account(key, name, "joiner", admin), city, None)
    for key, name, city, role in NEWCOMERS:
        people[key] = (*_account(key, name, role, admin), city, None)
    for key, name, city, *_ in BANNED:
        people[key] = (*_account(key, name, "joiner", admin), city, None)
    echo(f"  {len(people)} accounts ready in auth-service")

    host_ids = [people[k][0] for k, *_ in HOSTS]
    if db.session.query(Event).filter(Event.creator_id.in_(host_ids)).first():
        _ban_and_appeal(people, admin, echo)  # in case the admin was created after the first run
        echo("  demo events already exist — run with --reset first to start over")
        return False

    for uid, name, _email, _joined, city, bio in people.values():
        profile = db.session.get(Profile, uid) or Profile(user_id=uid, display_name=name)
        profile.display_name, profile.city, profile.bio = name, city, bio
        profile.member_since = now - timedelta(days=rnd.randint(40, 400))
        db.session.add(profile)
    db.session.flush()
    for key in [n[0] for n in NEWCOMERS]:  # joined yesterday
        db.session.get(Profile, people[key][0]).member_since = now - timedelta(days=1)

    approval_service.seed_rules()
    guests = [k for k, *_ in GUESTS]
    made, tickets_made, notes = {}, 0, 0

    def ticket(event, key, status, *, paid=False, checked_in=False, waitlist=None, held=None, when=None):
        uid, name, email, *_ = people[key]
        confirmed = status == TicketStatus.CONFIRMED
        t = Participant(event_id=event.id, user_id=uid, user_name=name, user_email=email, status=status,
                        waitlist_position=waitlist, held_until=held,
                        confirmed_at=(when or now - timedelta(days=2)) if confirmed else None,
                        payment_ref=f"demo_{uuid.uuid4().hex[:10]}" if paid and confirmed else None,
                        checked_in_at=event.starts_at + timedelta(minutes=rnd.randint(-20, 40)) if checked_in else None)
        t.created_at = when or now - timedelta(days=rnd.randint(1, 6), hours=rnd.randint(0, 20))
        db.session.add(t)
        return t

    for host, title, kind, days, hours, venue, city, cap, price, state, desc in EVENTS:
        uid, hname, *_ = people[host]
        # varied local start times (UTC hour + 5:30 = IST): 6:30 a.m. for treks and walks, evenings for the rest
        hour = 1 if kind == "sports" else rnd.choice([4, 8, 11, 12, 13, 14])
        starts = (now + timedelta(days=days)).replace(hour=hour, minute=0, second=0, microsecond=0)
        e = Event(creator_id=uid, creator_name=hname, creator_joined_at=now - timedelta(days=200), title=title,
                  description=desc, type=kind, starts_at=starts, ends_at=starts + timedelta(hours=hours), venue=venue,
                  city=city, capacity=cap, is_paid=price is not None, price=Decimal(price) if price else None,
                  currency="INR", visibility="private" if state == "private" else "public",
                  code=_code() if state == "private" else None)
        e.created_at = now - timedelta(days=max(-days, 0) + rnd.randint(5, 15))
        if state == "draft":
            e.status = EventStatus.DRAFT
        elif state == "pending":
            e.status = EventStatus.PENDING
            e.submitted_at = now - timedelta(hours=rnd.randint(2, 30))
        else:
            e.status = EventStatus.APPROVED
            e.submitted_at = e.created_at + timedelta(hours=1)
            e.decided_at = e.submitted_at + timedelta(hours=3)
            e.decided_by = "auto"
        db.session.add(e)
        db.session.flush()
        made[title] = e
        pool = rnd.sample(guests, len(guests))

        if state in ("live", "private"):
            for key in pool[: min(cap - 1, rnd.randint(3, 8))]:
                ticket(e, key, TicketStatus.CONFIRMED, paid=e.is_paid)
                tickets_made += 1
            if e.is_paid:
                ticket(e, pool[-1], TicketStatus.PENDING_PAYMENT, held=now + timedelta(minutes=8))
                tickets_made += 1
        elif state == "full":
            for key in pool[:cap]:
                ticket(e, key, TicketStatus.CONFIRMED)
            for pos, key in enumerate(pool[cap:cap + 2], start=1):
                ticket(e, key, TicketStatus.WAITLISTED, waitlist=pos)
            tickets_made += cap + 2
        elif state == "done":
            went = pool[: rnd.randint(5, 8)]
            for key in went:
                ticket(e, key, TicketStatus.CONFIRMED, paid=e.is_paid, checked_in=key != went[-1],
                       when=e.starts_at - timedelta(days=rnd.randint(2, 9)))
                tickets_made += 1
            e.status, e.completed_at = EventStatus.COMPLETED, e.ends_at
            for key in went[:-1][: rnd.randint(3, 6)]:
                r = Review(event_id=e.id, host_id=uid, user_id=people[key][0], user_name=people[key][1],
                           rating=rnd.choice([5, 5, 4, 4, 3]), comment=rnd.choice(REVIEWS) or None)
                r.created_at = e.ends_at + timedelta(hours=rnd.randint(2, 48))
                db.session.add(r)
        elif state == "cancelled":
            for key in pool[:4]:
                ticket(e, key, TicketStatus.CANCELLED).cancel_reason = "Event cancelled by the host"
            e.status, e.cancelled_at = EventStatus.CANCELLED, now - timedelta(days=1)
            e.cancel_reason = "Speaker fell ill"
        db.session.flush()
        if state == "pending":
            approval_service.review(e, now)  # real check results; both demo ones fail a check, so they wait for admin

    # a few bell notifications, so the counter isn't empty
    for t in db.session.query(Participant).filter(Participant.status == TicketStatus.CONFIRMED,
                                                  Participant.checked_in_at.is_(None)).limit(12):
        notify.ticket_notice("confirmed", t, t.event)
        notes += 1
    for t in db.session.query(Participant).filter(Participant.status == TicketStatus.WAITLISTED):
        notify.ticket_notice("waitlisted", t, t.event, position=t.waitlist_position)
        notes += 1

    # community
    for key, body, about in POSTS:
        p = Post(user_id=people[key][0], user_name=people[key][1], body=body,
                 event_id=made[about].id if about else None)
        p.created_at = now - timedelta(hours=rnd.randint(1, 96))
        db.session.add(p)
        db.session.flush()
        for fan in rnd.sample(guests, rnd.randint(1, 6)):
            if fan != key:
                db.session.add(PostLike(post_id=p.id, user_id=people[fan][0]))
        for who in rnd.sample(guests, rnd.randint(0, 3)):
            c = Comment(post_id=p.id, user_id=people[who][0], user_name=people[who][1], body=rnd.choice(COMMENTS))
            c.created_at = p.created_at + timedelta(minutes=rnd.randint(5, 600))
            db.session.add(c)

    # what got the banned users banned, so the admin has context
    jazz = made["Fort Kochi Jazz Night"]
    sameer, deals = people["sameer"], people["deals"]
    ticket(jazz, "sameer", TicketStatus.CANCELLED).cancel_reason = "Left the event"
    db.session.add(Post(user_id=deals[0], user_name=deals[1],
                        body="Cheap phone deals!! DM for links, best prices in Kochi"))
    neha_post = db.session.query(Post).filter_by(user_id=people["neha"][0]).first()
    db.session.add(Comment(post_id=neha_post.id, user_id=sameer[0], user_name=sameer[1],
                           body="Nobody cares, find your own ride"))

    db.session.commit()
    _ban_and_appeal(people, admin, echo)
    echo(f"  {len(made)} events, {tickets_made} tickets, {len(POSTS)} posts, {notes} notifications")
    return True
