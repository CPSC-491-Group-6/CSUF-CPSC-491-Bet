
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import BetDetail from "../pages/BetDetail";
import {
  getBet,
  joinBet,
  joinPublicBet,
  lockBet,
} from "../services/betService";

vi.mock("../services/betService", () => ({
  getBet: vi.fn(),
  joinBet: vi.fn(),
  joinPublicBet: vi.fn(),
  lockBet: vi.fn(),
  unlockBet: vi.fn(),
  resolveBet: vi.fn(),
  resolveFreeResponseBet: vi.fn(),
}));

let activeUser = { id: "friend-1" };

vi.mock("../context/useAuth", () => ({
  useAuth: () => ({ user: activeUser }),
}));

const creator = {
  user_id: "creator-1",
  username: "Test_Creator",
  selected_option_id: "option-yes",
};

const friend = {
  user_id: "friend-1",
  username: "friend",
  selected_option_id: "option-no",
};

function makeBet(overrides = {}) {
  return {
    id: "bet-823",
    title: "Sprint 5 Answer Selection Test",
    description: "Testing saved participant answers",
    status: "open",
    visibility: "public",
    creator_id: "creator-1",
    max_participants: 5,
    current_participants: 1,
    options: [
      { id: "option-yes", label: "Yes" },
      { id: "option-no", label: "No" },
    ],
    participants: [{ ...creator }],
    ...overrides,
  };
}

