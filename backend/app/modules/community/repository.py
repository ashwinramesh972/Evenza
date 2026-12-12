from sqlalchemy import exists, func, select

from app.extensions import db
from app.modules.community.models import Comment, Post, PostLike


class CommunityRepository:
    # --- posts ---

    def add(self, model, **fields):
        row = model(**fields)
        db.session.add(row)
        db.session.flush()
        return row

    def post(self, post_id):
        post = db.session.get(Post, post_id)
        return post if post and not post.deleted_at else None

    def feed(self, viewer_id, event_id, author_id, page, per_page):
        """Posts with their like / comment counts and whether the viewer liked them — one query, not N+1."""
        likes = select(func.count()).where(PostLike.post_id == Post.id).correlate(Post).scalar_subquery()
        comments = (select(func.count()).where(Comment.post_id == Post.id, Comment.deleted_at.is_(None))
                    .correlate(Post).scalar_subquery())
        liked = (exists().where(PostLike.post_id == Post.id, PostLike.user_id == viewer_id).correlate(Post)
                 if viewer_id else db.literal(False))
        query = (db.session.query(Post, likes.label("likes"), comments.label("comments"), liked.label("liked"))
                 .filter(Post.deleted_at.is_(None)))
        if event_id:
            query = query.filter(Post.event_id == event_id)
        if author_id:
            query = query.filter(Post.user_id == author_id)
        return query.order_by(Post.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)

    def counts(self, post_id, viewer_id):
        likes = db.session.query(func.count()).filter(PostLike.post_id == post_id).scalar()
        comments = (db.session.query(func.count())
                    .filter(Comment.post_id == post_id, Comment.deleted_at.is_(None)).scalar())
        liked = bool(viewer_id and db.session.get(PostLike, (post_id, viewer_id)))
        return likes, comments, liked

    # --- likes ---

    def like(self, post_id, user_id):
        return db.session.get(PostLike, (post_id, user_id))

    # --- comments ---

    def comment(self, comment_id):
        c = db.session.get(Comment, comment_id)
        return c if c and not c.deleted_at else None

    def comments(self, post_id, page, per_page):
        return (db.session.query(Comment).filter(Comment.post_id == post_id, Comment.deleted_at.is_(None))
                .order_by(Comment.created_at.asc()).paginate(page=page, per_page=per_page, error_out=False))


community_repository = CommunityRepository()
