
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  PlusCircle,
  Type,
  AlignLeft,
  LockKeyhole,
  UsersRound,
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import { createBet } from "../services/betService";
import "../styles/CreateBet.css";

function CreateBet() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    visibility: "private",
    max_participants: 2,
  });

  // Answer choices are optional for backward compatibility.
  const [includeOptions, setIncludeOptions] = useState(false);
  const [optionLabels, setOptionLabels] = useState(["Yes", "No"]);
  const [selectedOptionIndex, setSelectedOptionIndex] = useState(null);

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [createdBet, setCreatedBet] = useState(null);
  const [copyStatus, setCopyStatus] = useState("");

  /**
   * Update the standard bet creation fields.
   */
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: name === "max_participants" ? Number(value) : value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: "",
    }));

    setSubmitError("");
  };

  /**
   * Update one answer choice without modifying the others.
   */
  const handleOptionChange = (index, value) => {
    if (selectedOptionIndex === index && !value.trim()) {
      setSelectedOptionIndex(null);
    }
    setOptionLabels((previous) =>
      previous.map((option, currentIndex) =>
        currentIndex === index ? value : option,
      ),
    );

    setErrors((previous) => ({
      ...previous,
      options: "",
    }));

    setSubmitError("");
  };

  /**
   * Add another option up to the backend limit of 20.
   */
  const handleAddOption = () => {
    if (optionLabels.length >= 20) return;

    setOptionLabels((previous) => [...previous, ""]);
  };

  /**
   * Keep at least two answer fields when options are enabled.
   */
  const handleRemoveOption = (index) => {
    if (optionLabels.length <= 2) return;

    setSelectedOptionIndex((previous) => {
      if (previous === null || previous === index) return null;
      return previous > index ? previous - 1 : previous;
    });

    setOptionLabels((previous) =>
      previous.filter((_, currentIndex) => currentIndex !== index),
    );

    setErrors((previous) => ({
      ...previous,
      options: "",
    }));
  };

  /**
   * Validate form data against the backend Create Bet schema.
   */
  const validateForm = () => {
    const newErrors = {};
    const title = formData.title.trim();
    const description = formData.description.trim();

    if (!title) {
      newErrors.title = "Bet title is required.";
    } else if (title.length > 150) {
      newErrors.title = "Title cannot exceed 150 characters.";
    }

    if (description.length > 2000) {
      newErrors.description = "Description cannot exceed 2000 characters.";
    }

    if (!["public", "private"].includes(formData.visibility)) {
      newErrors.visibility = "Please select a valid visibility option.";
    }

    if (
      !Number.isInteger(formData.max_participants) ||
      formData.max_participants < 2 ||
      formData.max_participants > 100
    ) {
      newErrors.max_participants =
        "Maximum participants must be between 2 and 100.";
    }

    if (includeOptions) {
      const normalizedOptions = optionLabels.map((option) => option.trim());

      if (normalizedOptions.length < 2 || normalizedOptions.length > 20) {
        newErrors.options = "Provide between 2 and 20 answer options.";
      } else if (
        normalizedOptions.some((option) => !option || option.length > 150)
      ) {
        newErrors.options = "Each answer must contain 1-150 characters.";
      } else {
        const uniqueOptions = new Set(
          normalizedOptions.map((option) => option.toLowerCase()),
        );

        if (uniqueOptions.size !== normalizedOptions.length) {
          newErrors.options = "Answer options must be unique.";
        }
      }
    }

    if (
      includeOptions &&
      (!Number.isInteger(selectedOptionIndex) ||
        selectedOptionIndex < 0 ||
        selectedOptionIndex >= optionLabels.length ||
        !optionLabels[selectedOptionIndex]?.trim())
    ) {
      newErrors.creatorSelection = "Please select your answer.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  /**
   * Submit a validated bet using the existing API service.
   * Only include options when the creator enables them.
   */
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (isSubmitting || !validateForm()) {
      return;
    }

    setIsSubmitting(true);
    setSubmitError("");

    try {
      const userId = user?.userID ?? user?.id;

      const payload = {
        ...formData,
      };

      if (includeOptions) {
        payload.options = optionLabels.map((option) => option.trim());
        payload.creator_selected_option_index = selectedOptionIndex;
      }

      const result = await createBet(userId, payload);

      setCreatedBet(result.bet ?? result);
      setCopyStatus("");
    } catch (error) {
      setSubmitError(error.message || "Unable to create bet.");
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Copy the generated invitation code to the clipboard.
   */
  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus("Invite code copied!");
    } catch {
      setCopyStatus("Unable to copy code. Please copy it manually.");
    }
  };

  if (createdBet) {
    const rawCode =
      createdBet.join_code ??
      createdBet.invite_code ??
      createdBet.inviteCode ??
      "";

    const joinCode = typeof rawCode === "string" ? rawCode.trim() : "";

    const visibility = String(
      createdBet.visibility ?? formData.visibility,
    ).toLowerCase();

    return (
      <div className="create-bet-page">
        <div className="create-bet-form">
          <h1>Bet Created Successfully!</h1>

          <p>Your bet "{createdBet.title}" has been created.</p>

          <h2>Bet Visibility</h2>

          <p>
            <strong>
              {visibility === "public" ? "Public Bet" : "Private Bet"}
            </strong>
          </p>

          <p className="form-help">
            {visibility === "public"
              ? "Other users can discover and join this bet without an invite code."
              : "Only users with a valid invite code can join this private bet."}
          </p>

          {includeOptions && (
            <>
              <h2>Answer Choices</h2>

              <ul>
                {optionLabels.map((option, index) => (
                  <li key={index}>{option.trim()}</li>
                ))}
              </ul>
            </>
          )}

          {/* Sprint 6: Only private bets display invitation codes. */}
          {visibility === "private" && (
            <>
              <h2>Invite Code</h2>

              <p>Share this code with other users so they can join your bet.</p>

              {joinCode ? (
                <div className="join-code-display">
                  <strong>{joinCode}</strong>

                  <button
                    type="button"
                    onClick={() => handleCopyCode(joinCode)}
                  >
                    Copy Code
                  </button>
                </div>
              ) : (
                <p className="form-help" role="status">
                  Invite code not available yet.
                </p>
              )}

              {copyStatus && <p role="status">{copyStatus}</p>}
            </>
          )}

          {createdBet.id && (
            <button
              type="button"
              onClick={() =>
                navigate(`/bets/${encodeURIComponent(createdBet.id)}`, {
                  state: { bet: createdBet },
                })
              }
            >
              View Bet Details
            </button>
          )}

          <button type="button" onClick={() => navigate("/")}>
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="create-bet-page">
      <div className="create-bet-header">
        <h1>
          <span className="form-title-icon" aria-hidden="true">
            <PlusCircle size={26} strokeWidth={2} />
          </span>
          Create a New Bet
        </h1>

        <p>Set up a friendly challenge with other users.</p>

        <p>
          Create a bet using your account. Participant limit defaults to two.
        </p>
      </div>

      <form className="create-bet-form" onSubmit={handleSubmit} noValidate>
        {/* Bet Title */}
        <div className="form-group">
          <label htmlFor="title">
            <Type size={17} className="form-label-icon" aria-hidden="true" />
            Bet Title
          </label>

          <input
            type="text"
            id="title"
            name="title"
            value={formData.title}
            onChange={handleChange}
            placeholder="Enter a title for your bet"
            maxLength={150}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? "title-error" : undefined}
          />

          {errors.title && (
            <p id="title-error" className="form-error" role="alert">
              {errors.title}
            </p>
          )}
        </div>

        {/* Description */}
        <div className="form-group">
          <label htmlFor="description">
            <AlignLeft
              size={17}
              className="form-label-icon"
              aria-hidden="true"
            />
            Description
          </label>

          <textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Describe the challenge and conditions"
            rows={5}
            maxLength={2000}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={
              errors.description ? "description-error" : undefined
            }
          />

          {errors.description && (
            <p id="description-error" className="form-error" role="alert">
              {errors.description}
            </p>
          )}
        </div>

        {/* Bet Visibility */}
        <div className="form-group">
          <label htmlFor="visibility">
            <LockKeyhole
              size={17}
              className="form-label-icon"
              aria-hidden="true"
            />
            Bet Visibility
          </label>

          <select
            id="visibility"
            name="visibility"
            value={formData.visibility}
            onChange={handleChange}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.visibility)}
            aria-describedby={
              errors.visibility ? "visibility-error" : "visibility-help"
            }
          >
            <option value="private">Private – Invite Only</option>
            <option value="public">Public – Anyone Can Join</option>
          </select>

          <p id="visibility-help" className="form-help">
            {formData.visibility === "private"
              ? "Private: Your bet will not appear in public listings. Other users must have a valid invite code to join."
              : "Public: Your bet can appear in public listings. Authenticated users can join directly without an invite code."}
          </p>

          {errors.visibility && (
            <p id="visibility-error" className="form-error" role="alert">
              {errors.visibility}
            </p>
          )}
        </div>

        {/* Maximum Participants */}
        <div className="form-group">
          <label htmlFor="max_participants">
            <UsersRound
              size={17}
              className="form-label-icon"
              aria-hidden="true"
            />
            Maximum Participants
          </label>

          <input
            type="number"
            id="max_participants"
            name="max_participants"
            min="2"
            max="100"
            step="1"
            value={formData.max_participants}
            onChange={handleChange}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.max_participants)}
            aria-describedby={
              errors.max_participants ? "max-participants-error" : undefined
            }
          />

          {errors.max_participants && (
            <p id="max-participants-error" className="form-error" role="alert">
              {errors.max_participants}
            </p>
          )}
        </div>

        {/* Optional Answer Choices */}
        <div className="form-group">
          <label htmlFor="includeOptions">
            <input
              type="checkbox"
              id="includeOptions"
              checked={includeOptions}
              disabled={isSubmitting}
              onChange={(event) => {
                setIncludeOptions(event.target.checked);
                if (!event.target.checked) {
                  setSelectedOptionIndex(null);
                }
                setErrors((previous) => ({
                  ...previous,
                  creatorSelection: "",
                }));
                setErrors((previous) => ({
                  ...previous,
                  options: "",
                }));
              }}
            />{" "}
            Include Answer Choices
          </label>

          <p className="form-help">
            Enable this to let participants choose an answer when joining.
            Answer choices are also used when determining the final winning
            outcome.
          </p>

          {includeOptions && (
            <fieldset disabled={isSubmitting}>
              <legend>Available Answers</legend>

              {optionLabels.map((option, index) => (
                <div className="form-group" key={index}>
                  <label htmlFor={`option-${index}`}>Answer {index + 1}</label>

                  <input
                    type="text"
                    id={`option-${index}`}
                    value={option}
                    onChange={(event) =>
                      handleOptionChange(index, event.target.value)
                    }
                    maxLength={150}
                    placeholder={`Enter answer ${index + 1}`}
                  />

                  {optionLabels.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveOption(index)}
                    >
                      Remove Answer
                    </button>
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={handleAddOption}
                disabled={isSubmitting || optionLabels.length >= 20}
              >
                Add Answer
              </button>

              {errors.options && (
                <p className="form-error" role="alert">
                  {errors.options}
                </p>
              )}

              <div
                className="form-group creator-answer-selection"
                role="radiogroup"
                aria-labelledby="creator-answer-heading"
                aria-describedby={
                  errors.creatorSelection
                    ? "creator-answer-error"
                    : "creator-answer-help"
                }
              >
                <h3 id="creator-answer-heading">Select Your Answer</h3>

                <p id="creator-answer-help" className="form-help">
                  Choose your own answer to this bet, not the winning outcome.
                </p>

                {optionLabels.map((option, index) => (
                  <label
                    key={`creator-answer-${index}`}
                    htmlFor={`creator-answer-${index}`}
                  >
                    <input
                      id={`creator-answer-${index}`}
                      type="radio"
                      name="creator_selected_option_index"
                      value={index}
                      checked={selectedOptionIndex === index}
                      disabled={isSubmitting || !option.trim()}
                      onChange={() => {
                        setSelectedOptionIndex(index);
                        setErrors((previous) => ({
                          ...previous,
                          creatorSelection: "",
                        }));
                      }}
                      style={{
                        width: "18px",
                        height: "18px",
                        padding: 0,
                        margin: 0,
                        flexShrink: 0,
                        display: "inline-block",
                        accentColor: "var(--accent-primary)",
                      }}
                    />
                    <span>
                      {option.trim() ||
                        `Answer ${index + 1} (enter an answer first)`}
                    </span>
                  </label>
                ))}

                {errors.creatorSelection && (
                  <p
                    id="creator-answer-error"
                    className="form-error"
                    role="alert"
                  >
                    {errors.creatorSelection}
                  </p>
                )}
              </div>
            </fieldset>
          )}
        </div>

        {/* Submit Error */}
        {submitError && (
          <p className="form-error" role="alert">
            {submitError}
          </p>
        )}

        {/* Form Actions */}
        <div className="form-actions">
          <Link to="/" className="cancel-button">
            Cancel
          </Link>

          <button
            type="submit"
            className="submit-bet-button"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Creating Bet..." : "Create Bet"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default CreateBet;