function renderBetDetail() {
  return render(
    <MemoryRouter initialEntries={["/bets/bet-823"]}>
      <Routes>
        <Route path="/bets/:betId" element={<BetDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

function answerRow(label) {
  const list = document.querySelector(".bet-answer-list");
  expect(list).not.toBeNull();

  const option = within(list).getByText(label);
  return option.closest("li");
}

function enterInviteCode() {
  fireEvent.change(screen.getByLabelText("Invite Code"), {
    target: { value: "INVITE823" },
  });
}

function submitJoin() {
  fireEvent.click(
    screen.getByRole("button", { name: "Join Bet" }),
  );
}

function submitPrivateJoin() {
  fireEvent.click(
    screen.getByRole("button", { name: "Join with Invite Code" }),
  );
}

beforeEach(() => {
  activeUser = { id: "friend-1" };

  getBet.mockReset();
  joinBet.mockReset();
  joinPublicBet.mockReset();
  lockBet.mockReset();

  getBet.mockResolvedValue(makeBet());
  joinBet.mockResolvedValue({});
  joinPublicBet.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SCRUM-823 Bet Details Answer Selection Regression", () => {
  test("creator sees their saved Yes answer", async () => {
    activeUser = { id: "creator-1" };

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    expect(answerRow("Yes")).toHaveTextContent("Your Answer");
    expect(answerRow("Yes")).toHaveTextContent("1 selection");

    expect(answerRow("No")).not.toHaveTextContent("Your Answer");
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();

    expect(joinBet).not.toHaveBeenCalled();
    expect(joinPublicBet).not.toHaveBeenCalled();
  });

  test("creator sees their saved No answer", async () => {
    activeUser = { id: "creator-1" };

    getBet.mockResolvedValue(
      makeBet({
        participants: [
          {
            ...creator,
            selected_option_id: "option-no",
          },
        ],
      }),
    );

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    expect(answerRow("No")).toHaveTextContent("Your Answer");
    expect(answerRow("No")).toHaveTextContent("1 selection");
    expect(answerRow("Yes")).not.toHaveTextContent("Your Answer");
  });

  test("nonparticipant can select an answer without duplicate controls", async () => {
    getBet.mockResolvedValue(
      makeBet({
        participants: [],
      }),
    );

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    const yes = screen.getByRole("radio", { name: "Yes" });
    const no = screen.getByRole("radio", { name: "No" });

    expect(screen.getAllByRole("radio")).toHaveLength(2);
    expect(yes).not.toBeChecked();
    expect(no).not.toBeChecked();

    fireEvent.click(no);

    expect(no).toBeChecked();
    expect(yes).not.toBeChecked();

    // Selecting is not the same as saving an answer.
    expect(screen.queryByText("Your Answer")).not.toBeInTheDocument();

    expect(joinBet).not.toHaveBeenCalled();
    expect(joinPublicBet).not.toHaveBeenCalled();
  });

  test("missing answer blocks Join Bet submission", async () => {
    getBet.mockResolvedValue(
      makeBet({
        participants: [],
      }),
    );

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    submitJoin();

    expect(
      screen.getByText("Please select an answer before joining."),
    ).toBeInTheDocument();

    expect(joinBet).not.toHaveBeenCalled();
    expect(joinPublicBet).not.toHaveBeenCalled();
  });

  test("successful joining saves No and refreshes Bet Details", async () => {
    const beforeJoin = makeBet({
      participants: [],
    });

    const afterJoin = makeBet({
      current_participants: 2,
      participants: [{ ...creator }, { ...friend }],
      is_participant: true,
    });

    getBet.mockReset();
    getBet.mockResolvedValueOnce(beforeJoin).mockResolvedValueOnce(afterJoin);

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    fireEvent.click(screen.getByRole("radio", { name: "No" }));

    // Sprint 6: Public bets are joined directly by ID.
    expect(screen.queryByLabelText("Invite Code")).not.toBeInTheDocument();

    submitJoin();

    await waitFor(() => {
      expect(joinPublicBet).toHaveBeenCalledExactlyOnceWith(
        "bet-823",
        "option-no",
      );
    });

    expect(
      await screen.findByText("You successfully joined this bet."),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(answerRow("No")).toHaveTextContent("Your Answer");
    });

    expect(answerRow("Yes")).toHaveTextContent("1 selection");
    expect(answerRow("No")).toHaveTextContent("1 selection");

    expect(screen.getByText("2 / 5")).toBeInTheDocument();
    expect(screen.getByText("Test_Creator")).toBeInTheDocument();
    expect(screen.getByText("friend")).toBeInTheDocument();

    expect(screen.queryByRole("radio")).not.toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: "Join Bet" }),
    ).not.toBeInTheDocument();

    expect(joinPublicBet).toHaveBeenCalledTimes(1);
    expect(joinBet).not.toHaveBeenCalled();
    expect(getBet).toHaveBeenCalledTimes(2);
  });

  test("failed joining does not falsely mark an answer as saved", async () => {
    getBet.mockResolvedValue(
      makeBet({
        participants: [],
      }),
    );

    joinPublicBet.mockRejectedValue(
      new Error("This bet is full."),
    );

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    fireEvent.click(screen.getByRole("radio", { name: "Yes" }));

    submitJoin();

    expect(
      await screen.findByText("This bet is full."),
    ).toBeInTheDocument();

    expect(screen.getByRole("radio", { name: "Yes" })).toBeChecked();

    expect(screen.queryByText("Your Answer")).not.toBeInTheDocument();

    expect(
      screen.queryByText("You successfully joined this bet."),
    ).not.toBeInTheDocument();

    expect(joinPublicBet).toHaveBeenCalledExactlyOnceWith(
      "bet-823",
      "option-yes",
    );

    expect(joinBet).not.toHaveBeenCalled();
    expect(getBet).toHaveBeenCalledTimes(1);
  });

  test("existing participant sees saved answer and cannot join again", async () => {
    activeUser = { id: "friend-1" };

    getBet.mockResolvedValue(
      makeBet({
        current_participants: 2,
        participants: [{ ...creator }, { ...friend }],
      }),
    );

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    expect(answerRow("No")).toHaveTextContent("Your Answer");
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: "Join Bet" }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: "Join with Invite Code" }),
    ).not.toBeInTheDocument();

    expect(joinBet).not.toHaveBeenCalled();
    expect(joinPublicBet).not.toHaveBeenCalled();
  });

  test("optionless bets allow typed predictions to be submitted", async () => {
    getBet.mockResolvedValue(
      makeBet({
        options: [],
        participants: [],
      }),
    );

    renderBetDetail();

    await screen.findByRole("heading", {
      name: "Sprint 5 Answer Selection Test",
    });

    expect(
      screen.queryByRole("heading", { name: "Answer Choices" }),
    ).not.toBeInTheDocument();

    expect(screen.queryByRole("radio")).not.toBeInTheDocument();

    const prediction = screen.getByRole("textbox", {
      name: "Your Prediction",
    });

    fireEvent.change(prediction, {
      target: { value: "Lakers 112-105" },
    });

    expect(prediction).toHaveValue("Lakers 112-105");

    expect(
      screen.getByRole("button", { name: "Join Bet" }),
    ).toBeEnabled();

    expect(screen.queryByLabelText("Invite Code")).not.toBeInTheDocument();

    submitJoin();

    await waitFor(() =>
      expect(joinPublicBet).toHaveBeenCalledWith(
        "bet-823",
        undefined,
        "Lakers 112-105",
      ),
    );

    expect(joinBet).not.toHaveBeenCalled();
  });

  test("vote counts reflect individual participant selections", async () => {
    activeUser = { id: "creator-1" };

    getBet.mockResolvedValue(
      makeBet({
        current_participants: 3,
        participants: [
          { ...creator },
          {
            user_id: "friend-1",
            username: "friend",
            selected_option_id: "option-yes",
          },
          {
            user_id: "friend-2",
            username: "friend2",
            selected_option_id: "option-no",
          },
        ],
      }),
    );

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    expect(answerRow("Yes")).toHaveTextContent("2 selections");
    expect(answerRow("No")).toHaveTextContent("1 selection");

    expect(screen.getByText("3 / 5")).toBeInTheDocument();
  });
});

