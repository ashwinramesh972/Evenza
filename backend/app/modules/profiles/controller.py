from flask import g, request

from app.modules.profiles.schemas import my_profile_schema, profile_update_schema, public_profile_schema
from app.modules.profiles.service import profile_service
from app.shared.response import api_response
from app.shared.validation import load


class ProfileController:
    def __init__(self, service=profile_service):
        self.service = service

    def mine(self):
        return api_response("success", "Your profile", my_profile_schema.dump(self.service.mine(g.user)))

    def update(self):
        data = load(profile_update_schema, request.get_json(silent=True))
        return api_response("success", "Profile saved", my_profile_schema.dump(self.service.update(g.user, data)))

    def public(self, user_id):
        return api_response("success", "Profile", public_profile_schema.dump(self.service.public(user_id)))


profile_controller = ProfileController()
