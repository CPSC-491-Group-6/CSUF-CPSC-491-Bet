
import { afterEach, describe, expect, test, vi } from "vitest";
import { joinPublicBetApi } from "../services/betApi";

/**
 * Sprint 6 - Direct Public Bet Joining API Regression Tests
 *
 * Verifies that public bets can be joined directly by ID
 * without submitting an invitation code.
 */

const testBet = {
  id: "public-bet-001",
  title: "Sprint 6 Public Join Test",
  visibility: "public",
  status: "open",
  creator_id: 100,
  current_participants: 2,
  max_participants: 5,
};

const testParticipation = {
  bet_id: testBet.id,
  user_id: 101,
  selected_option_id: null,
  current_participants: 2,
};

/**
 * Mock HTTP responses without requiring a running backend.
 */
function mockResponse(status, data) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  });

  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Sprint 6 Direct Public Bet Joining API", () => {
  test("SPRINT6-API01: public joining uses bet ID without an invitation code", async () => {
    const fetchMock = mockResponse(201, {
      participation: testParticipation,
      bet: testBet,
    });

    const result = await joinPublicBetApi(testBet.id);

    expect(result).toEqual(testBet);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `/api/bets/${testBet.id}/join`,
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      }),
    );

    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);

    expect(payload).not.toHaveProperty("join_code");
    expect(payload).not.toHaveProperty("invite_code");
  });

  test("SPRINT6-API02: multiple-choice public joining submits selected answer", async () => {
    const selectedOptionID = "option-001";

    const fetchMock = mockResponse(201, {
      participation: {
        ...testParticipation,
        selected_option_id: selectedOptionID,
      },
      bet: testBet,
    });

    const result = await joinPublicBetApi(
      testBet.id,
      selectedOptionID,
    );

    expect(result).toEqual(testBet);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `/api/bets/${testBet.id}/join`,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          selected_option_id: selectedOptionID,
        }),
      }),
    );

    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);

    expect(payload).not.toHaveProperty("join_code");
  });

  test("SPRINT6-API03: free-response public joining submits a trimmed prediction", async () => {
    const fetchMock = mockResponse(201, {
      participation: {
        ...testParticipation,
        prediction_text: "Lakers 112-105",
      },
      bet: testBet,
    });

    const result = await joinPublicBetApi(
      testBet.id,
      undefined,
      "  Lakers 112-105  ",
    );

    expect(result).toEqual(testBet);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `/api/bets/${testBet.id}/join`,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          prediction_text: "Lakers 112-105",
        }),
      }),
    );

    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);

    expect(payload).not.toHaveProperty("join_code");
  });

  test("SPRINT6-API04: missing bet ID is rejected before sending a request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    for (const invalidID of [undefined, null, "", "   "]) {
      await expect(joinPublicBetApi(invalidID)).rejects.toThrow(
        "A bet ID is required.",
      );
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("SPRINT6-API05: invalid selected answers are rejected", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    for (const invalidOption of ["", "   ", 123, "a".repeat(101)]) {
      await expect(
        joinPublicBetApi(testBet.id, invalidOption),
      ).rejects.toThrow("Invalid selected answer.");
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("SPRINT6-API06: invalid predictions are rejected", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    for (const invalidPrediction of [
      "",
      "   ",
      null,
      123,
      "a".repeat(501),
    ]) {
      await expect(
        joinPublicBetApi(
          testBet.id,
          undefined,
          invalidPrediction,
        ),
      ).rejects.toThrow(
        "Prediction must be between 1 and 500 characters.",
      );
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("SPRINT6-API07: selected answer and prediction cannot both be submitted", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      joinPublicBetApi(testBet.id, "option-001", "Yes"),
    ).rejects.toThrow(
      "Choose an option or enter a prediction, not both.",
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("SPRINT6-API08: unavailable or private bet rejection is preserved", async () => {
    mockResponse(404, {
      error: {
        code: "BET_NOT_FOUND",
        message: "Bet not found.",
      },
    });

    await expect(
      joinPublicBetApi("unavailable-bet"),
    ).rejects.toThrow("Bet not found.");
  });

  test("SPRINT6-API09: duplicate participation is rejected", async () => {
    mockResponse(409, {
      error: {
        code: "ALREADY_JOINED",
        message: "Already participating in this bet.",
      },
    });

    await expect(
      joinPublicBetApi(testBet.id),
    ).rejects.toThrow("Already participating in this bet.");
  });

  test("SPRINT6-API10: full public bet rejection is preserved", async () => {
    mockResponse(409, {
      error: {
        code: "BET_FULL",
        message: "This bet is full.",
      },
    });

    await expect(
      joinPublicBetApi(testBet.id),
    ).rejects.toThrow("This bet is full.");
  });

  test("SPRINT6-API11: locked public bet rejection is preserved", async () => {
    mockResponse(409, {
      error: {
        code: "BET_NOT_OPEN",
        message: "This bet is locked.",
      },
    });

    await expect(
      joinPublicBetApi(testBet.id),
    ).rejects.toThrow("This bet is locked.");
  });

  test("SPRINT6-API12: unauthenticated public joining is rejected", async () => {
    mockResponse(401, {
      error: {
        code: "AUTH_REQUIRED",
        message: "Authentication required.",
      },
    });

    await expect(
      joinPublicBetApi(testBet.id),
    ).rejects.toThrow("Authentication required.");
  });

  test("SPRINT6-API13: malformed success responses are rejected", async () => {
    mockResponse(201, {});

    await expect(
      joinPublicBetApi(testBet.id),
    ).rejects.toThrow("Invalid Join Bet API response.");
  });

  test("SPRINT6-API14: missing participation data is rejected", async () => {
    mockResponse(201, {
      bet: testBet,
    });

    await expect(
      joinPublicBetApi(testBet.id),
    ).rejects.toThrow("Invalid Join Bet API response.");
  });

  test("SPRINT6-API15: server failures do not return successful join data", async () => {
    mockResponse(500, {
      error: {
        message: "Internal server error.",
      },
    });

    await expect(
      joinPublicBetApi(testBet.id),
    ).rejects.toThrow("Internal server error.");
  });

  test("SPRINT6-API16: network failures reject public joining", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValue(new Error("Network unavailable"));

    vi.stubGlobal("fetch", fetchMock);

    await expect(
      joinPublicBetApi(testBet.id),
    ).rejects.toThrow("Network unavailable");
  });
});
