import type { Article } from "@/lib/content";
type Question = Article["mcqs"][number];
export const emptyQuestion = (): Question => ({
  question: "",
  options: ["", "", "", ""],
  answer: 0,
  explanations: ["", "", "", ""],
  clue: "",
  trap: "",
  takeaway: "",
});
export default function QuestionEditor({
  value,
  onChange,
}: {
  value: Question[];
  onChange: (value: Question[]) => void;
}) {
  function change(index: number, patch: Partial<Question>) {
    onChange(value.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }
  return (
    <div className="question-editor">
      {value.map((question, index) => (
        <details className="question-form" key={index} open={value.length === 1 || undefined}>
          <summary>
            {index + 1}. {question.question || "New question"}
          </summary>
          <label>
            Shared case (optional; repeat the same text for a linked set)
            <textarea
              value={question.case ?? ""}
              onChange={(event) => change(index, { case: event.target.value || undefined })}
            />
          </label>
          <label>
            Image (optional): a library image link such as /api/media?id=… or an https:// address
            <input
              value={question.image ?? ""}
              placeholder="/api/media?id=…"
              onChange={(event) => change(index, { image: event.target.value.trim() || undefined })}
            />
          </label>
          {question.image && (
            <img className="question-image" src={question.image} alt="Question image preview" />
          )}
          <label>
            Question
            <textarea
              value={question.question}
              onChange={(event) => change(index, { question: event.target.value })}
            />
          </label>
          {question.options.map((option, i) => (
            <fieldset className="option-editor" key={i}>
              <legend>Option {"ABCD"[i]}</legend>
              <label>
                Answer
                <input
                  value={option}
                  onChange={(event) => {
                    const options = [...question.options];
                    options[i] = event.target.value;
                    change(index, { options });
                  }}
                />
              </label>
              <label className="checkbox-label">
                <input
                  type="radio"
                  name={"correct-" + index}
                  checked={question.answer === i}
                  onChange={() => change(index, { answer: i })}
                />
                Correct answer
              </label>
              <label>
                Explanation
                <textarea
                  value={question.explanations[i]}
                  onChange={(event) => {
                    const explanations = [...question.explanations];
                    explanations[i] = event.target.value;
                    change(index, { explanations });
                  }}
                />
              </label>
            </fieldset>
          ))}
          {(["clue", "trap", "takeaway"] as const).map((key) => (
            <label key={key}>
              {{ clue: "Key clue", trap: "Common pitfall", takeaway: "Takeaway" }[key]}
              <textarea
                value={question[key]}
                onChange={(event) => change(index, { [key]: event.target.value })}
              />
            </label>
          ))}
          <button
            type="button"
            className="text-button"
            onClick={() => onChange(value.filter((_, i) => i !== index))}
          >
            Remove question
          </button>
        </details>
      ))}
      <button
        type="button"
        className="secondary"
        disabled={value.length >= 10}
        onClick={() => onChange([...value, emptyQuestion()])}
      >
        Add question
      </button>
    </div>
  );
}
