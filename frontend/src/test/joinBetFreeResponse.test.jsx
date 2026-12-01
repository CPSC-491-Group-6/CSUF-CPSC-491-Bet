import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import JoinBet from "../pages/JoinBet";
import { joinBet } from "../services/betService";

vi.mock("../context/useAuth", () => ({
  useAuth: () => ({ user: { id: "friend-1" } }),
}));
vi.mock("../services/betService", () => ({
  joinBet: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("SCRUM-770 free-response Join page", () => {
  test("joins an optionless bet with a saved typed prediction", async () => {
    joinBet.mockResolvedValue({ id: "bet-1" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          bet: {
            id: "bet-1",
            title: "Predict the final score",
            status: "open",
            creator_id: "creator-1",
            current_participants: 1,
            max_participants: 10,
            options: [],
          },
        }),
      }),
    );

    render(
      <MemoryRouter>
        <JoinBet />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Invite Code"), {
      target: { value: "invite123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Find Bet" }));

    await screen.findByRole("heading", { name: "Bet Found" });
    const field = screen.getByRole("textbox", { name: "Your Prediction" });
    fireEvent.change(field, { target: { value: "Lakers 112-105" } });

    expect(field).toHaveValue("Lakers 112-105");
    const joinButton = screen.getByRole("button", { name: "Join Bet" });
    expect(joinButton).toBeEnabled();
    fireEvent.click(joinButton);
    await waitFor(() =>
      expect(joinBet).toHaveBeenCalledWith(
        "INVITE123",
        undefined,
        "Lakers 112-105",
      ),
    );
  });
});
