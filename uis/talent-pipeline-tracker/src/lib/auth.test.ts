import {
  ACCESS_TOKEN_KEY,
  AuthApiError,
  authRequest,
  clearAccessToken,
  getAccessToken,
  getFieldErrors,
  getCurrentUser,
  login,
  register,
  requestPasswordReset,
  storeAccessToken,
  updateMyProfile,
} from "./auth";

function token(exp: number): string {
  const payload = btoa(JSON.stringify({ exp })).replace(/=/g, "");
  return `header.${payload}.signature`;
}

describe("auth helpers", () => {
  beforeEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

  it("stores and reads a current token, and clears it", () => {
    const current = token(Math.floor(Date.now() / 1000) + 3600);
    storeAccessToken(current);
    expect(getAccessToken()).toBe(current);
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBe(current);
    clearAccessToken();
    expect(getAccessToken()).toBeNull();
  });

  it.each(["malformed", token(Math.floor(Date.now() / 1000) - 1)])(
    "rejects an invalid or expired token",
    (badToken) => {
      localStorage.setItem(ACCESS_TOKEN_KEY, badToken);
      expect(getAccessToken()).toBeNull();
      expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull();
      expect(() => storeAccessToken(badToken)).toThrow("invalid or expired");
    },
  );

  it("maps field validation and duplicate-email errors", () => {
    expect(getFieldErrors(new AuthApiError("duplicate", 409, null))).toEqual({
      email: "This email address is already registered.",
    });
    expect(
      getFieldErrors(
        new AuthApiError("invalid", 422, {
          detail: [
            { loc: ["body", "email"], msg: "Invalid email" },
            { loc: ["body", "password"], msg: "Too short" },
            { msg: "ignore malformed entry" },
          ],
        }),
      ),
    ).toEqual({ email: "Invalid email", password: "Too short" });
  });

  it("sends authenticated JSON requests and translates API errors", async () => {
    storeAccessToken(token(Math.floor(Date.now() / 1000) + 3600));
    const fetchSpy = jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ detail: "ok" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await expect(authRequest("/auth/me", { method: "POST", body: "{}" })).resolves.toEqual({ detail: "ok" });
    expect(fetchSpy.mock.calls[0][1]?.headers).toBeInstanceOf(Headers);
    const headers = new Headers(fetchSpy.mock.calls[0][1]?.headers);
    expect(headers.get("Authorization")).toMatch(/^Bearer /);
    expect(headers.get("Content-Type")).toBe("application/json");

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: [] }), {
        status: 422,
        headers: { "Content-Type": "application/json" },
      }),
    );
    await expect(authRequest("/auth/me")).rejects.toMatchObject({
      name: "AuthApiError",
      status: 422,
    });
  });

  it("turns network failures into a user-safe error", async () => {
    storeAccessToken(token(Math.floor(Date.now() / 1000) + 3600));
    jest.spyOn(global, "fetch").mockRejectedValue(new TypeError("offline"));
    await expect(authRequest("/auth/me")).rejects.toThrow("Could not connect");
  });

  it("covers public sign-in, registration, and reset request flows", async () => {
    const fetchMock = jest.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "issued-token" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 201 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }));
    global.fetch = fetchMock;

    await expect(login("person@example.com", "password")).resolves.toBe("issued-token");
    await expect(register({
      email: "person@example.com", password: "password", name: "Person", phone: "123456", address: "Here",
    })).resolves.toBeUndefined();
    await expect(requestPasswordReset("person@example.com")).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0][0]).toContain("/auth/login");
    expect(fetchMock.mock.calls[1][0]).toContain("/users");
    expect(fetchMock.mock.calls[2][0]).toContain("/auth/forgot-password");
  });

  it("uses authenticated profile helpers and rejects a successful login without a token", async () => {
    storeAccessToken(token(Math.floor(Date.now() / 1000) + 3600));
    global.fetch = jest.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ email: "person@example.com", role: "user", profile: null }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "p1", user_id: "u1", name: "Person", phone: null, address: null }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }));
    await expect(getCurrentUser()).resolves.toMatchObject({ email: "person@example.com" });
    await expect(updateMyProfile({ name: "Person", phone: "", address: "" })).resolves.toMatchObject({ id: "p1" });
    await expect(login("person@example.com", "password")).rejects.toThrow("did not return a sign-in token");
  });
});
