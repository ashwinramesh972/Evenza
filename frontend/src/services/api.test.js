import MockAdapter from "axios-mock-adapter";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, errorMessage, fieldErrors, getAccessToken, onSessionExpired, setAccessToken } from "./api";

const refreshOk = (token) => [200, { status: "success", data: { access_token: token, user: {} } }];

describe("api client", () => {
  let mock;

  beforeEach(() => {
    mock = new MockAdapter(api);
    setAccessToken(null);
    onSessionExpired(() => {});
  });
  afterEach(() => mock.restore());

  it("sends the access token as a bearer header", async () => {
    setAccessToken("abc");
    mock.onGet("/events").reply((config) => [200, { auth: config.headers.Authorization }]);
    const res = await api.get("/events");
    expect(res.data.auth).toBe("Bearer abc");
  });

  it("refreshes on 401 and replays the request with the new token", async () => {
    setAccessToken("expired");
    mock.onGet("/events").replyOnce(401).onGet("/events").reply((config) => [200, { auth: config.headers.Authorization }]);
    mock.onPost("/auth/refresh").replyOnce(...refreshOk("fresh"));

    const res = await api.get("/events");
    expect(res.data.auth).toBe("Bearer fresh");
    expect(getAccessToken()).toBe("fresh");
  });

  it("makes only one refresh call when several requests fail at once", async () => {
    setAccessToken("expired");
    let refreshCalls = 0;
    mock.onPost("/auth/refresh").reply(() => {
      refreshCalls += 1;
      return refreshOk("fresh");
    });
    mock.onGet(/\/item\/\d/).reply((config) =>
      config.headers.Authorization === "Bearer fresh" ? [200, {}] : [401],
    );

    await Promise.all([api.get("/item/1"), api.get("/item/2"), api.get("/item/3")]);
    expect(refreshCalls).toBe(1);
  });

  it("calls the session-expired handler when the refresh fails", async () => {
    const expired = vi.fn();
    onSessionExpired(expired);
    setAccessToken("expired");
    mock.onGet("/events").reply(401);
    mock.onPost("/auth/refresh").reply(401);

    await expect(api.get("/events")).rejects.toBeTruthy();
    expect(expired).toHaveBeenCalledOnce();
    expect(getAccessToken()).toBeNull();
  });

  it("does not try to refresh when login itself fails", async () => {
    const refresh = vi.fn(() => refreshOk("x"));
    mock.onPost("/auth/refresh").reply(refresh);
    mock.onPost("/auth/login").reply(401, { message: "Incorrect email or password" });

    await expect(api.post("/auth/login", {})).rejects.toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("error helpers", () => {
  it("reads the backend message, or explains a network failure", () => {
    expect(errorMessage({ response: { data: { message: "Event is full" } } })).toBe("Event is full");
    expect(errorMessage({})).toMatch(/can't reach the server/i);
  });

  it("flattens 422 field errors", () => {
    const err = { response: { status: 422, data: { data: { email: ["Not a valid email address."] } } } };
    expect(fieldErrors(err)).toEqual({ email: "Not a valid email address." });
    expect(fieldErrors({ response: { status: 400 } })).toEqual({});
  });
});
