import uuid

from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.modules.community.models import Comment, Post, PostLike
from app.modules.community.repository import community_repository
from app.modules.events.models import EventStatus
from app.modules.events.repository import event_repository
from app.shared.errors import ApiError
from app.shared.models import utcnow


def _uuid(value, what):
    try:
        return uuid.UUID(str(value))
    except (ValueError, TypeError) as err:
        raise ApiError(f"{what} not found", 404) from err


class CommunityService:
    def __init__(self, repo=community_repository, events=event_repository):
        self.repo = repo
        self.events = events

    # --- posts ---

    def feed(self, user, event_id, author_id, page, per_page):
        viewer = _uuid(user.id, "User") if user else None
        return self.repo.feed(viewer, _uuid(event_id, "Event") if event_id else None,
                              _uuid(author_id, "User") if author_id else None, page, per_page)

    def create_post(self, user, data):
        event_id = None
        if data.get("event_id"):
            event = self.events.get(data["event_id"])
            # only live / finished public events can be tagged, so a post can't leak a private event
            if not event or event.is_private or event.status not in (EventStatus.APPROVED, EventStatus.COMPLETED):
                raise ApiError("You can only tag a public event", 422, {"event_id": ["Pick a public event"]})
            event_id = event.id
        post = self.repo.add(Post, user_id=_uuid(user.id, "User"), user_name=user.name or "Guest",
                             body=data["body"].strip(), event_id=event_id)
        db.session.commit()
        return post

    def update_post(self, user, post_id, data):
        post = self._post(post_id)
        if str(post.user_id) != str(user.id):
            raise ApiError("Post not found", 404)
        post.body = data["body"].strip()
        post.edited_at = utcnow()
        db.session.commit()
        return post

    def delete_post(self, user, post_id):
        post = self._post(post_id)
        if not (user.is_admin or str(post.user_id) == str(user.id)):
            raise ApiError("Post not found", 404)
        post.deleted_at = utcnow()
        db.session.commit()

    def with_counts(self, post, user):
        return post, *self.repo.counts(post.id, _uuid(user.id, "User") if user else None)

    # --- likes (both calls are safe to repeat — double taps don't break the count) ---

    def like(self, user, post_id):
        post = self._post(post_id)
        uid = _uuid(user.id, "User")
        if not self.repo.like(post.id, uid):
            try:
                self.repo.add(PostLike, post_id=post.id, user_id=uid)
                db.session.commit()
            except IntegrityError:  # the other tap won
                db.session.rollback()
        return self.repo.counts(post.id, uid)

    def unlike(self, user, post_id):
        post = self._post(post_id)
        uid = _uuid(user.id, "User")
        like = self.repo.like(post.id, uid)
        if like:
            db.session.delete(like)
            db.session.commit()
        return self.repo.counts(post.id, uid)

    # --- comments ---

    def comments(self, post_id, page, per_page):
        return self.repo.comments(self._post(post_id).id, page, per_page)

    def add_comment(self, user, post_id, data):
        post = self._post(post_id)
        comment = self.repo.add(Comment, post_id=post.id, user_id=_uuid(user.id, "User"),
                                user_name=user.name or "Guest", body=data["body"].strip())
        db.session.commit()
        return comment

    def delete_comment(self, user, comment_id):
        comment = self.repo.comment(_uuid(comment_id, "Comment"))
        if not comment:
            raise ApiError("Comment not found", 404)
        post = self.repo.post(comment.post_id)
        # the commenter, the post's author (it's their thread) or an admin
        allowed = user.is_admin or str(comment.user_id) == str(user.id) or (post and str(post.user_id) == str(user.id))
        if not allowed:
            raise ApiError("Comment not found", 404)
        comment.deleted_at = utcnow()
        db.session.commit()

    def _post(self, post_id):
        post = self.repo.post(_uuid(post_id, "Post"))
        if not post:
            raise ApiError("Post not found", 404)
        return post


community_service = CommunityService()