/**
 * Sprint 6 - Public and Private Joining Regression Tests
 */
describe("Sprint 6 Public and Private Bet Joining", () => {
  test("SPRINT6-FE01: public bets do not display an invitation code input", async () => {
    getBet.mockResolvedValue(
      makeBet({
        visibility: "public",
        participants: [],
      }),
    );

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    expect(
      screen.queryByLabelText("Invite Code"),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("button", {
        name: "Join with Invite Code",
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Join Bet" }),
    ).toBeEnabled();

    expect(
      screen.getByText(/No invite code is required/i),
    ).toBeInTheDocument();
  });

  test("SPRINT6-FE02: public bet creators do not see invitation codes", async () => {
    activeUser = { id: "creator-1" };

    getBet.mockResolvedValue(
      makeBet({
        visibility: "public",
        join_code: "INVITE823",
      }),
    );

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    expect(
      screen.queryByText("INVITE823"),
    ).not.toBeInTheDocument();

    expect(
      document.querySelector(".bet-detail-invite-card"),
    ).toBeNull();

    expect(
      screen.getByRole("button", { name: "Lock Bet" }),
    ).toBeInTheDocument();
  });

  test("SPRINT6-FE03: private bet creators retain invitation codes", async () => {
    activeUser = { id: "creator-1" };

    getBet.mockResolvedValue(
      makeBet({
        visibility: "private",
        join_code: "INVITE823",
      }),
    );

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    expect(
      document.querySelector(".bet-detail-invite-card"),
    ).not.toBeNull();

    expect(screen.getByText("INVITE823")).toBeInTheDocument();
  });

  test("SPRINT6-FE04: private joining requires an invitation code", async () => {
    getBet.mockResolvedValue(
      makeBet({
        visibility: "private",
        participants: [],
      }),
    );

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    expect(screen.getByLabelText("Invite Code")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "Yes" }));

    submitPrivateJoin();

    expect(
      screen.getByText("Please enter an invite code."),
    ).toBeInTheDocument();

    expect(joinBet).not.toHaveBeenCalled();
    expect(joinPublicBet).not.toHaveBeenCalled();
  });

  test("SPRINT6-FE05: private joining uses the invitation code service", async () => {
    const beforeJoin = makeBet({
      visibility: "private",
      participants: [],
    });

    const afterJoin = makeBet({
      visibility: "private",
      current_participants: 2,
      participants: [{ ...creator }, { ...friend }],
      is_participant: true,
    });

    getBet.mockReset();
    getBet.mockResolvedValueOnce(beforeJoin).mockResolvedValueOnce(afterJoin);

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    fireEvent.click(screen.getByRole("radio", { name: "No" }));

    enterInviteCode();
    submitPrivateJoin();

    await waitFor(() => {
      expect(joinBet).toHaveBeenCalledExactlyOnceWith(
        "INVITE823",
        "option-no",
      );
    });

    expect(
      await screen.findByText("You successfully joined this bet."),
    ).toBeInTheDocument();

    expect(joinPublicBet).not.toHaveBeenCalled();
    expect(screen.getByText("2 / 5")).toBeInTheDocument();
  });

  test("SPRINT6-FE06: full public bets cannot accept new participants", async () => {
    getBet.mockResolvedValue(
      makeBet({
        visibility: "public",
        max_participants: 2,
        current_participants: 2,
        participants: [],
      }),
    );

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    expect(
      screen.getByText("This bet has reached its participant limit."),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: "Join Bet" }),
    ).not.toBeInTheDocument();

    expect(joinPublicBet).not.toHaveBeenCalled();
    expect(joinBet).not.toHaveBeenCalled();
  });

  test("SPRINT6-FE07: locked public bets cannot accept new participants", async () => {
    getBet.mockResolvedValue(
      makeBet({
        visibility: "public",
        status: "locked",
        participants: [],
      }),
    );

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    expect(
      screen.getByText(
        "This bet is locked and cannot accept new participants.",
      ),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: "Join Bet" }),
    ).not.toBeInTheDocument();

    expect(joinPublicBet).not.toHaveBeenCalled();
    expect(joinBet).not.toHaveBeenCalled();
  });

  test("SPRINT6-FE08: resolved public bets cannot accept new participants", async () => {
    getBet.mockResolvedValue(
      makeBet({
        visibility: "public",
        status: "resolved",
        winning_option_id: "option-yes",
        participants: [],
      }),
    );

    renderBetDetail();

    await screen.findByRole("heading", { name: "Answer Choices" });

    expect(
      screen.queryByRole("button", { name: "Join Bet" }),
    ).not.toBeInTheDocument();

    expect(screen.queryByRole("radio")).not.toBeInTheDocument();

    expect(joinPublicBet).not.toHaveBeenCalled();
    expect(joinBet).not.toHaveBeenCalled();
  });
});
